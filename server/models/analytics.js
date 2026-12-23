// First-party web analytics events. No IP address, query string or page content is stored.
import { Schema, model, ref } from './base.js';

export const EVENT_RETENTION_DAYS = 180;

const webEventSchema = new Schema({
  sessionId: { type: String, required: true }, // random, one per browser tab
  userId: ref('User'),                         // empty for visitors who are not signed in
  role: { type: String, default: 'visitor' },
  page: { type: String, required: true },      // normalised, e.g. /app/employees/:id
  device: { type: String, enum: ['mobile', 'tablet', 'desktop'], required: true },
  referrer: String,                            // external site host only
}, { timestamps: { createdAt: true, updatedAt: false } });

// MongoDB deletes events automatically after the retention period.
webEventSchema.index({ createdAt: 1 }, { expireAfterSeconds: EVENT_RETENTION_DAYS * 24 * 60 * 60 });
webEventSchema.index({ sessionId: 1, createdAt: 1 });

export const WebEvent = model('WebEvent', webEventSchema);
