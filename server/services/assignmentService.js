// Assigning modules and enforcing prerequisites.
import { Assignment, Module, ModuleVersion, LearningPath } from '../models/index.js';
import { addDays } from './rules.js';
import { notify, audit } from './notify.js';
import { ApiError } from '../utils/http.js';

const OPEN = ['assigned', 'in_progress', 'awaiting_review', 'failed'];
export const isOpen = (a) => OPEN.includes(a.state);

/**
 * Assigns a published module, plus any prerequisites the employee has not completed.
 * Repeating the call does nothing. Returns the number of assignments created.
 */
export async function assignModule({ userId, moduleId, source, actor, dueDays = 30, mandatory = true, cycleKey = 'initial' }, seen = new Set()) {
  if (seen.has(String(moduleId))) return 0;
  seen.add(String(moduleId));

  const module = await Module.findById(moduleId);
  if (!module || module.archived || !module.publishedVersionId) {
    throw new ApiError(400, 'Only published modules can be assigned');
  }
  const existing = await Assignment.find({ userId, moduleId, state: { $ne: 'cancelled' } });
  if (existing.some(isOpen) || existing.some((a) => a.cycleKey === cycleKey)) return 0;
  // A completed module is only assigned again as a new retraining round.
  if (cycleKey === 'initial' && existing.length) return 0;

  const version = await ModuleVersion.findById(module.publishedVersionId);
  let created = 0;
  for (const prerequisiteId of version.prerequisiteIds) {
    created += await assignModule({ userId, moduleId: prerequisiteId, source: 'prerequisite', actor, dueDays, mandatory }, seen);
  }
  // A cancelled row with the same key is reused so the unique index holds.
  await Assignment.updateOne(
    { userId, moduleId, cycleKey },
    { $set: { versionId: version._id, source, mandatory, dueDate: addDays(new Date(), dueDays), state: 'assigned', completedLessonIds: [], extraAttempts: 0 } },
    { upsert: true },
  );
  await notify(userId, `New training assigned: ${module.title}`, '/learning', `assign:${moduleId}:${cycleKey}`);
  await audit(actor, 'training.assigned', 'Module', module._id, `${module.code} assigned (${source})`);
  return created + 1;
}

/** Assigns every module of the learning paths that match the employee's job role. */
export async function assignPaths(user, actor) {
  if (user.role !== 'employee' || !user.jobRoleId) return 0;
  const paths = await LearningPath.find({ jobRoleIds: user.jobRoleId });
  let created = 0;
  for (const path of paths) {
    for (const item of path.items) {
      const module = await Module.findById(item.moduleId);
      if (!module?.publishedVersionId || module.archived) continue;
      created += await assignModule({ userId: user._id, moduleId: module._id, source: 'learning path', actor, dueDays: item.dueDays, mandatory: item.mandatory });
    }
  }
  return created;
}

/**
 * Titles of prerequisites that block an assignment. Empty means unlocked.
 * A prerequisite is met when it was completed and no retraining for it is overdue.
 */
export async function lockReasons(assignment) {
  const version = await ModuleVersion.findById(assignment.versionId);
  const reasons = [];
  for (const moduleId of version.prerequisiteIds) {
    const rows = await Assignment.find({ userId: assignment.userId, moduleId });
    const completed = rows.some((a) => a.state === 'completed');
    const overdue = rows.some((a) => isOpen(a) && a.dueDate < new Date());
    if (!completed || overdue) {
      const module = await Module.findById(moduleId);
      reasons.push(`Complete "${module.title}" first`);
    }
  }
  return reasons;
}

/** Every learning action calls this, so the lock cannot be skipped through the API. */
export async function assertUnlocked(assignment) {
  const reasons = await lockReasons(assignment);
  if (reasons.length) throw new ApiError(423, `This module is locked. ${reasons.join('. ')}`, reasons);
}
