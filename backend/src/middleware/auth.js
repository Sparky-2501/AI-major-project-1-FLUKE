import jwt from 'jsonwebtoken';
import { AppError } from '../utils/errors.js';

export function signToken(userId, config) {
  return jwt.sign({ sub: String(userId) }, config.jwtSecret, {
    algorithm: 'HS256',
    expiresIn: config.jwtExpiresIn,
  });
}

export function requireAuth(config) {
  return (req, _res, next) => {
    const [scheme, token] = (req.headers.authorization || '').split(' ');
    if (scheme !== 'Bearer' || !token) return next(new AppError(401, 'Login required'));
    try {
      req.userId = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] }).sub;
      next();
    } catch {
      next(new AppError(401, 'Session expired or invalid. Please log in again.'));
    }
  };
}
