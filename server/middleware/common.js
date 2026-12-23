// Request validation and the central error handler.
import mongoose from 'mongoose';
import { ApiError } from '../utils/http.js';

/** Validates req.body against a zod schema and replaces it with the cleaned value. */
export const validate = (schema) => (req, res, next) => {
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    const details = parsed.error.issues.map((i) => `${i.path.join('.') || 'body'}: ${i.message}`);
    throw new ApiError(400, `Please check the form. ${details[0]}`, details);
  }
  req.body = parsed.data;
  next();
};

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  let status = err.status || 500;
  let message = err.message;
  if (err instanceof mongoose.Error.ValidationError || err instanceof mongoose.Error.CastError) status = 400;
  if (err.code === 11000) {
    status = 409;
    message = 'A record with the same code, email or ID already exists';
  }
  if (err.code === 'LIMIT_FILE_SIZE') {
    status = 400;
    message = 'File is larger than 10 MB';
  }
  if (status >= 500) {
    console.error(err);
    message = 'Something went wrong on the server';
  }
  res.status(status).json({ success: false, error: { message, details: err.details } });
}
