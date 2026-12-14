import multer from 'multer';

const DB_ERRORS = new Set([
  'MongooseServerSelectionError',
  'MongoServerSelectionError',
  'MongoNetworkError',
  'MongoNetworkTimeoutError',
  'MongoNotConnectedError',
  'MongoTopologyClosedError',
]);
const isDbDown = (err) => DB_ERRORS.has(err.name) || /buffering timed out/i.test(err.message || '');

export function errorHandler(err, _req, res, _next) {
  if (err instanceof multer.MulterError) {
    return res.status(err.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ error: err.message, code: 'bad_upload' });
  }
  if (err.name === 'VersionError') {
    return res.status(409).json({ error: 'This was updated by another request. Reload and try again.', code: 'conflict' });
  }
  if (isDbDown(err)) {
    if (process.env.NODE_ENV !== 'test') console.error('Database unavailable:', err.message);
    return res.status(503).json({ error: 'The database is unreachable right now.', code: 'db_unavailable' });
  }
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Request body is not valid JSON', code: 'bad_request' });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Request is too large', code: 'bad_request' });

  const status = err.status || err.statusCode || 500;
  if (status >= 500 && process.env.NODE_ENV !== 'test') console.error(err);
  res.status(status).json({
    error: status === 500 ? 'Something went wrong' : err.message,
    code: err.code && typeof err.code === 'string' ? err.code : status === 500 ? 'server_error' : undefined,
    ...(err.details && { details: err.details }),
  });
}
