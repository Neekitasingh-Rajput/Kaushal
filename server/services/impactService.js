// Competency Impact Engine: who is affected by a change, and what must they do?
// analyse* functions only read. apply* functions save the change and act on the analysis.
import {
  Assignment, Attempt, Competency, CompetencyRecord, Department, JobRole, Module, ModuleVersion, User,
} from '../models/index.js';
import { classifyRequirement } from './rules.js';
import { assignModule, isOpen } from './assignmentService.js';
import { modulesFor, requestVerification } from './competencyService.js';
import { audit, notify } from './notify.js';
import { ApiError } from '../utils/http.js';

/** Totals shown above the per-employee table. */
async function summarise(change, people, actions) {
  const [departments, jobRoles] = await Promise.all([Department.find(), JobRole.find()]);
  const nameOf = (list, id, key) => list.find((x) => String(x._id) === String(id))?.[key] || 'Unassigned';
  const rows = people.map((p) => ({ ...p, department: nameOf(departments, p.departmentId, 'name'), jobRole: nameOf(jobRoles, p.jobRoleId, 'title') }));
  const affected = rows.filter((r) => r.category !== 'compliant');

  const workload = new Map();
  for (const row of affected) {
    const entry = workload.get(row.department) || { department: row.department, people: 0, hours: 0 };
    entry.people += 1;
    entry.hours = Math.round((entry.hours + row.minutes / 60) * 10) / 10;
    workload.set(row.department, entry);
  }
  return {
    change,
    counts: {
      affected: affected.length,
      retraining: affected.filter((r) => r.retrain).length,
      revalidation: affected.filter((r) => r.revalidate).length,
      compliant: rows.length - affected.length,
    },
    departments: [...new Set(affected.map((r) => r.department))],
    jobRoles: [...new Set(affected.map((r) => r.jobRole))],
    workload: [...workload.values()],
    recommendedActions: actions,
    people: rows,
  };
}

const person = (user) => ({ userId: String(user._id), name: user.name, employeeId: user.employeeId, departmentId: user.departmentId, jobRoleId: user.jobRoleId });

/** Scenario A: the draft version of a module is about to be published. */
export async function analyseModule(moduleId) {
  const module = await Module.findById(moduleId);
  if (!module) throw new ApiError(404, 'Module not found');
  const draft = module.draftVersionId && await ModuleVersion.findById(module.draftVersionId);
  if (!draft || !module.publishedVersionId) throw new ApiError(400, 'This module has no unpublished change to a published version');

  const major = draft.changeType === 'major';
  const assignments = await Assignment.find({ moduleId, state: { $ne: 'cancelled' } });
  const users = await User.find({ _id: { $in: assignments.map((a) => a.userId) }, status: 'active' });

  const people = users.map((user) => {
    const mine = assignments.filter((a) => String(a.userId) === String(user._id));
    const open = mine.find(isOpen);
    let position = 'completed';
    if (open) position = open.state === 'assigned' && !open.completedLessonIds.length ? 'not_started' : 'in_progress';

    let action = 'No action needed';
    if (position === 'completed' && major) action = 'Retrain on the new version';
    if (position === 'in_progress') action = major ? 'Restart on the new version' : 'Continue on the new version';
    if (position === 'not_started') action = 'Switch to the new version';

    const retrain = major && position !== 'not_started';
    return {
      ...person(user),
      position,
      action,
      retrain,
      revalidate: Boolean(major && position === 'completed' && draft.competencyId && draft.requiresVerification),
      category: position === 'completed' && !major ? 'compliant' : position,
      minutes: major ? draft.durationMinutes : 0,
    };
  });

  const actions = major
    ? ['Publish the new version', 'Assign retraining to everyone who completed the old version', 'Reset progress for partly completed assignments']
    : ['Publish the new version', 'Move open assignments to it; completed training stays valid'];
  return summarise({ type: 'module', title: `${module.code} ${module.title}`, detail: `${draft.changeType} change: ${draft.changeNote || 'no note'}` }, people, actions);
}

/** Publishes the draft and carries out the analysis above. */
export async function applyModuleChange(moduleId, actor) {
  const module = await Module.findById(moduleId);
  const draft = module?.draftVersionId && await ModuleVersion.findById(module.draftVersionId);
  if (!draft) throw new ApiError(400, 'This module has no draft to publish');
  if (draft.state !== 'review') throw new ApiError(409, 'Submit the draft for review before publishing');

  const hadPrevious = Boolean(module.publishedVersionId);
  const report = hadPrevious ? await analyseModule(moduleId) : null;
  if (hadPrevious) await ModuleVersion.updateOne({ _id: module.publishedVersionId }, { $set: { state: 'superseded' } });
  draft.state = 'published';
  draft.reviewerId = actor._id;
  draft.publishedAt = new Date();
  await draft.save();
  module.publishedVersionId = draft._id;
  module.draftVersionId = null;
  await module.save();

  if (report) {
    const major = draft.changeType === 'major';
    for (const row of report.people) {
      const rows = await Assignment.find({ moduleId, userId: row.userId, state: { $ne: 'cancelled' } });
      const open = rows.find(isOpen);
      if (open) {
        open.versionId = draft._id;
        if (major) {
          // Old attempts stay in history but do not count against the new version.
          await Attempt.updateMany({ assignmentId: open._id, result: 'pending_review' }, { $set: { result: 'failed', feedback: 'Superseded by a new module version' } });
          const used = await Attempt.countDocuments({ assignmentId: open._id });
          Object.assign(open, { completedLessonIds: [], state: 'assigned', extraAttempts: used });
        }
        await open.save();
      } else if (major) {
        await assignModule({ userId: row.userId, moduleId, source: 'module update', actor, cycleKey: `v${draft.major}` });
      }
      if (row.category !== 'compliant') await notify(row.userId, `${module.title} has been updated to version ${draft.major}.${draft.minor}`, '/learning', `update:${draft._id}`);
    }
  }
  await audit(actor, 'module.published', 'Module', module._id, `${module.code} v${draft.major}.${draft.minor} published`, undefined, report && report.counts);
  return report;
}

/** Scenarios B and C: a role needs a higher level, or a new competency. */
export async function analyseRequirement({ jobRoleId, competencyId, level }) {
  const [jobRole, competency] = await Promise.all([JobRole.findById(jobRoleId), Competency.findById(competencyId)]);
  if (!jobRole || !competency) throw new ApiError(404, 'Job role or competency not found');
  const current = jobRole.requirements.find((r) => String(r.competencyId) === String(competencyId));
  const users = await User.find({ jobRoleId, role: 'employee', status: 'active' });
  const records = await CompetencyRecord.find({ competencyId, userId: { $in: users.map((u) => u._id) } });
  const available = await modulesFor(competencyId);
  const best = available.find((m) => m.grantsLevel >= level) || available[0];

  const people = [];
  for (const user of users) {
    const record = records.find((r) => String(r.userId) === String(user._id));
    const category = classifyRequirement(record, level);
    const completed = best && await Assignment.findOne({ userId: user._id, moduleId: best.module._id, state: 'completed' });
    const needsTraining = Boolean((category === 'gap' || category === 'not_assessed') && best && !completed);
    let action = 'No action needed';
    if (category === 'revalidation') action = 'Revalidate through verification';
    else if (category !== 'compliant') {
      action = needsTraining ? `Complete ${best.module.code}, then verification` : 'Verification by an evaluator';
      if (!best) action = 'No published training: verification only';
    }
    people.push({
      ...person(user),
      position: category,
      currentLevel: record?.level ?? 0,
      gap: Math.max(0, level - (category === 'revalidation' ? 0 : record?.level ?? 0)),
      category,
      action,
      retrain: needsTraining,
      revalidate: category !== 'compliant',
      moduleId: needsTraining ? String(best.module._id) : null,
      minutes: needsTraining ? best.durationMinutes : 0,
    });
  }

  const actions = ['Save the new requirement'];
  if (people.some((p) => p.retrain)) actions.push(`Assign ${best.module.code} ${best.module.title}`);
  if (people.some((p) => p.category !== 'compliant')) actions.push('Open verification requests for people who need no further training');
  if (!available.length) actions.push(`Create training for ${competency.name}: no published module covers it`);
  else if (best.grantsLevel < level) actions.push(`Note: no module targets level ${level}; ${best.module.code} targets level ${best.grantsLevel}`);

  return summarise({
    type: 'requirement',
    title: `${jobRole.title}: ${competency.name}`,
    detail: current ? `Required level ${current.level} to ${level}` : `New requirement at level ${level}`,
  }, people, actions);
}

export async function applyRequirementChange(input, actor) {
  const report = await analyseRequirement(input);
  const jobRole = await JobRole.findById(input.jobRoleId);
  const current = jobRole.requirements.find((r) => String(r.competencyId) === String(input.competencyId));
  const before = current?.level ?? 0;
  if (current) current.level = input.level;
  else jobRole.requirements.push({ competencyId: input.competencyId, level: input.level });
  await jobRole.save();

  const competency = await Competency.findById(input.competencyId);
  for (const row of report.people.filter((p) => p.category !== 'compliant')) {
    if (row.moduleId) {
      await assignModule({ userId: row.userId, moduleId: row.moduleId, source: 'requirement change', actor });
    } else {
      await requestVerification({ userId: row.userId, competencyId: input.competencyId, targetLevel: input.level, reason: 'Role requirement changed' });
    }
    await notify(row.userId, `Your role now requires ${competency.name} at level ${input.level}`, '/my-competencies', `req:${jobRole._id}:${competency._id}:${input.level}`);
  }
  await audit(actor, 'requirement.changed', 'JobRole', jobRole._id, report.change.title, { level: before }, { level: input.level, counts: report.counts });
  return report;
}
