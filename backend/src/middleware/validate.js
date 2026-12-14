import { AppError } from '../utils/errors.js';

/** Validate request data with a zod schema; the parsed result lands on req.valid. */
export const validate =
  (schema, source = 'body') =>
  (req, _res, next) => {
    const result = schema.safeParse(req[source] ?? {});
    if (!result.success) {
      const details = result.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
      return next(new AppError(400, 'Invalid request', details));
    }
    req.valid = result.data;
    next();
  };
