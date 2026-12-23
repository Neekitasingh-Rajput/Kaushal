// Dashboards, analytics, notifications and the audit log. All figures come from the database.
import {
  Assignment, Attempt, AuditLog, Certificate, Department, Evaluation, EvaluationCycle, JobRole, Module, Notification, User, Verification,
} from '../models/index.js';
import { matrixFor, readiness } from '../services/competencyService.js';
import { isOpen } from '../services/assignmentService.js';
import { runDueChecks } from '../services/jobService.js';
import { addDays, DUE_SOON_DAYS } from '../services/rules.js';
import { ok } from '../utils/http.js';

const percent = (part, whole) => (whole ? Math.round((part / whole) * 100) : 0);

/** Loads every active employee with matrix and readiness. Fine for MVP-sized data. */
async function workforce() {
  const users = await User.find({ role: 'employee', status: 'active' });
  return Promise.all(users.map(async (user) => ({ user, matrix: await matrixFor(user), ready: await readiness(user) })));
}

async function adminData() {
  const now = new Date();
  const [people, departments, jobRoles, modules, assignments, attempts, cycles, certificates] = await Promise.all([
    workforce(), Department.find(), JobRole.find(),
    Module.countDocuments({ archived: false, publishedVersionId: { $ne: null } }),
    Assignment.find({ state: { $ne: 'cancelled' } }),
    Attempt.find({ result: { $ne: 'pending_review' } }).select('result'),
    EvaluationCycle.find({ endDate: { $gte: now } }).sort('startDate'),
    Certificate.countDocuments({ expiresAt: { $ne: null, $gte: now, $lt: addDays(now, DUE_SOON_DAYS) } }),
  ]);
  const employeeIds = new Set(people.map((p) => String(p.user._id)));
  const rows = assignments.filter((a) => employeeIds.has(String(a.userId)));
  const mandatory = rows.filter((a) => a.mandatory);
  const done = (list) => list.filter((a) => a.state === 'completed').length;

  const byDepartment = departments.map((d) => {
    const members = people.filter((p) => String(p.user.departmentId) === String(d._id));
    const ids = new Set(members.map((p) => String(p.user._id)));
    const own = mandatory.filter((a) => ids.has(String(a.userId)));
    return {
      name: d.name,
      completion: percent(done(own), own.length),
      overdue: own.filter((a) => isOpen(a) && a.dueDate < now).length,
      qualified: members.filter((p) => p.ready.qualified).length,
      notQualified: members.filter((p) => !p.ready.qualified).length,
    };
  });

  const byRole = jobRoles.map((role) => {
    const cells = people.filter((p) => String(p.user.jobRoleId) === String(role._id)).flatMap((p) => p.matrix.filter((m) => m.required));
    const average = (key) => (cells.length ? Math.round((cells.reduce((sum, c) => sum + c[key], 0) / cells.length) * 10) / 10 : 0);
    return { name: role.title, current: average('level'), required: average('required') };
  });

  const gaps = new Map();
  const statuses = new Map();
  for (const cell of people.flatMap((p) => p.matrix.filter((m) => m.required))) {
    if (cell.gap) gaps.set(cell.name, (gaps.get(cell.name) || 0) + 1);
    statuses.set(cell.status, (statuses.get(cell.status) || 0) + 1);
  }

  return {
    stats: {
      employees: people.length,
      activeModules: modules,
      completionRate: percent(done(rows), rows.length),
      mandatoryCompletion: percent(done(mandatory), mandatory.length),
      overdue: rows.filter((a) => isOpen(a) && a.dueDate < now).length,
      passRate: percent(attempts.filter((a) => a.result === 'passed').length, attempts.length),
      qualificationRate: percent(people.filter((p) => p.ready.qualified).length, people.length),
      withGaps: people.filter((p) => p.matrix.some((m) => m.gap)).length,
      expiringCertificates: certificates,
      upcomingCycles: cycles.length,
    },
    cycles,
    byDepartment,
    byRole,
    gapsByCompetency: [...gaps].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
    statuses: [...statuses].map(([name, count]) => ({ name, count })),
    attention: people.filter((p) => p.ready.overdue || p.matrix.some((m) => m.status === 'Expired'))
      .map((p) => ({ _id: p.user._id, name: p.user.name, overdue: p.ready.overdue, expired: p.matrix.filter((m) => m.status === 'Expired').length })),
  };
}

export async function dashboard(req, res) {
  const { role, _id } = req.user;
  if (role === 'admin') return ok(res, await adminData());
  if (role === 'employee') {
    const [matrix, ready, assignments, certificates, evaluations] = await Promise.all([
      matrixFor(req.user), readiness(req.user),
      Assignment.find({ userId: _id, state: { $ne: 'cancelled' } }).populate('moduleId', 'title').sort('dueDate'),
      Certificate.find({ userId: _id }).populate('moduleId', 'title').sort('-issuedAt'),
      Evaluation.find({ userId: _id, status: { $ne: 'approved' } }).populate('cycleId', 'name endDate'),
    ]);
    return ok(res, { matrix, readiness: ready, assignments, certificates, evaluations });
  }
  if (role === 'evaluator') {
    const evaluations = await Evaluation.find({ evaluatorId: _id }).populate('userId', 'name').populate('cycleId', 'name endDate');
    const verifications = await Verification.find({ status: 'pending' }).populate('userId', 'name').populate('competencyId', 'name');
    const assigned = await User.find({ _id: { $in: evaluations.map((e) => e.userId) } });
    const withGaps = [];
    for (const user of assigned) {
      const gaps = (await matrixFor(user)).filter((m) => m.gap);
      if (gaps.length) withGaps.push({ _id: user._id, name: user.name, gaps: gaps.map((g) => g.name), training: [...new Set(gaps.flatMap((g) => g.training))] });
    }
    return ok(res, { evaluations, verifications, withGaps, assignedCount: assigned.length });
  }
  const modules = await Module.find({ ownerId: _id });
  const rows = await Assignment.find({ moduleId: { $in: modules.map((m) => m._id) }, state: { $ne: 'cancelled' } }).populate('moduleId', 'title');
  const byModule = modules.map((m) => {
    const own = rows.filter((r) => String(r.moduleId._id) === String(m._id));
    return { _id: m._id, name: m.title, assigned: own.length, completed: own.filter((r) => r.state === 'completed').length, failed: own.filter((r) => r.state === 'failed').length };
  });
  return ok(res, { modules: modules.length, byModule, pendingReviews: await Attempt.countDocuments({ result: 'pending_review' }) });
}

export async function listNotifications(req, res) {
  ok(res, await Notification.find({ userId: req.user._id }).sort('-createdAt').limit(50));
}

export async function readNotifications(req, res) {
  await Notification.updateMany({ userId: req.user._id, readAt: null }, { $set: { readAt: new Date() } });
  ok(res, null);
}

export async function listAudit(req, res) {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = 20;
  const [rows, total] = await Promise.all([
    AuditLog.find().sort('-createdAt').skip((page - 1) * limit).limit(limit).populate('actorId', 'name'),
    AuditLog.countDocuments(),
  ]);
  ok(res, { rows, page, pages: Math.ceil(total / limit) || 1, total });
}

export const runJobs = async (req, res) => ok(res, await runDueChecks(req.user));
