// Verified levels, the competency matrix and qualification.
import {
  Assignment, Competency, CompetencyEvent, CompetencyRecord, JobRole, ModuleVersion, Module, Verification, User,
} from '../models/index.js';
import { addMonths, competencyStatus, effectiveLevel, isQualifiedStatus } from './rules.js';
import { notifyRole } from './notify.js';
import { isOpen } from './assignmentService.js';

/** The only way a competency level changes. History is written first. */
export async function setLevel({ userId, competencyId, level, actor, source, evidence }) {
  const competency = await Competency.findById(competencyId);
  const record = await CompetencyRecord.findOne({ userId, competencyId });
  await CompetencyEvent.create({ userId, competencyId, fromLevel: record?.level ?? 0, toLevel: level, source, actorId: actor._id, evidence });
  const now = new Date();
  await CompetencyRecord.updateOne(
    { userId, competencyId },
    { $set: { level, assessorId: actor._id, assessedAt: now, evidence, validUntil: competency.validityMonths ? addMonths(now, competency.validityMonths) : null } },
    { upsert: true },
  );
}

/** Opens a verification request unless one is already pending. */
export async function requestVerification({ userId, competencyId, targetLevel, reason }) {
  const pending = await Verification.findOne({ userId, competencyId, status: 'pending' });
  if (pending) return false;
  const request = await Verification.create({ userId, competencyId, targetLevel, reason });
  const user = await User.findById(userId);
  await notifyRole('evaluator', `${user.name} is awaiting competency verification`, '/verifications', `verify:${request._id}`);
  return true;
}

/** Published modules that develop a competency. */
export async function modulesFor(competencyId) {
  const modules = await Module.find({ archived: false, publishedVersionId: { $ne: null } });
  const versions = await ModuleVersion.find({ _id: { $in: modules.map((m) => m.publishedVersionId) }, competencyId });
  return versions
    .map((v) => ({ module: modules.find((m) => String(m._id) === String(v.moduleId)), grantsLevel: v.grantsLevel, durationMinutes: v.durationMinutes }))
    .sort((a, b) => b.grantsLevel - a.grantsLevel);
}

/** One row per competency the employee's role requires, plus any others on record. */
export async function matrixFor(user) {
  const [jobRole, competencies, records, pending, assignments] = await Promise.all([
    user.jobRoleId ? JobRole.findById(user.jobRoleId) : null,
    Competency.find(),
    CompetencyRecord.find({ userId: user._id }).populate('assessorId', 'name'),
    Verification.find({ userId: user._id, status: 'pending' }),
    Assignment.find({ userId: user._id, state: { $ne: 'cancelled' } }),
  ]);
  const versions = await ModuleVersion.find({ _id: { $in: assignments.map((a) => a.versionId) } });
  const training = await Promise.all(competencies.map((c) => modulesFor(c._id)));

  const required = new Map((jobRole?.requirements || []).map((r) => [String(r.competencyId), r.level]));
  return competencies
    .map((competency, index) => {
      const id = String(competency._id);
      const record = records.find((r) => String(r.competencyId) === id);
      const need = required.get(id) || 0;
      if (!need && !record) return null;
      const linked = assignments.find((a) => isOpen(a) && versions.some((v) => String(v._id) === String(a.versionId) && String(v.competencyId) === id));
      const level = effectiveLevel(record);
      return {
        competencyId: id,
        code: competency.code,
        name: competency.name,
        required: need,
        level,
        gap: Math.max(0, need - level),
        status: competencyStatus({ required: need, record, pending: pending.some((p) => String(p.competencyId) === id), assignmentState: linked?.state }),
        evidence: record?.evidence || '',
        assessedAt: record?.assessedAt,
        assessor: record?.assessorId?.name,
        validUntil: record?.validUntil,
        training: level < need ? training[index].map((t) => t.module.title) : [],
      };
    })
    .filter(Boolean);
}

/** Qualified = every required competency met and every mandatory module completed. */
export async function readiness(user) {
  const matrix = await matrixFor(user);
  const assignments = await Assignment.find({ userId: user._id, mandatory: true, state: { $ne: 'cancelled' } });
  const required = matrix.filter((row) => row.required);
  const met = required.filter((row) => row.level >= row.required && (isQualifiedStatus(row.status) || row.status === 'Awaiting Verification'));
  const done = assignments.filter((a) => a.state === 'completed').length;
  const overdue = assignments.filter((a) => isOpen(a) && a.dueDate < new Date()).length;
  return {
    competenciesRequired: required.length,
    competenciesMet: met.length,
    mandatoryTotal: assignments.length,
    mandatoryCompleted: done,
    overdue,
    qualified: required.length > 0 && met.length === required.length && done === assignments.length,
  };
}
