// Authentication (who are you) and authorization (what may you do).
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/index.js';
import { ApiError } from '../utils/http.js';

export async function authenticate(req, res, next) {
  let payload;
  try {
    payload = jwt.verify(req.cookies.token, env.jwtSecret);
  } catch {
    throw new ApiError(401, 'Please sign in');
  }
  // Reload on every request so deactivation and role changes apply at once.
  const user = await User.findById(payload.sub);
  if (!user || user.status !== 'active') throw new ApiError(401, 'This account is not active');
  req.user = user;
  next();
}

export const authorize = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) throw new ApiError(403, 'You do not have permission to do this');
  next();
};
