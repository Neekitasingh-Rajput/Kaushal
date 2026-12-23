// In-app notifications and audit entries.
import { Notification, AuditLog, User } from '../models/index.js';

/** Creates a notification once per (user, dedupeKey). */
export async function notify(userId, message, link, dedupeKey) {
  await Notification.updateOne(
    { userId, dedupeKey },
    { $setOnInsert: { userId, message, link, dedupeKey } },
    { upsert: true },
  );
}

export async function notifyRole(role, message, link, dedupeKey) {
  const users = await User.find({ role, status: 'active' }).select('_id');
  await Promise.all(users.map((u) => notify(u._id, message, link, dedupeKey)));
}

export function audit(actor, action, entity, entityId, summary, before, after) {
  return AuditLog.create({ actorId: actor?._id, action, entity, entityId: String(entityId ?? ''), summary, before, after });
}
