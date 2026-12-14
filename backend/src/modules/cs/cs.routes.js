import { Router } from 'express';
import { readFile } from 'node:fs/promises';
import { requireAuth } from '../../middleware/auth.js';
import { TOPICS } from '../questions/topics.js';
import { notFound } from '../../utils/errors.js';

export function csRoutes({ config }) {
  const router = Router();
  router.use('/cs', requireAuth(config));

  router.get('/cs/sheets', (_req, res) => {
    res.json({ sheets: Object.entries(TOPICS.cs).map(([subject, t]) => ({ subject, title: t.name })) });
  });

  router.get('/cs/sheets/:subject', async (req, res) => {
    const { subject } = req.params;
    // Only known keys reach the file system, so no path traversal is possible.
    if (!Object.hasOwn(TOPICS.cs, subject)) throw notFound('Sheet');
    const markdown = await readFile(new URL(`./sheets/${subject}.md`, import.meta.url), 'utf8');
    res.json({ subject, title: TOPICS.cs[subject].name, markdown });
  });

  return router;
}
