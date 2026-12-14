import { Router } from 'express';
import { z } from 'zod';
import { Roadmap } from './roadmap.model.js';
import { checkPlan, progress, scheduleMonths, WEEKS_PER_MONTH } from './schedule.js';
import { Resume } from '../resume/resume.model.js';
import { Interview } from '../interview/interview.model.js';
import { generateJson } from '../../llm/generateJson.js';
import { roadmapSchema } from '../../llm/schemas.js';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { asData, clip, findOwned } from '../../utils/common.js';
import { notFound } from '../../utils/errors.js';

const createBody = z.object({
  targetRole: z.string().trim().min(2).max(100),
  months: z.number().int().min(1).max(12),
  hoursPerWeek: z.number().int().min(1).max(80),
});
const taskBody = z.object({ status: z.enum(['todo', 'in_progress', 'done']) });

const view = (r) => ({
  id: r.id,
  targetRole: r.targetRole,
  hoursPerWeek: r.hoursPerWeek,
  months: r.months,
  progress: progress(r.months),
  createdAt: r.createdAt,
});

export function roadmapRoutes({ config, llm, llmLimiter }) {
  const router = Router();
  router.use('/roadmaps', requireAuth(config));

  router.post('/roadmaps', llmLimiter, validate(createBody), async (req, res) => {
    const { targetRole, months, hoursPerWeek } = req.valid;
    const [resume, lastInterview] = await Promise.all([
      Resume.findOne({ userId: req.userId }),
      Interview.findOne({ userId: req.userId, status: 'completed' }).sort({ createdAt: -1 }),
    ]);
    const plan = await generateJson(llm, {
      system: 'You are a practical career mentor for software students. Tasks must be concrete and checkable.',
      schema: roadmapSchema,
      prompt: [
        `Target role: ${asData('role', targetRole)}`,
        asData('resume', resume ? clip(resume.parsed ? JSON.stringify(resume.parsed) : resume.text, 5000) : 'none'),
        asData('weak_areas', lastInterview?.report?.weakAreas?.join(', ') || 'unknown'),
        `Plan exactly ${months} month(s). Each month's estimatedHours must total at most ${Math.floor(hoursPerWeek * WEEKS_PER_MONTH)}.`,
        'Skip what the resume already shows well. Cover weak areas early. Do not include any links.',
      ].join('\n\n'),
      extraCheck: (p) => checkPlan(p, months, hoursPerWeek),
    });
    const roadmap = await Roadmap.create({
      userId: req.userId,
      targetRole,
      hoursPerWeek,
      months: scheduleMonths(plan.months),
    });
    res.status(201).json(view(roadmap));
  });

  router.get('/roadmaps', async (req, res) => {
    const items = await Roadmap.find({ userId: req.userId }).sort({ createdAt: -1 }).limit(20);
    res.json({ roadmaps: items.map(view) });
  });

  router.get('/roadmaps/:id', async (req, res) => {
    res.json(view(await findOwned(Roadmap, req.params.id, req.userId, 'Roadmap')));
  });

  router.patch('/roadmaps/:id/tasks/:taskId', validate(taskBody), async (req, res) => {
    const roadmap = await findOwned(Roadmap, req.params.id, req.userId, 'Roadmap');
    const task = roadmap.months.flatMap((m) => [...m.tasks]).find((t) => t.id === req.params.taskId);
    if (!task) throw notFound('Task');
    task.status = req.valid.status;
    task.completedAt = req.valid.status === 'done' ? new Date() : undefined;
    await roadmap.save();
    res.json(view(roadmap));
  });

  router.delete('/roadmaps/:id', async (req, res) => {
    await (await findOwned(Roadmap, req.params.id, req.userId, 'Roadmap')).deleteOne();
    res.status(204).end();
  });

  return router;
}
