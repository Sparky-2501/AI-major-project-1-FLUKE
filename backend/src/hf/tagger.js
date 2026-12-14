import { cosine } from './embeddings.js';
import { seedQuestions } from '../modules/questions/seed.js';

const mean = (vectors) => vectors[0].map((_, i) => vectors.reduce((sum, v) => sum + v[i], 0) / vectors.length);
const cache = new WeakMap();

/**
 * Labels a question with the CS subject it most resembles, using the hand-written seed
 * questions as examples. It is used to reject generated questions that drifted off topic.
 * Difficulty is not tagged: embeddings cannot judge how hard a question is.
 */
export function getTagger(embeddings) {
  if (!cache.has(embeddings)) {
    let centroids;
    const build = async () => {
      const bySubject = {};
      for (const q of seedQuestions) (bySubject[q.topic] ||= []).push(q.text);
      const entries = [];
      for (const [subject, texts] of Object.entries(bySubject)) {
        entries.push([subject, mean(await Promise.all(texts.map((t) => embeddings.embed(t))))]);
      }
      return entries;
    };
    cache.set(embeddings, {
      async classify(text) {
        centroids ||= build();
        const vector = await embeddings.embed(text);
        const scores = Object.fromEntries((await centroids).map(([subject, c]) => [subject, cosine(vector, c)]));
        const [subject] = Object.entries(scores).sort((a, b) => b[1] - a[1])[0];
        return { subject, scores };
      },
    });
  }
  return cache.get(embeddings);
}

/** True when the question clearly belongs to another subject than the one requested. */
export async function isOffTopic(embeddings, text, expected, margin = 0.08) {
  const { subject, scores } = await getTagger(embeddings).classify(text);
  return subject !== expected && scores[subject] - (scores[expected] ?? 0) > margin;
}
