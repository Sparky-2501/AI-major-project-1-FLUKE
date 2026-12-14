import multer from 'multer';

/** Files stay in memory only; nothing is written to disk. */
export const memoryUpload = (maxMb) =>
  multer({ storage: multer.memoryStorage(), limits: { fileSize: maxMb * 1024 * 1024, files: 1 } });
