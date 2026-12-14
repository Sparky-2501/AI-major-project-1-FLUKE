import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { findContent } from './sources.js';
import { Interview } from '../interview/interview.model.js';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';

// Cached for a day: YouTube search has a small daily quota.
const cacheSchema = new mongoose.Schema({
  topic: { type: String, unique: true },
  data: mongoose.Schema.Types.Mixed,
  createdAt: { type: Date, default: Date.now, expires: 60 * 60 * 24 },
});
const ContentCache = mongoose.model('ContentCache', cacheSchema);

const query = z.object({ topic: z.string().trim().min(2).max(80).optional() });

export function contentRoutes({ config, fetchImpl }) {
  const router = Router();

  router.get('/content', requireAuth(config), validate(query, 'query'), async (req, res) => {
    let { topic } = req.valid;
    let basedOn = 'your search';
    if (!topic) {
      const last = await Interview.findOne({ userId: req.userId, status: 'completed' }).sort({ createdAt: -1 });
      topic = last?.report?.weakAreas?.[0];
      basedOn = topic ? 'your latest interview report' : 'the default topic';
      topic ||= 'system design';
    }
    const key = topic.toLowerCase();
    let data = (await ContentCache.findOne({ topic: key }))?.data;
    if (!data) {
      const { complete, ...found } = await findContent(topic, { fetchImpl, youtubeApiKey: config.youtubeApiKey });
      data = found;
      // A temporary outage is not remembered.
      if (complete) await ContentCache.updateOne({ topic: key }, { data }, { upsert: true });
    }
    res.json({ topic, basedOn, ...data });
  });

  return router;
}
