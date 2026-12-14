import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { rateLimit } from 'express-rate-limit';
import { authRoutes } from './modules/auth/auth.routes.js';
import { resumeRoutes } from './modules/resume/resume.routes.js';
import { interviewRoutes } from './modules/interview/interview.routes.js';
import { roadmapRoutes } from './modules/roadmap/roadmap.routes.js';
import { questionRoutes } from './modules/questions/question.routes.js';
import { examRoutes } from './modules/exams/exam.routes.js';
import { createNotesStore } from './modules/notes/store.js';
import { adminRoutes } from './modules/admin/admin.routes.js';
import { speechRoutes } from './modules/speech/speech.routes.js';
import { contentRoutes } from './modules/content/content.routes.js';
import { errorHandler } from './middleware/error.js';

/** Dependencies are passed in, so tests can swap the real AI and network for fakes. */
export function createApp(deps) {
  const { config } = deps;
  const app = express();
  app.set('trust proxy', config.trustProxy);
  app.use(helmet());
  app.use(cors({ origin: config.corsOrigin }));
  app.use(express.json({ limit: '100kb' }));

  const limiter = (limit, windowMinutes) =>
    config.rateLimit
      ? rateLimit({
          windowMs: windowMinutes * 60_000,
          limit,
          standardHeaders: true,
          legacyHeaders: false,
          handler: (_req, res) => res.status(429).json({ error: 'Too many requests. Wait a few minutes and try again.', code: 'rate_limited' }),
        })
      : (_req, _res, next) => next();
  const embeddings = deps.embeddings ?? null;
  const context = {
    stt: null,
    fetchImpl: fetch,
    ...deps,
    embeddings,
    notes: deps.notes || createNotesStore(embeddings),
    verifier: deps.verifier || deps.llm,
    limit: limiter,
    llmLimiter: limiter(60, 5),
  };

  if (config.production) {
    app.use((req, res, next) => {
      const started = Date.now();
      res.on('finish', () => console.log(`${req.method} ${req.originalUrl.split('?')[0]} ${res.statusCode} ${Date.now() - started}ms`));
      next();
    });
  }

  // Cheap check the frontend polls while it shows an error page, so it can recover by itself.
  let llmCheck = { at: 0, ok: null };
  app.get('/api/status', async (_req, res) => {
    if (deps.llm.ping && Date.now() - llmCheck.at > 5000) llmCheck = { at: Date.now(), ok: await deps.llm.ping() };
    res.json({ api: true, db: mongoose.connection.readyState === 1, llm: deps.llm.ping ? llmCheck.ok : null });
  });
  app.get('/api/health', (_req, res) => res.json({ ok: true, llm: deps.llm.name, model: deps.llm.model }));
  app.use('/api/auth', limiter(30, 15));
  const modules = [
    authRoutes, resumeRoutes, interviewRoutes, // phase 1
    roadmapRoutes, // phase 2
    questionRoutes, examRoutes, // phase 3
    speechRoutes, contentRoutes, // phase 4
    adminRoutes, // hidden; only mounted when ADMIN_PATH is set
  ];
  for (const routes of modules) {
    app.use('/api', routes(context));
  }
  app.use((_req, res) => res.status(404).json({ error: 'Route not found', code: 'not_found' }));
  app.use(errorHandler);
  return app;
}
