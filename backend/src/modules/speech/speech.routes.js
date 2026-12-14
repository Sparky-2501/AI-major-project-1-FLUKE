import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { memoryUpload } from '../../middleware/upload.js';
import { AppError } from '../../utils/errors.js';

/**
 * Audio is transcribed from memory and then discarded. Video is refused outright:
 * the camera preview stays in the browser. The frontend shows the transcript, lets the
 * user fix mistakes, and sends it to /interviews/:id/answers with mode "video".
 */
export function speechRoutes({ config, stt, llmLimiter }) {
  const router = Router();

  router.post(
    '/speech/transcribe',
    requireAuth(config),
    llmLimiter,
    memoryUpload(10).single('audio'),
    async (req, res) => {
      if (!stt) throw new AppError(503, 'Speech-to-text is off. Set STT_PROVIDER in .env.');
      if (!req.file) throw new AppError(400, 'Attach the recording in the "audio" field');
      if (!req.file.mimetype.startsWith('audio/')) throw new AppError(415, 'Send audio only, never video');
      const text = await stt.transcribe(req.file.buffer, req.file.mimetype);
      if (!text) throw new AppError(422, 'No speech detected');
      res.json({ text });
    },
  );

  return router;
}
