// Sign in, sign out and password change.
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/index.js';
import { ApiError, ok } from '../utils/http.js';

const cookie = { httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production' };

export async function login(req, res) {
  const user = await User.findOne({ email: req.body.email.toLowerCase() }).select('+passwordHash');
  const valid = user && user.status === 'active' && await bcrypt.compare(req.body.password, user.passwordHash);
  if (!valid) throw new ApiError(401, 'Email or password is incorrect'); // same message for both
  const token = jwt.sign({ sub: String(user._id) }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
  res.cookie('token', token, { ...cookie, maxAge: 8 * 60 * 60 * 1000 });
  ok(res, { _id: user._id, name: user.name, role: user.role });
}

export function logout(req, res) {
  res.clearCookie('token', cookie);
  ok(res, null);
}

export const me = (req, res) => ok(res, { _id: req.user._id, name: req.user.name, role: req.user.role, email: req.user.email });

export async function changePassword(req, res) {
  const user = await User.findById(req.user._id).select('+passwordHash');
  if (!await bcrypt.compare(req.body.current, user.passwordHash)) throw new ApiError(400, 'Current password is incorrect');
  user.passwordHash = await bcrypt.hash(req.body.next, 10);
  await user.save();
  ok(res, null);
}
