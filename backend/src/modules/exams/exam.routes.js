import { Router } from 'express';
import { z } from 'zod';
import { ExamAttempt } from './attempt.model.js';
import { analyse } from './analyse.js';
import { pickQuestions } from '../questions/bank.js';
import { LEVELS, TOPICS } from '../questions/topics.js';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { findOwned } from '../../utils/common.js';
import { AppError } from '../../utils/errors.js';

const GRACE_MS = 5000; // allowance for network delay at the deadline

const startBody = z
  .object({
    kind: z.enum(['aptitude', 'cs']),
    topics: z.array(z.string()).min(1).max(11),
    level: z.enum(LEVELS),
    count: z.number().int().min(1).max(50),
    durationMinutes: z.number().int().min(1).max(180),
  })
  .refine((b) => b.topics.every((t) => Object.hasOwn(TOPICS[b.kind], t)), { message: 'Unknown topic', path: ['topics'] });

const answersBody = z.object({
  answers: z
    .array(
      z.object({
        index: z.number().int().min(0),
        selected: z.number().int().min(0).max(3).nullable(),
        timeSpentSec: z.number().int().min(0).max(10800).optional(),
      }),
    )
    .max(50),
});

const expired = (attempt) => Date.now() > attempt.expiresAt.getTime() + GRACE_MS;

function applyAnswers(attempt, answers) {
  for (const a of answers) {
    const item = attempt.items[a.index];
    if (!item) throw new AppError(400, `No question at index ${a.index}`);
    item.selected = a.selected;
    if (a.timeSpentSec !== undefined) item.timeSpentSec = a.timeSpentSec;
  }
}

async function finalise(attempt) {
  const end = new Date(Math.min(Date.now(), attempt.expiresAt.getTime()));
  attempt.submittedAt = end;
  attempt.result = analyse(attempt.items, Math.round((end - attempt.startedAt) / 1000));
  await attempt.save();
}

/** Correct answers are included only after submission. */
const view = (a) => ({
  id: a.id,
  kind: a.kind,
  level: a.level,
  topics: a.topics,
  durationMinutes: a.durationMinutes,
  expiresAt: a.expiresAt,
  secondsLeft: a.submittedAt ? 0 : Math.max(0, Math.round((a.expiresAt - Date.now()) / 1000)),
  submittedAt: a.submittedAt,
  questions: a.items.map((i, index) => ({
    index,
    questionId: i.questionId,
    topic: i.topic,
    text: i.text,
    options: [...i.options],
    selected: i.selected,
    ...(a.submittedAt && { answerIndex: i.answerIndex, explanation: i.explanation }),
  })),
  result: a.result,
});

export function examRoutes({ config, llm, verifier, embeddings, notes: notesStore, llmLimiter }) {
  const router = Router();
  router.use('/exams', requireAuth(config));

  /** Load the attempt; if time ran out, grade whatever was saved. */
  const load = async (req) => {
    const attempt = await findOwned(ExamAttempt, req.params.id, req.userId, 'Exam');
    if (!attempt.submittedAt && expired(attempt)) await finalise(attempt);
    return attempt;
  };

  router.post('/exams', llmLimiter, validate(startBody), async (req, res) => {
    const { kind, level, count, durationMinutes } = req.valid;
    const topics = [...new Set(req.valid.topics)];
    const { questions, notes } = await pickQuestions(
      { llm, verifier, embeddings, notes: notesStore },
      { kind, topics, level, count, userId: req.userId },
    );
    if (!questions.length) throw new AppError(503, 'No questions available for this choice', notes);

    const startedAt = new Date(); // the clock starts after the questions are ready
    const attempt = await ExamAttempt.create({
      userId: req.userId,
      kind,
      topics,
      level,
      durationMinutes,
      startedAt,
      expiresAt: new Date(startedAt.getTime() + durationMinutes * 60_000),
      items: questions.map((q) => ({
        questionId: q._id,
        topic: q.topic,
        level: q.level,
        text: q.text,
        options: q.options,
        answerIndex: q.answerIndex,
        explanation: q.explanation,
      })),
    });
    res.status(201).json({ ...view(attempt), notes });
  });

  router.get('/exams', async (req, res) => {
    const items = await ExamAttempt.find({ userId: req.userId }).sort({ createdAt: -1 }).limit(50);
    res.json({
      exams: items.map((a) => ({
        id: a.id,
        kind: a.kind,
        topics: a.topics,
        level: a.level,
        submittedAt: a.submittedAt,
        scorePercent: a.result?.scorePercent ?? null,
        createdAt: a.createdAt,
      })),
    });
  });

  router.get('/exams/:id', async (req, res) => res.json(view(await load(req))));

  router.patch('/exams/:id/answers', validate(answersBody), async (req, res) => {
    const attempt = await load(req);
    if (attempt.submittedAt) throw new AppError(409, 'This exam is already closed');
    applyAnswers(attempt, req.valid.answers);
    await attempt.save();
    res.json({ saved: req.valid.answers.length });
  });

  router.post('/exams/:id/submit', validate(answersBody.partial()), async (req, res) => {
    const attempt = await load(req);
    if (!attempt.submittedAt) {
      applyAnswers(attempt, req.valid.answers || []);
      await finalise(attempt);
    }
    res.json(view(attempt));
  });

  return router;
}
