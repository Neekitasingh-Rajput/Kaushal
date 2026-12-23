// Business intelligence: one "fact table" of training, and the KPIs calculated from it.
// The same facts feed the screen and the CSV export, so the numbers always agree.
import { Assignment, Attempt, Certificate, Department, JobRole, Module, User } from '../models/index.js';
import { matrixFor } from './competencyService.js';
import { DAY, addMonths, isQualifiedStatus, median, overdueRisk } from './rules.js';
import { env } from '../config/env.js';

const percent = (part, whole) => (whole ? Math.round((part / whole) * 100) : 0);
const monthKey = (date) => new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', timeZone: env.timezone }).format(date);
const isOpenState = (state) => !['completed', 'cancelled'].includes(state);

/** Grain: one row per assignment. Dimensions: employee, department, job role, module. */
export async function trainingFacts(departmentId) {
  const users = await User.find({ role: 'employee', status: 'active', ...(departmentId && { departmentId }) });
  const [departments, jobRoles, modules, assignments, attempts] = await Promise.all([
    Department.find(), JobRole.find(), Module.find(),
    Assignment.find({ userId: { $in: users.map((u) => u._id) }, state: { $ne: 'cancelled' } }),
    Attempt.find({ userId: { $in: users.map((u) => u._id) } }).sort('number'),
  ]);
  const byId = (list) => new Map(list.map((x) => [String(x._id), x]));
  const [people, depts, roles, mods] = [users, departments, jobRoles, modules].map(byId);
  const tries = Map.groupBy(attempts, (a) => String(a.assignmentId));
  const now = new Date();

  const rows = assignments.map((a) => {
    const user = people.get(String(a.userId));
    const own = tries.get(String(a._id)) || [];
    const first = own[0];
    const completed = a.state === 'completed';
    return {
      assignmentId: String(a._id),
      userId: String(a.userId),
      employeeId: user.employeeId,
      employee: user.name,
      department: depts.get(String(user.departmentId))?.name || '',
      jobRole: roles.get(String(user.jobRoleId))?.title || '',
      moduleCode: mods.get(String(a.moduleId))?.code,
      module: mods.get(String(a.moduleId))?.title,
      source: a.source,
      mandatory: a.mandatory,
      state: a.state,
      assignedOn: a.createdAt,
      dueOn: a.dueDate,
      completedOn: completed ? a.completedAt : null,
      daysToComplete: completed ? Math.max(0, Math.round((a.completedAt - a.createdAt) / DAY)) : null,
      onTime: completed ? a.completedAt <= a.dueDate : null,
      overdue: isOpenState(a.state) && a.dueDate < now,
      started: a.state !== 'assigned' || a.completedLessonIds.length > 0,
      attempts: own.length,
      firstAttemptPassed: first && first.result !== 'pending_review' ? first.result === 'passed' : null,
      firstAttemptOn: first?.createdAt || null,
      passed: own.some((t) => t.result === 'passed'),
    };
  });
  return { users, departments, rows };
}

/** Grain: one row per employee per competency required by the job role. */
export async function competencyFacts(users, departments) {
  const names = new Map(departments.map((d) => [String(d._id), d.name]));
  const facts = await Promise.all(users.map(async (user) => (await matrixFor(user))
    .filter((cell) => cell.required)
    .map((cell) => ({
      employeeId: user.employeeId,
      employee: user.name,
      department: names.get(String(user.departmentId)) || '',
      competencyCode: cell.code,
      competency: cell.name,
      requiredLevel: cell.required,
      verifiedLevel: cell.level,
      gap: cell.gap,
      status: cell.status,
      met: isQualifiedStatus(cell.status),
      validUntil: cell.validUntil || null,
    }))));
  return facts.flat();
}

function kpis(rows, cells, since) {
  const done = rows.filter((r) => r.completedOn && r.completedOn >= since);
  const firstTries = rows.filter((r) => r.firstAttemptPassed !== null && r.firstAttemptOn >= since);
  const open = rows.filter((r) => isOpenState(r.state));
  const mandatory = rows.filter((r) => r.mandatory);
  // direction: "up" means higher is better. A KPI with no data is neither met nor missed.
  const kpi = (key, label, value, unit, target, direction, basis, definition) => ({
    key, label, value, unit, target, direction, basis, definition,
    met: basis === 0 ? null : direction === 'up' ? value >= target : value <= target,
  });
  return [
    kpi('onTime', 'On-time completion', percent(done.filter((r) => r.onTime).length, done.length), '%', 90, 'up', done.length, 'Completed on or before the due date, out of completions in the period'),
    kpi('firstPass', 'First-attempt pass rate', percent(firstTries.filter((r) => r.firstAttemptPassed).length, firstTries.length), '%', 80, 'up', firstTries.length, 'First attempts that passed, out of graded first attempts in the period'),
    kpi('medianDays', 'Median days to complete', median(done.map((r) => r.daysToComplete)), ' days', 21, 'down', done.length, 'Middle value of days from assignment to completion'),
    kpi('overdue', 'Overdue rate', percent(open.filter((r) => r.overdue).length, open.length), '%', 10, 'down', open.length, 'Open assignments past their due date, today'),
    kpi('mandatory', 'Mandatory completion', percent(mandatory.filter((r) => r.state === 'completed').length, mandatory.length), '%', 95, 'up', mandatory.length, 'Mandatory assignments completed, today'),
    kpi('coverage', 'Competency coverage', percent(cells.filter((c) => c.met).length, cells.length), '%', 85, 'up', cells.length, 'Required competencies currently verified and valid'),
  ];
}

function monthlyTrend(rows, months) {
  const keys = Array.from({ length: months }, (_, i) => monthKey(addMonths(new Date(), i - months + 1)));
  return keys.map((month) => {
    const assigned = rows.filter((r) => monthKey(r.assignedOn) === month).length;
    const done = rows.filter((r) => r.completedOn && monthKey(r.completedOn) === month);
    return { name: month, assigned, completed: done.length, onTime: done.length ? percent(done.filter((r) => r.onTime).length, done.length) : null };
  });
}

/** Learning funnel: each stage is a subset of the one before. */
function funnel(rows) {
  const started = rows.filter((r) => r.started || r.attempts || r.state === 'completed');
  const assessed = started.filter((r) => r.attempts);
  const passed = assessed.filter((r) => r.passed);
  return [
    { name: 'Assigned', count: rows.length },
    { name: 'Started', count: started.length },
    { name: 'Assessed', count: assessed.length },
    { name: 'Passed', count: passed.length },
  ];
}

/** Aggregation pipeline: which assessments are hardest? */
function modulePerformance(userIds) {
  return Attempt.aggregate([
    { $match: { userId: { $in: userIds }, result: { $ne: 'pending_review' } } },
    { $lookup: { from: 'assignments', localField: 'assignmentId', foreignField: '_id', as: 'assignment' } },
    { $unwind: '$assignment' },
    { $group: {
      _id: '$assignment.moduleId',
      attempts: { $sum: 1 },
      avgScore: { $avg: '$score' },
      firstTries: { $sum: { $cond: [{ $eq: ['$number', 1] }, 1, 0] } },
      firstPasses: { $sum: { $cond: [{ $and: [{ $eq: ['$number', 1] }, { $eq: ['$result', 'passed'] }] }, 1, 0] } },
    } },
    { $lookup: { from: 'modules', localField: '_id', foreignField: '_id', as: 'module' } },
    { $unwind: '$module' },
    { $project: {
      name: '$module.title', attempts: 1, avgScore: { $round: ['$avgScore', 0] },
      firstPassRate: { $cond: [{ $gt: ['$firstTries', 0] }, { $round: [{ $multiply: [{ $divide: ['$firstPasses', '$firstTries'] }, 100] }, 0] }, null] },
    } },
    { $sort: { firstPassRate: 1, name: 1 } },
  ]);
}

/** Percentage of people who meet each competency, per department. */
function heatmap(cells) {
  const columns = [...new Set(cells.map((c) => c.competency))].sort();
  const rows = [...Map.groupBy(cells, (c) => c.department)].map(([department, list]) => ({
    department,
    values: columns.map((name) => {
      const own = list.filter((c) => c.competency === name);
      return own.length ? { percent: percent(own.filter((c) => c.met).length, own.length), people: own.length } : null;
    }),
  }));
  return { columns, rows };
}

function riskList(rows) {
  const history = Map.groupBy(rows.filter((r) => r.completedOn), (r) => r.userId);
  return rows.filter((r) => isOpenState(r.state) && r.state !== 'awaiting_review').map((r) => {
    const past = history.get(r.userId) || [];
    const risk = overdueRisk({
      daysLeft: Math.ceil((r.dueOn - Date.now()) / DAY),
      started: r.started,
      lateShare: past.length ? past.filter((p) => !p.onTime).length / past.length : 0,
      failedBefore: r.state === 'failed',
    });
    return { id: r.assignmentId, userId: r.userId, employee: r.employee, module: r.module, dueOn: r.dueOn, ...risk };
  }).filter((r) => r.score >= 30).sort((a, b) => b.score - a.score || a.dueOn - b.dueOn);
}

/** Certificates that will lapse in each of the next 12 months (planning view). */
async function expiryForecast(userIds) {
  const certificates = await Certificate.find({ userId: { $in: userIds }, expiresAt: { $gte: new Date(), $lt: addMonths(new Date(), 12) } });
  return Array.from({ length: 12 }, (_, i) => {
    const month = monthKey(addMonths(new Date(), i));
    return { name: month, count: certificates.filter((c) => monthKey(c.expiresAt) === month).length };
  });
}

export async function biReport({ departmentId, months }) {
  const { users, departments, rows } = await trainingFacts(departmentId);
  const cells = await competencyFacts(users, departments);
  const ids = users.map((u) => u._id);
  const since = addMonths(new Date(), -months);
  return {
    departments: departments.map((d) => ({ _id: d._id, name: d.name })),
    kpis: kpis(rows, cells, since),
    trend: monthlyTrend(rows, months),
    funnel: funnel(rows.filter((r) => r.assignedOn >= since)),
    modules: await modulePerformance(ids),
    heatmap: heatmap(cells),
    risk: riskList(rows).slice(0, 25),
    expiry: await expiryForecast(ids),
  };
}
