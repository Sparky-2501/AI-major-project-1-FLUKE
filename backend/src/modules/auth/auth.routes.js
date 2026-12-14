import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { User } from './user.model.js';
import { requireAuth, signToken } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { AppError, notFound } from '../../utils/errors.js';
import { Resume } from '../resume/resume.model.js';
import { Interview } from '../interview/interview.model.js';
import { Roadmap } from '../roadmap/roadmap.model.js';
import { ExamAttempt } from '../exams/attempt.model.js';

const password = z
  .string()
  .min(8, 'Use at least 8 characters')
  .refine((p) => Buffer.byteLength(p) <= 72, 'Password is too long');

const signupBody = z.object({ name: z.string().trim().min(2).max(80), email: z.email().max(200), password });
const loginBody = z.object({ email: z.email(), password: z.string().min(1).max(200) });
const profileBody = z
  .object({
    name: z.string().trim().min(2).max(80),
    targetRole: z.string().trim().max(100),
    college: z.string().trim().max(150),
    graduationYear: z.number().int().min(2000).max(2100),
    hoursPerWeek: z.number().int().min(1).max(100),
    bio: z.string().trim().max(500),
  })
  .partial()
  .strict();

const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, profile: u.profile });

export function authRoutes({ config }) {
  const router = Router();

  router.post('/auth/signup', validate(signupBody), async (req, res) => {
    const { name, email, password: plain } = req.valid;
    try {
      const user = await User.create({ name, email, passwordHash: await bcrypt.hash(plain, 12) });
      res.status(201).json({ token: signToken(user.id, config), user: publicUser(user) });
    } catch (err) {
      if (err.code === 11000) throw new AppError(409, 'An account with this email already exists');
      throw err;
    }
  });

  router.post('/auth/login', validate(loginBody), async (req, res) => {
    const user = await User.findOne({ email: req.valid.email.toLowerCase() }).select('+passwordHash');
    const ok = user && (await bcrypt.compare(req.valid.password, user.passwordHash));
    if (!ok) throw new AppError(401, 'Wrong email or password');
    res.json({ token: signToken(user.id, config), user: publicUser(user) });
  });

  router.get('/me', requireAuth(config), async (req, res) => {
    const user = await User.findById(req.userId);
    if (!user) throw notFound('User');
    res.json({ user: publicUser(user) });
  });

  router.patch('/me', requireAuth(config), validate(profileBody), async (req, res) => {
    const { name, ...profile } = req.valid;
    const update = Object.fromEntries(Object.entries(profile).map(([k, v]) => [`profile.${k}`, v]));
    if (name) update.name = name;
    const user = await User.findByIdAndUpdate(req.userId, { $set: update }, { returnDocument: 'after' });
    if (!user) throw notFound('User');
    res.json({ user: publicUser(user) });
  });

  // Removes the account and everything stored for it.
  router.delete('/me', requireAuth(config), validate(loginBody.pick({ password: true })), async (req, res) => {
    const user = await User.findById(req.userId).select('+passwordHash');
    if (!user || !(await bcrypt.compare(req.valid.password, user.passwordHash))) throw new AppError(401, 'Wrong password');
    await Promise.all([
      Resume.deleteMany({ userId: user._id }),
      Interview.deleteMany({ userId: user._id }),
      Roadmap.deleteMany({ userId: user._id }),
      ExamAttempt.deleteMany({ userId: user._id }),
    ]);
    await user.deleteOne();
    res.status(204).end();
  });

  return router;
}
