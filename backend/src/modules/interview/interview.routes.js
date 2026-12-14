import { Router } from 'express';
import { z } from 'zod';
import { Interview, ROUNDS } from './interview.model.js';
import { buildReport, evaluateAnswer, mainQuestionCount, nextMainQuestion, nextRound } from './engine.js';
import { referenceBlock } from '../notes/store.js';
import { Resume } from '../resume/resume.model.js';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { clip, findOwned } from '../../utils/common.js';
import { AppError } from '../../utils/errors.js';

const count = z.number().int().min(0).max(5);
const startBody = z.object({
  targetRole: z.string().trim().min(2).max(100),
  rounds: z
    .object({ technical: count, hr: count, behavioural: count, new_thinking: count })
    .partial()
    .default({ technical: 3, hr: 1, behavioural: 1, new_thinking: 1 }),
});
const answerBody = z.object({
  turnId: z.string(),
  answer: z.string().trim().min(1).max(5000),
  mode: z.enum(['text', 'video']).default('text'),
});

const view = (i) => {
  const current = i.status === 'active' ? i.turns.at(-1) : null;
  return {
    id: i.id,
    targetRole: i.targetRole,
    status: i.status,
    totalMainQuestions: i.plan.length,
    askedMainQuestions: mainQuestionCount(i.turns),
    currentQuestion: current && {
      turnId: current.id,
      round: current.round,
      skill: current.skill,
      question: current.question,
      isFollowUp: current.followUp > 0,
    },
    // Scores stay hidden until the report so they don't affect the interview.
    transcript: i.turns.filter((t) => t.answer).map((t) => ({ round: t.round, question: t.question, answer: t.answer })),
    report: i.report,
    createdAt: i.createdAt,
  };
};

export function interviewRoutes({ config, llm, notes, llmLimiter }) {
  const router = Router();

  // Only the technical round uses the notes, and a notes problem never blocks an interview.
  const reference = async (round, query) => {
    if (round !== 'technical') return '';
    try {
      return referenceBlock(await notes.search(query, { k: 3 }));
    } catch {
      return '';
    }
  };
  const askNext = async (interview, query) => nextMainQuestion(llm, interview, await reference(nextRound(interview), query));

  const { maxFollowUps, weakThreshold } = config.interview;
  router.use('/interviews', requireAuth(config));

  router.post('/interviews', llmLimiter, validate(startBody), async (req, res) => {
    const plan = ROUNDS.flatMap((round) => Array(req.valid.rounds[round] || 0).fill(round));
    if (!plan.length) throw new AppError(400, 'Choose at least one question');

    const resume = await Resume.findOne({ userId: req.userId });
    if (!resume && plan.includes('technical')) {
      throw new AppError(400, 'Upload your resume first for the resume-based technical round');
    }
    const interview = new Interview({
      userId: req.userId,
      targetRole: req.valid.targetRole,
      resumeContext: resume ? clip(resume.parsed ? JSON.stringify(resume.parsed) : resume.text, 6000) : '',
      plan,
      maxFollowUps,
    });
    interview.turns.push(await askNext(interview, `${interview.targetRole} ${interview.resumeContext}`));
    await interview.save();
    res.status(201).json(view(interview));
  });

  router.get('/interviews', async (req, res) => {
    const items = await Interview.find({ userId: req.userId }).sort({ createdAt: -1 }).limit(50);
    res.json({
      interviews: items.map((i) => ({
        id: i.id,
        targetRole: i.targetRole,
        status: i.status,
        overallScore: i.report?.overallScore ?? null,
        createdAt: i.createdAt,
      })),
    });
  });

  router.get('/interviews/:id', async (req, res) => {
    res.json(view(await findOwned(Interview, req.params.id, req.userId, 'Interview')));
  });

  router.post('/interviews/:id/answers', llmLimiter, validate(answerBody), async (req, res) => {
    const interview = await findOwned(Interview, req.params.id, req.userId, 'Interview');
    if (interview.status !== 'active') throw new AppError(409, 'This interview is no longer taking answers');
    const turn = interview.turns.at(-1);
    if (turn.id !== req.valid.turnId) throw new AppError(409, 'That question was already answered');

    // Nothing is saved until all model calls succeed, so a failure can simply be retried.
    const { followUpQuestion, ...evaluation } = await evaluateAnswer(
      llm,
      interview,
      turn,
      req.valid.answer,
      await reference(turn.round, `${turn.question} ${req.valid.answer}`),
    );
    Object.assign(turn, { answer: req.valid.answer, mode: req.valid.mode, evaluation, answeredAt: new Date() });

    if (evaluation.score < weakThreshold && turn.followUp < interview.maxFollowUps) {
      interview.turns.push({ round: turn.round, skill: turn.skill, question: followUpQuestion, followUp: turn.followUp + 1 });
    } else if (mainQuestionCount(interview.turns) < interview.plan.length) {
      interview.turns.push(await askNext(interview, `${interview.targetRole} ${req.valid.answer}`));
    } else {
      interview.status = 'answered';
    }
    await interview.save();
    res.json(view(interview));
  });

  router.post('/interviews/:id/finish', llmLimiter, async (req, res) => {
    const interview = await findOwned(Interview, req.params.id, req.userId, 'Interview');
    if (interview.status !== 'completed') {
      if (!interview.turns.some((t) => t.answer)) throw new AppError(400, 'Answer at least one question first');
      interview.report = await buildReport(llm, interview, weakThreshold);
      interview.status = 'completed';
      await interview.save();
    }
    res.json(view(interview));
  });

  return router;
}
