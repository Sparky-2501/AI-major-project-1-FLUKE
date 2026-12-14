import { Router } from 'express';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { createHash, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { Note, NoteChunk } from './note.model.js';
import { chunkText } from './chunk.js';
import { extractDocumentText } from '../resume/extractText.js';
import { TOPICS } from '../questions/topics.js';
import { Question } from '../questions/question.model.js';
import { invalidateNotes } from '../notes/store.js';
import { memoryUpload } from '../../middleware/upload.js';
import { validate } from '../../middleware/validate.js';
import { AppError, notFound } from '../../utils/errors.js';

const AUDIENCE = 'fluke-admin';
const digest = (value) => createHash('sha256').update(String(value)).digest();
const samePassword = (given, expected) => timingSafeEqual(digest(given), digest(expected));

const loginBody = z.object({ password: z.string().min(1).max(200) });
const uploadBody = z.object({
  subject: z.string().refine((s) => Object.hasOwn(TOPICS.cs, s), 'Unknown subject'),
  title: z.string().trim().max(120).optional(),
});

const view = (n) => ({
  id: n.id,
  subject: n.subject,
  title: n.title,
  fileName: n.fileName,
  chunkCount: n.chunkCount,
  status: n.status,
  embedded: n.embedded,
  error: n.error,
  createdAt: n.createdAt,
});

function requireAdmin(config) {
  return (req, _res, next) => {
    const [scheme, token] = (req.headers.authorization || '').split(' ');
    try {
      if (scheme !== 'Bearer' || !token) throw new Error('missing');
      jwt.verify(token, config.admin.jwtSecret, { algorithms: ['HS256'], audience: AUDIENCE });
      next();
    } catch {
      next(new AppError(401, 'Admin login required'));
    }
  };
}

/** Chunk text is embedded and stored in the background so a big upload does not time out. */
async function processNote(noteId, chunks, embeddings) {
  try {
    for (let start = 0; start < chunks.length; start += 40) {
      if (!(await Note.exists({ _id: noteId }))) return; // deleted while processing
      const batch = [];
      for (const [offset, text] of chunks.slice(start, start + 40).entries()) {
        batch.push({
          noteId,
          index: start + offset,
          text,
          embedding: embeddings ? await embeddings.embed(text) : undefined,
        });
      }
      const note = await Note.findById(noteId).select('subject');
      if (!note) return;
      await NoteChunk.insertMany(batch.map((b) => ({ ...b, subject: note.subject })));
    }
    await Note.updateOne({ _id: noteId }, { status: 'ready' });
    invalidateNotes();
  } catch (err) {
    await NoteChunk.deleteMany({ noteId });
    await Note.updateOne({ _id: noteId }, { status: 'failed', error: String(err.message).slice(0, 300) });
    invalidateNotes();
  }
}

/** Mounted at /api/<ADMIN_PATH>. When ADMIN_PATH is not set, nothing is mounted at all. */
export function adminRoutes({ config, embeddings, limit }) {
  const router = Router();
  if (!config.admin.enabled) return router;

  const inner = Router();
  const auth = requireAdmin(config);

  inner.post('/login', limit(5, 15), validate(loginBody), (req, res) => {
    if (!samePassword(req.valid.password, config.admin.password)) throw new AppError(401, 'Wrong password');
    const token = jwt.sign({ role: 'admin' }, config.admin.jwtSecret, {
      algorithm: 'HS256',
      audience: AUDIENCE,
      expiresIn: '2h',
    });
    res.json({ token });
  });

  inner.get('/notes', auth, async (_req, res) => {
    const notes = await Note.find().sort({ createdAt: -1 }).limit(200);
    res.json({
      notes: notes.map(view),
      subjects: Object.entries(TOPICS.cs).map(([key, t]) => ({ key, name: t.name })),
      embeddings: Boolean(embeddings),
    });
  });

  inner.post('/notes', auth, memoryUpload(10).single('file'), async (req, res) => {
    const parsed = uploadBody.safeParse(req.body ?? {});
    if (!parsed.success) throw new AppError(400, parsed.error.issues.map((i) => i.message).join('. '));
    if (!req.file) throw new AppError(400, 'Attach the file in the "file" field');

    const text = await extractDocumentText(req.file.buffer, { minChars: 200, maxChars: 1_500_000 });
    const chunks = chunkText(text);
    const note = await Note.create({
      subject: parsed.data.subject,
      title: parsed.data.title || req.file.originalname,
      fileName: req.file.originalname,
      chunkCount: chunks.length,
      embedded: Boolean(embeddings),
    });
    res.status(202).json(view(note));
    processNote(note._id, chunks, embeddings).catch(() => {});
  });

  inner.delete('/notes/:id', auth, async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) throw notFound('Note');
    const note = await Note.findByIdAndDelete(req.params.id);
    if (!note) throw notFound('Note');
    await NoteChunk.deleteMany({ noteId: note._id });
    invalidateNotes();
    res.status(204).end();
  });

  // ---- review loop: only questions you approve are kept as clean training examples ----
  const FILTERS = {
    reported: { source: 'llm', reviewed: false, $or: [{ 'reports.0': { $exists: true } }, { status: 'retired' }] },
    new: { source: 'llm', reviewed: false, status: 'active', 'reports.0': { $exists: false } },
    approved: { source: 'llm', reviewed: true, status: 'active' },
  };
  const questionView = (q) => ({
    id: q.id,
    kind: q.kind,
    topic: q.topic,
    level: q.level,
    text: q.text,
    options: q.options,
    answerIndex: q.answerIndex,
    explanation: q.explanation,
    status: q.status,
    reportCount: q.reports.length,
    reasons: q.reports.map((r) => r.reason),
  });

  inner.get('/questions', auth, async (req, res) => {
    const filter = Object.hasOwn(FILTERS, req.query.filter) ? req.query.filter : 'reported';
    const [items, counts] = await Promise.all([
      Question.find(FILTERS[filter]).sort({ createdAt: -1 }).limit(100),
      Promise.all(Object.entries(FILTERS).map(async ([name, f]) => [name, await Question.countDocuments(f)])),
    ]);
    res.json({ filter, questions: items.map(questionView), counts: Object.fromEntries(counts) });
  });

  const reviewTarget = async (id) => {
    if (!mongoose.isValidObjectId(id)) throw notFound('Question');
    return id;
  };
  inner.post('/questions/:id/approve', auth, async (req, res) => {
    const q = await Question.findOneAndUpdate(
      { _id: await reviewTarget(req.params.id), source: 'llm' },
      { reviewed: true, status: 'active' },
      { returnDocument: 'after' },
    );
    if (!q) throw notFound('Question');
    res.json(questionView(q));
  });
  // Rejected questions are retired, not deleted, so the same question is not generated again.
  inner.post('/questions/:id/reject', auth, async (req, res) => {
    const q = await Question.findOneAndUpdate(
      { _id: await reviewTarget(req.params.id), source: 'llm' },
      { reviewed: true, status: 'retired' },
      { returnDocument: 'after' },
    );
    if (!q) throw notFound('Question');
    res.json(questionView(q));
  });

  /** Approved questions as chat-format JSONL, ready for the fine-tuning kit in /training. */
  inner.get('/export', auth, async (_req, res) => {
    const items = await Question.find(FILTERS.approved).sort({ createdAt: 1 });
    const lines = items.map((q) =>
      JSON.stringify({
        messages: [
          { role: 'system', content: 'You write exam questions with exactly one correct option. Reply with one JSON object.' },
          {
            role: 'user',
            content: `Write one ${q.level} multiple choice question on "${TOPICS.cs[q.topic]?.name ?? q.topic}" for campus placement tests.`,
          },
          {
            role: 'assistant',
            content: JSON.stringify({ text: q.text, options: q.options, answerIndex: q.answerIndex, explanation: q.explanation }),
          },
        ],
      }),
    );
    res.type('application/x-ndjson').attachment('fluke-approved.jsonl').send(lines.join('\n'));
  });

  router.use(`/${config.admin.path}`, inner);
  return router;
}
