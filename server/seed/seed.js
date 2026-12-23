// Rebuilds the database with fictional demo data:  npm run seed
// WARNING: this deletes everything in the database named in MONGODB_URI.
// Activity is created through the same services the app uses, so the data obeys every rule.
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import { env } from '../config/env.js';
import {
  Assignment, Attempt, Certificate, Competency, CompetencyRecord, Department, Evaluation, EvaluationCycle,
  JobRole, LearningPath, Module, ModuleVersion, User, Verification,
} from '../models/index.js';
import { assignPaths, lockReasons } from '../services/assignmentService.js';
import { completeLesson, submitAttempt } from '../services/learningService.js';
import { setLevel } from '../services/competencyService.js';
import { runDueChecks } from '../services/jobService.js';
import { addDays, addMonths } from '../services/rules.js';
import { addHistory, addWebTraffic } from './history.js';
import { COMPETENCIES, DEPARTMENTS, EMPLOYEES, JOB_ROLES, MODULES } from './content.js';

export const DEMO_PASSWORD = 'Demo@12345';

export async function seed() {
  await mongoose.connection.dropDatabase();
  await Promise.all(Object.values(mongoose.models).map((m) => m.init())); // build indexes

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const person = (employeeId, name, email, role, extra = {}) =>
    User.create({ employeeId, name, email, role, passwordHash, joiningDate: addDays(new Date(), -200), ...extra });

  const departments = {};
  for (const [code, name] of DEPARTMENTS) departments[code] = await Department.create({ code, name });

  const admin = await person('KSL001', 'Priya Raman', 'admin@kaushal.local', 'admin', { designation: 'Learning Administrator' });
  const trainer = await person('KSL002', 'Sameer Kapoor', 'trainer@kaushal.local', 'trainer', { designation: 'Technical Trainer' });
  await person('KSL003', 'Lata Krishnan', 'trainer2@kaushal.local', 'trainer', { designation: 'Quality Trainer' });
  const evaluators = [];
  for (const [i, name] of ['Vikram Shetty', 'Farah Siddiqui', 'Manoj Das'].entries()) {
    evaluators.push(await person(`KSL00${4 + i}`, name, `evaluator${i ? i + 1 : ''}@kaushal.local`, 'evaluator', { designation: 'Competency Evaluator' }));
  }

  const competencies = {};
  for (const [code, name, category, validityMonths, evidenceRequired] of COMPETENCIES) {
    competencies[code] = await Competency.create({ code, name, category, validityMonths, evidenceRequired, description: `${name} for shop-floor and quality roles` });
  }

  const modules = {};
  for (const m of MODULES) {
    const module = await Module.create({ code: m.code, title: m.title, category: m.category, description: `${m.title}: what to know and how to apply it.`, ownerId: trainer._id });
    const version = await ModuleVersion.create({
      moduleId: module._id, state: 'published', publishedAt: new Date(), authorId: trainer._id, reviewerId: admin._id,
      objectives: `Apply ${m.title.toLowerCase()} correctly at your workstation.`,
      lessons: m.lessons.map(([title, body]) => ({ title, body, type: 'text' })),
      prerequisiteIds: (m.prereq || []).map((code) => modules[code]._id),
      competencyId: m.competency ? competencies[m.competency]._id : null,
      grantsLevel: m.level || 2, validityMonths: m.validity || 0, requiresVerification: Boolean(m.verify),
      passScore: 70, maxAttempts: 3, durationMinutes: 30 + m.lessons.length * 15, questions: m.questions,
    });
    module.publishedVersionId = version._id;
    await module.save();
    modules[m.code] = module;
  }

  const roles = {};
  for (const [code, title, departmentCode, requirements, pathCodes] of JOB_ROLES) {
    roles[code] = await JobRole.create({
      code, title, departmentId: departments[departmentCode]._id,
      requirements: Object.entries(requirements).map(([c, level]) => ({ competencyId: competencies[c]._id, level })),
    });
    await LearningPath.create({
      name: `${title} onboarding`, description: `Mandatory path for every ${title}.`, jobRoleIds: [roles[code]._id],
      items: pathCodes.map((c, i) => ({ moduleId: modules[c]._id, mandatory: true, dueDays: 14 + i * 7 })),
    });
  }

  const employees = [];
  const roleList = Object.values(roles);
  for (const [i, name] of EMPLOYEES.entries()) {
    const role = roleList[i % 3];
    const user = await person(`EMP${String(101 + i)}`, name, `${name.split(' ')[0].toLowerCase()}@kaushal.local`, 'employee', {
      jobRoleId: role._id, departmentId: role.departmentId, designation: role.title,
      managerId: evaluators[i % 3]._id, joiningDate: addDays(new Date(), -400 - i * 12),
    });
    await assignPaths(user, admin);
    employees.push(user);
  }

  // Each employee finishes a different number of modules, so dashboards show a realistic spread.
  const done = [6, 3, 2, 5, 6, 1, 4, 2, 4, 0, 3, 5, 2, 6, 1];
  for (const [i, user] of employees.entries()) {
    let remaining = done[i];
    while (remaining > 0) {
      const open = await Assignment.find({ userId: user._id, state: 'assigned' }).sort('dueDate');
      let next;
      for (const candidate of open) if (!(await lockReasons(candidate)).length) { next = candidate; break; }
      if (!next) break;
      await finish(next, user);
      remaining -= 1;
    }
    // Evaluators verify most completed practical training; some stay pending.
    const requests = await Verification.find({ userId: user._id, status: 'pending' });
    for (const [n, request] of requests.entries()) {
      if (i % 4 === 1 && n === requests.length - 1) continue;
      const evaluator = evaluators[i % 3];
      const level = request.targetLevel;
      const evidence = 'Observed on the job; checklist completed';
      Object.assign(request, { status: 'approved', evaluatorId: evaluator._id, awardedLevel: level, evidence, decidedAt: new Date() });
      await request.save();
      await setLevel({ userId: user._id, competencyId: request.competencyId, level, actor: evaluator, source: 'verification', evidence });
    }
  }

  await addHistory();

  // A failed attempt (remediation), written answers waiting for review, and overdue work.
  const failing = await firstUnlocked(employees[9]);
  await finish(failing, employees[9], 'fail');
  const overdue = await Assignment.find({ userId: { $in: [employees[5]._id, employees[14]._id] }, state: 'assigned' });
  for (const a of overdue) { a.dueDate = addDays(new Date(), -5); await a.save(); }

  // An expired competency and certificate so revalidation is visible.
  const expired = await CompetencyRecord.findOne({ userId: employees[0]._id, competencyId: competencies.SAFE._id });
  expired.assessedAt = addDays(new Date(), -375);
  expired.validUntil = addDays(new Date(), -10);
  await expired.save();
  await Certificate.updateOne({ userId: employees[0]._id, moduleId: modules['SAF-101']._id }, { $set: { issuedAt: addDays(new Date(), -375), expiresAt: addDays(new Date(), -10) } });

  // Last quarter: approved evaluations. This quarter: still to be done.
  const now = new Date();
  const past = await EvaluationCycle.create({ name: 'Previous quarter review', startDate: addMonths(now, -5), endDate: addMonths(now, -3) });
  const current = await EvaluationCycle.create({ name: 'Current quarter review', startDate: addDays(now, -10), endDate: addDays(now, 45) });
  for (const [i, user] of employees.slice(0, 6).entries()) {
    const role = roleList.find((r) => String(r._id) === String(user.jobRoleId));
    const records = await CompetencyRecord.find({ userId: user._id });
    const items = role.requirements.map((r) => {
      const level = records.find((x) => String(x.competencyId) === String(r.competencyId))?.level || 0;
      return { competencyId: r.competencyId, requiredLevel: r.level, previousLevel: level };
    });
    const evaluatorId = evaluators[i % 3]._id;
    await Evaluation.create({
      cycleId: past._id, userId: user._id, evaluatorId, status: 'approved', approvedBy: admin._id, approvedAt: addMonths(now, -3),
      items: items.map((x) => ({ ...x, previousLevel: 0, rating: Math.max(1, x.previousLevel), evidence: 'Quarterly observation' })),
      summary: 'Progressing as expected.',
    });
    await Evaluation.create({ cycleId: current._id, userId: user._id, evaluatorId, items });
  }

  // A pending major change to ESD-101, ready for the Impact Engine demonstration.
  const esd = modules['ESD-101'];
  const live = (await ModuleVersion.findById(esd.publishedVersionId)).toObject();
  delete live._id;
  const draft = await ModuleVersion.create({
    ...live, major: 2, minor: 0, state: 'review', changeType: 'major', publishedAt: undefined, reviewerId: undefined,
    changeNote: 'New footwear test added to the ESD procedure',
    lessons: [...live.lessons, { title: 'Footwear testing', type: 'text', body: 'Test ESD footwear at the entry station and record the result each day.' }],
  });
  esd.draftVersionId = draft._id;
  await esd.save();

  await runDueChecks(admin);
  await addWebTraffic();
  return { users: await User.countDocuments(), modules: await Module.countDocuments(), assignments: await Assignment.countDocuments(), attempts: await Attempt.countDocuments() };
}

async function firstUnlocked(user) {
  for (const a of await Assignment.find({ userId: user._id, state: 'assigned' })) {
    if (!(await lockReasons(a)).length) return a;
  }
  throw new Error('No unlocked assignment');
}

/** Reads every lesson and takes the assessment, answering correctly unless outcome is "fail". */
async function finish(assignment, user, outcome = 'pass') {
  const version = await ModuleVersion.findById(assignment.versionId);
  for (const lesson of version.lessons) await completeLesson(assignment, String(lesson._id), user);
  if (!version.questions.length) return;
  const answers = version.questions.map((question) => ({
    questionId: String(question._id),
    selected: outcome === 'fail' ? [] : [...question.correct],
    text: question.type === 'descriptive' ? 'Strike it through once, write the right value, then initial and date it.' : undefined,
  }));
  await submitAttempt(assignment, answers, user);
}

// Run directly (npm run seed), not when imported by the tests.
if (process.argv[1]?.endsWith('seed.js')) {
  await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 5000 });
  console.log('Seeded:', await seed());
  console.log(`Sign in with admin@kaushal.local / ${DEMO_PASSWORD}`);
  await mongoose.disconnect();
}
