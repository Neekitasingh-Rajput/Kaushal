// Builds the Express application. Kept apart from server.js so tests can import it.
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { router } from './routes/index.js';
import { errorHandler } from './middleware/common.js';
import { ApiError } from './utils/http.js';

export const app = express();

app.use(helmet());
app.use(cors({ origin: env.clientOrigin, credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());
if (process.env.NODE_ENV !== 'test') app.use(morgan('dev'));

app.use('/api/v1', router);
app.use((_req, _res) => { throw new ApiError(404, 'Endpoint not found'); });
app.use(errorHandler);
