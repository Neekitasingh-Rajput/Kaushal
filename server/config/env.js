// Loads .env once and exposes typed settings to the rest of the server.
import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const serverDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const env = {
  port: Number(process.env.PORT || 5000),
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/kaushal',
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  timezone: process.env.REPORT_TIMEZONE || 'Asia/Kolkata', // used to group days and months
  uploadDir: path.resolve(serverDir, process.env.UPLOAD_DIR || '../uploads'),
};

if (!env.jwtSecret) {
  throw new Error('JWT_SECRET is missing. Run "npm run setup" from the project root.');
}
