import { createHash } from 'node:crypto';
import mongoose from 'mongoose';
import { Question } from './question.model.js';
import { generators } from './generators.js';
import { generateVerified } from './verify.js';
import { seedQuestions } from './seed.js';
import { TOPICS } from './topics.js';
import { cosine } from '../../hf/embeddings.js';
import { isOffTopic } from '../../hf/tagger.js';

export const questionHash = (q) =>
  createHash('sha256')
    .update(`${q.text}|${[...q.options].sort().join('|')}`.toLowerCase().replace(/\s+/g, ' '))
    .digest('hex');

/** Insert if new; returns the stored document either way. */
async function store(q) {
  const hash = questionHash(q);
  return Question.findOneAndUpdate(
    { hash },
    { $setOnInsert: { ...q, hash } },
    { upsert: true, returnDocument: 'after' },
  );
}

export async function seedBank() {
  for (const q of seedQuestions) await store({ ...q, source: 'seed' });
}

/** Ask the model for new questions, check them, drop near-duplicates, store the rest. */
export async function addGenerated({ llm, verifier, embeddings, notes }, spec) {
  const { accepted, rejected, copied, grounded } = await generateVerified({ llm, verifier, embeddings, notes }, spec);
  let added = 0;
  let duplicates = 0;
  let offTopic = 0;
  const existing = embeddings
    ? await Question.find({ kind: spec.kind, topic: spec.topic }).select('+embedding').lean()
    : [];
  for (const q of accepted) {
    let embedding;
    if (embeddings) {
      if (spec.kind === 'cs' && (await isOffTopic(embeddings, q.text, spec.topic))) {
        offTopic += 1;
        continue;
      }
      embedding = await embeddings.embed(q.text);
      if (existing.some((e) => e.embedding?.length && cosine(e.embedding, embedding) > 0.93)) {
        duplicates += 1;
        continue;
      }
      existing.push({ embedding });
    }
    await store({ ...q, kind: spec.kind, topic: spec.topic, level: spec.level, source: 'llm', embedding });
    added += 1;
  }
  return { added, rejected, duplicates, offTopic, copied, grounded };
}

const sample = (filter, size) => Question.aggregate([{ $match: filter }, { $sample: { size } }]);

/** Pick `count` questions spread evenly over the chosen topics. */
export async function pickQuestions(deps, { kind, topics, level, count, userId }) {
  const chosen = [];
  const notes = [];
  // aggregate() does not cast types, so pass a real ObjectId
  const reporter = mongoose.Types.ObjectId.createFromHexString(String(userId));
  const base = { kind, level, status: 'active', 'reports.userId': { $ne: reporter } };

  for (const [i, topic] of topics.entries()) {
    const want = Math.floor(count / topics.length) + (i < count % topics.length ? 1 : 0);
    if (!want) continue;

    if (TOPICS[kind][topic].computed) {
      const texts = new Set();
      for (let tries = 0; texts.size < want && tries < want * 10; tries += 1) {
        const q = generators[topic](level);
        if (texts.has(q.text)) continue;
        const doc = await store({ ...q, kind, topic, level, source: 'computed' });
        if (doc.status !== 'active' || doc.reports.some((r) => String(r.userId) === String(userId))) continue;
        texts.add(q.text);
        chosen.push(doc.toObject());
      }
      continue;
    }

    const filter = { ...base, topic };
    let found = await Question.countDocuments(filter);
    if (found < want) {
      try {
        await addGenerated(deps, { kind, topic, level, count: Math.min(10, want - found + 2) });
        found = await Question.countDocuments(filter);
      } catch (err) {
        if (!err.status) throw err;
        notes.push(`Could not generate more ${TOPICS[kind][topic].name} questions: ${err.message}`);
      }
    }
    chosen.push(...(await sample(filter, want)));
  }
  if (chosen.length < count) notes.push(`Only ${chosen.length} of ${count} questions are available right now.`);
  return { questions: chosen, notes };
}
