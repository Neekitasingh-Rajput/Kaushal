// Daily checks: deadlines, expiring certificates and revalidation. Safe to run repeatedly.
import { Assignment, Certificate, CompetencyRecord, Competency, Module, User } from '../models/index.js';
import { addDays, DUE_SOON_DAYS } from './rules.js';
import { assignModule, isOpen } from './assignmentService.js';
import { notify } from './notify.js';

export async function runDueChecks(actor) {
  const now = new Date();
  const soon = addDays(now, DUE_SOON_DAYS);
  const activeIds = new Set((await User.find({ status: 'active' }).select('_id')).map((u) => String(u._id)));
  const result = { deadlineAlerts: 0, expiringCertificates: 0, refreshersAssigned: 0, revalidations: 0 };

  const assignments = await Assignment.find({ dueDate: { $lt: addDays(now, 7) } }).populate('moduleId', 'title');
  for (const a of assignments.filter((x) => isOpen(x) && activeIds.has(String(x.userId)))) {
    const overdue = a.dueDate < now;
    await notify(a.userId, `${overdue ? 'Overdue' : 'Due soon'}: ${a.moduleId.title}`, `/learning/${a._id}`, `${overdue ? 'overdue' : 'due'}:${a._id}`);
    result.deadlineAlerts += 1;
  }

  const certificates = await Certificate.find({ expiresAt: { $ne: null, $lt: soon } });
  for (const certificate of certificates.filter((c) => activeIds.has(String(c.userId)))) {
    const module = await Module.findById(certificate.moduleId);
    if (!module || module.archived) continue;
    // Skip certificates already replaced by a newer one.
    const newer = await Certificate.findOne({ userId: certificate.userId, moduleId: module._id, issuedAt: { $gt: certificate.issuedAt } });
    if (newer) continue;
    await notify(certificate.userId, `Certificate expiring: ${module.title}`, '/my-competencies', `cert:${certificate._id}`);
    result.expiringCertificates += 1;
    result.refreshersAssigned += await assignModule({ userId: certificate.userId, moduleId: module._id, source: 'refresher', actor, cycleKey: `refresh-${certificate.certificateNo}` });
  }

  const records = await CompetencyRecord.find({ validUntil: { $ne: null, $lt: soon } });
  for (const record of records.filter((r) => activeIds.has(String(r.userId)))) {
    const competency = await Competency.findById(record.competencyId);
    await notify(record.userId, `Revalidation due: ${competency.name}`, '/my-competencies', `reval:${record._id}:${record.validUntil.toISOString().slice(0, 10)}`);
    result.revalidations += 1;
  }
  return result;
}
