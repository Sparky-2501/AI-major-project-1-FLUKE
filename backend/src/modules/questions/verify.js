import { generateJson } from '../../llm/generateJson.js';
import { mcqBatchSchema, solveSchema } from '../../llm/schemas.js';
import { asData } from '../../utils/common.js';
import { TOPICS } from './topics.js';

const normal = (s) => s.toLowerCase().replace(/\s+/g, ' ').trim();

export function structuralProblem(q) {
  if (new Set(q.options.map(normal)).size !== 4) return 'duplicate options';
  if (q.options.some((o) => /\b(all|none) of the (above|these)\b/i.test(o))) return '"all/none of the above" option';
  if (/https?:\/\//i.test(`${q.text} ${q.explanation}`)) return 'contains a link';
  return null;
}

const words = (s) => s.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);

/** True when `text` repeats a run of `n` words straight out of the source notes. */
export function copiesSource(text, sources, n = 10) {
  const seen = new Set();
  for (const source of sources) {
    const w = words(source);
    for (let i = 0; i + n <= w.length; i += 1) seen.add(w.slice(i, i + n).join(' '));
  }
  const w = words(text);
  for (let i = 0; i + n <= w.length; i += 1) if (seen.has(w.slice(i, i + n).join(' '))) return true;
  return false;
}

/** The checker sees the question without the marked answer and solves it on its own. */
export async function solveQuestion(verifier, q, reference = []) {
  return generateJson(verifier, {
    system: [
      'You solve multiple choice questions carefully. Set flawed=true if zero or several options are correct.',
      reference.length
        ? 'Private reference notes are provided. When they cover the topic, treat them as the source of truth, and set flawed=true if the options contradict them. Never mention the notes.'
        : '',
    ].join(' '),
    schema: solveSchema,
    temperature: 0,
    prompt: [
      asData('question', q.text),
      asData('options', q.options.map((o, i) => `${i}: ${o}`).join('\n')),
      reference.length ? asData('reference_notes', reference.join('\n---\n')) : '',
    ].filter(Boolean).join('\n\n'),
  });
}

export async function independentlyAgrees(verifier, q, reference = []) {
  const solved = await solveQuestion(verifier, q, reference);
  return !solved.flawed && solved.answerIndex === q.answerIndex;
}

/**
 * Generate MCQs and return only those that pass every check.
 * With notes available the model is shown a few pieces as source material, must write new
 * questions in its own words (copies are rejected), and the checker also sees matching notes.
 */
export async function generateVerified({ llm, verifier, embeddings = null, notes = null }, { kind, topic, level, count }) {
  const sources = kind === 'cs' && notes ? await notes.sample(topic, 4).catch(() => []) : [];
  const batch = await generateJson(llm, {
    system: 'You write exam questions with exactly one correct option.',
    schema: mcqBatchSchema,
    temperature: 0.7,
    prompt: [
      `Write ${count} ${level} multiple choice questions on "${TOPICS[kind][topic].name}" for campus placement tests. answerIndex starts at 0.`,
      sources.length
        ? `Private source material follows. Learn the ideas from it, then write NEW questions in your own words. Never copy sentences or distinctive phrases, and never mention the material.\n${asData('source_material', sources.join('\n---\n'))}`
        : '',
    ].filter(Boolean).join('\n\n'),
  });

  const accepted = [];
  let rejected = 0;
  let copied = 0;
  for (const q of batch.questions.slice(0, count)) {
    let ok = !structuralProblem(q);
    if (ok && sources.length && copiesSource(`${q.text} ${q.explanation}`, sources)) {
      ok = false;
      copied += 1;
    }
    if (ok) {
      try {
        const found = embeddings && notes ? await notes.search(q.text, { subject: topic, k: 2 }).catch(() => []) : [];
        ok = await independentlyAgrees(verifier, q, [...sources, ...found.map((h) => h.text)]);
      } catch (err) {
        if (err.status !== 502) throw err; // an unreadable check rejects the question
        ok = false;
      }
    }
    if (ok) accepted.push(q);
    else rejected += 1;
  }
  return { accepted, rejected, copied, grounded: sources.length > 0 };
}
