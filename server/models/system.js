// Notifications and the audit trail.
import { Schema, model, ref, options } from './base.js';

const notificationSchema = new Schema({
  userId: ref('User', true),
  message: { type: String, required: true },
  link: String,
  readAt: Date,
  dedupeKey: { type: String, required: true }, // stops the same alert appearing twice
}, options);
notificationSchema.index({ userId: 1, dedupeKey: 1 }, { unique: true });

const auditSchema = new Schema({
  action: { type: String, required: true },
  actorId: ref('User'),
  entity: String,
  entityId: String,
  summary: String,
  before: Schema.Types.Mixed,
  after: Schema.Types.Mixed,
}, options);
auditSchema.index({ createdAt: -1 });

export const Notification = model('Notification', notificationSchema);
export const AuditLog = model('AuditLog', auditSchema);
