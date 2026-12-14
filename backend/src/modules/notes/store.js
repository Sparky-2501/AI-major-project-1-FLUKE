import { NoteChunk } from '../admin/note.model.js';
import { cosine } from '../../hf/embeddings.js';

// All chunk vectors are kept in memory (a few thousand pieces is a few MB) and reloaded
// after the admin changes any note.
let cache = null;
export const invalidateNotes = () => {
  cache = null;
};
function load() {
  cache ||= NoteChunk.find().select('+embedding').lean().catch((err) => {
    cache = null;
    throw err;
  });
  return cache;
}

/** Best-matching pieces for a query vector. Pure, so it is easy to test. */
export function rank(rows, queryVector, { subject, k = 3, minScore = 0.35 } = {}) {
  return rows
    .filter((r) => r.embedding?.length === queryVector.length && (!subject || r.subject === subject))
    .map((r) => ({ text: r.text, subject: r.subject, score: cosine(queryVector, r.embedding) }))
    .filter((r) => r.score >= minScore)
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
}

/**
 * The notes are only ever read here, on the server, to build prompts.
 * No route returns their text to a user.
 */
export function createNotesStore(embeddings) {
  return {
    async search(query, options = {}) {
      if (!embeddings) return [];
      const [rows, vector] = await Promise.all([load(), embeddings.embed(query.slice(0, 1500))]);
      return rank(rows, vector, options);
    },
    /** A few random pieces of one subject, used as source material for new questions. */
    async sample(subject, n = 4) {
      const rows = (await load()).filter((r) => r.subject === subject && r.text.length > 200);
      for (let i = rows.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [rows[i], rows[j]] = [rows[j], rows[i]];
      }
      return rows.slice(0, n).map((r) => r.text);
    },
  };
}

export const referenceBlock = (hits) => hits.map((h) => h.text).join('\n---\n');
