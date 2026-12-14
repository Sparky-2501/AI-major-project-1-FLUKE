import { Router } from 'express';
import { z } from 'zod';
import mongoose from 'mongoose';
import { Question } from './question.model.js';
import { addGenerated } from './bank.js';
import { LEVELS, TOPICS } from './topics.js';
import { ExamAttempt } from '../exams/attempt.model.js';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { AppError, notFound } from '../../utils/errors.js';

const RETIRE_AFTER_REPORTS = 3;

const generateBody = z
  .object({
    kind: z.enum(['aptitude', 'cs']),
    topic: z.string(),
    level: z.enum(LEVELS),
    count: z.number().int().min(1).max(10),
  })
  .refine((b) => Object.hasOwn(TOPICS[b.kind], b.topic) && !TOPICS[b.kind][b.topic].computed, {
    message: 'Unknown topic, or a topic that does not need generation',
    path: ['topic'],
  });
const reportBody = z.object({ reason: z.string().trim().min(3).max(500) });

export function questionRoutes({ config, llm, verifier, embeddings, notes, llmLimiter }) {
  const router = Router();
  const auth = requireAuth(config);

  router.get('/topics', auth, (_req, res) => res.json({ topics: TOPICS, levels: LEVELS }));

  router.post('/questions/generate', auth, llmLimiter, validate(generateBody), async (req, res) => {
    res.status(201).json(await addGenerated({ llm, verifier, embeddings, notes }, req.valid));
  });

  router.post('/questions/:id/report', auth, validate(reportBody), async (req, res) => {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) throw notFound('Question');
    // Only questions you were actually given can be reported.
    if (!(await ExamAttempt.exists({ userId: req.userId, 'items.questionId': id }))) throw notFound('Question');

    const question = await Question.findOneAndUpdate(
      { _id: id, 'reports.userId': { $ne: req.userId } },
      { $push: { reports: { userId: req.userId, reason: req.valid.reason } } },
      { returnDocument: 'after' },
    );
    if (!question) throw new AppError(409, 'You already reported this question');
    if (question.reports.length >= RETIRE_AFTER_REPORTS) {
      await Question.updateOne({ _id: id }, { status: 'retired' });
    }
    res.status(201).json({ message: 'Thanks. You will not be asked this question again.' });
  });

  return router;
}
