import { Router } from 'express';
import { Resume } from './resume.model.js';
import { extractResumeText } from './extractText.js';
import { generateJson } from '../../llm/generateJson.js';
import { resumeSchema } from '../../llm/schemas.js';
import { requireAuth } from '../../middleware/auth.js';
import { memoryUpload } from '../../middleware/upload.js';
import { asData } from '../../utils/common.js';
import { AppError, notFound } from '../../utils/errors.js';

const parseWithLlm = (llm, text) =>
  generateJson(llm, {
    system: 'You extract structured facts from resumes. Use only what is written. Never invent anything.',
    prompt: `Extract this resume.\n${asData('resume', text)}`,
    schema: resumeSchema,
    temperature: 0,
  });

export function resumeRoutes({ config, llm, llmLimiter }) {
  const router = Router();
  router.use('/resume', requireAuth(config));

  router.post('/resume', llmLimiter, memoryUpload(5).single('resume'), async (req, res) => {
    if (!req.file) throw new AppError(400, 'Attach the file in the "resume" field');
    const text = await extractResumeText(req.file.buffer);

    // Keep the upload even if the model is down; /resume/reparse can fill it in later.
    let parsed = null;
    let warning;
    try {
      parsed = await parseWithLlm(llm, text);
    } catch (err) {
      if (!err.status) throw err;
      warning = `Saved, but AI parsing failed: ${err.message}`;
    }
    const resume = await Resume.findOneAndUpdate(
      { userId: req.userId },
      { fileName: req.file.originalname, text, parsed },
      { upsert: true, returnDocument: 'after' },
    );
    res.status(201).json({ fileName: resume.fileName, parsed, warning });
  });

  router.post('/resume/reparse', llmLimiter, async (req, res) => {
    const resume = await Resume.findOne({ userId: req.userId });
    if (!resume) throw notFound('Resume');
    resume.parsed = await parseWithLlm(llm, resume.text);
    await resume.save();
    res.json({ fileName: resume.fileName, parsed: resume.parsed });
  });

  router.get('/resume', async (req, res) => {
    const resume = await Resume.findOne({ userId: req.userId });
    if (!resume) throw notFound('Resume');
    res.json({ fileName: resume.fileName, parsed: resume.parsed, updatedAt: resume.updatedAt });
  });

  router.delete('/resume', async (req, res) => {
    await Resume.deleteOne({ userId: req.userId });
    res.status(204).end();
  });

  return router;
}
