// Entry point: connect to MongoDB, start the API, schedule the daily checks.
import mongoose from 'mongoose';
import { env } from './config/env.js';
import { app } from './app.js';
import { runDueChecks } from './services/jobService.js';

try {
  await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 5000 });
} catch (error) {
  console.error(`\nCannot reach MongoDB at ${env.mongoUri}\nIs the MongoDB service running? (${error.message})\n`);
  process.exit(1);
}

app.listen(env.port, () => console.log(`API ready on http://localhost:${env.port}`));

const daily = () => runDueChecks().catch((error) => console.error('Daily check failed:', error.message));
daily();
setInterval(daily, 24 * 60 * 60 * 1000);
