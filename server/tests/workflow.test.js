// End-to-end API tests for the 18 scenarios in the project brief.
// Uses a separate database (kaushal_test), which is wiped on every run.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';

process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = process.env.MONGODB_URI_TEST || 'mongodb://127.0.0.1:27017/kaushal_test';
process.env.JWT_SECRET ||= 'test-only-secret';

const { default: mongoose } = await import('mongoose');
const { app } = await import('../app.js');
const { seed, DEMO_PASSWORD } = await import('../seed/seed.js');

let server;
let base;

/** A signed-in API client that remembers its cookie. */
async function signIn(email) {
  let cookie = '';
  const call = async (method, path, body) => {
    const res = await fetch(base + path, {
      method,
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: body && JSON.stringify(body),
    });
    cookie = res.headers.get('set-cookie')?.split(';')[0] || cookie;
    const json = await res.json();
    return { status: res.status, data: json.data, error: json.error };
  };
  const login = await call('POST', '/auth/login', { email, password: DEMO_PASSWORD });
  assert.equal(login.status, 200, `login ${email}`);
  call.user = login.data;
  return call;
}

/** Expects success and returns the data. */
async function ok(promise) {
  const res = await promise;
  assert.ok(res.status < 300, `${res.status} ${res.error?.message}`);
  return res.data;
}

let admin, evaluator, learner, learnerId, moduleA, moduleB, competencyId, jobRoleId, assignmentA, assignmentB;

before(async () => {
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  await seed();
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}/api/v1`;
});

after(async () => {
  server.close();
  await mongoose.disconnect();
});

test('1. administrator signs in; a wrong password is refused', async () => {
  admin = await signIn('admin@kaushal.local');
  assert.equal(admin.user.role, 'admin');
  const bad = await fetch(`${base}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'admin@kaushal.local', password: 'nope' }) });
  assert.equal(bad.status, 401);
});

test('2. administrator creates and publishes modules', async () => {
  const org = await ok(admin('GET', '/org'));
  const competency = await ok(admin('POST', '/competencies', { code: 'SOLD', name: 'Soldering', validityMonths: 12 }));
  competencyId = competency._id;
  const department = org.departments[0];
  const jobRole = await ok(admin('POST', '/job-roles', { code: 'SLD', title: 'Solderer', departmentId: department._id }));
  jobRoleId = jobRole._id;

  const body = (code, extra) => ({
    code, title: `Module ${code}`,
    version: {
      lessons: [{ title: 'Lesson', type: 'text', body: 'Content' }],
      questions: [{ type: 'single', text: 'Pick yes', options: ['yes', 'no'], correct: [0] }],
      competencyId, grantsLevel: 3, maxAttempts: 2, requiresVerification: true, ...extra,
    },
  });
  moduleA = (await ok(admin('POST', '/modules', body('TA', { competencyId: null, requiresVerification: false }))))._id;
  moduleB = (await ok(admin('POST', '/modules', body('TB', { prerequisiteIds: [moduleA] }))))._id;

  const early = await admin('POST', '/assignments', { userIds: [admin.user._id], moduleId: moduleA });
  assert.ok(early.status >= 400, 'drafts cannot be assigned');
  for (const id of [moduleA, moduleB]) {
    await ok(admin('POST', `/modules/${id}/submit`));
    await ok(admin('POST', `/modules/${id}/publish`));
  }
});

test('3. administrator onboards an employee and assigns a module', async () => {
  const org = await ok(admin('GET', '/org'));
  const user = await ok(admin('POST', '/users', {
    employeeId: 'T001', name: 'Test Learner', email: 'learner@kaushal.local', password: DEMO_PASSWORD,
    role: 'employee', jobRoleId, departmentId: org.departments[0]._id,
  }));
  learnerId = user._id;
  const result = await ok(admin('POST', '/assignments', { userIds: [learnerId], moduleId: moduleB }));
  assert.equal(result.created, 2, 'the prerequisite is assigned as well');
});

test('4. employee sees the assignments, with the reason for a lock', async () => {
  learner = await signIn('learner@kaushal.local');
  const rows = await ok(learner('GET', '/me/learning'));
  assignmentA = rows.find((r) => r.moduleId._id === moduleA)._id;
  const b = rows.find((r) => r.moduleId._id === moduleB);
  assignmentB = b._id;
  assert.match(b.locks[0], /Complete "Module TA" first/);
});

test('5. a prerequisite cannot be bypassed through the API', async () => {
  assert.equal((await learner('GET', `/me/assignments/${assignmentB}`)).status, 423);
  assert.equal((await learner('POST', `/me/assignments/${assignmentB}/attempts`, { answers: [] })).status, 423);
});

async function takeModule(assignmentId, correct) {
  const detail = await ok(learner('GET', `/me/assignments/${assignmentId}`));
  assert.equal(detail.version.questions[0].correct, undefined, 'answers are never sent to learners');
  for (const lesson of detail.version.lessons) await ok(learner('POST', `/me/assignments/${assignmentId}/lessons/${lesson._id}`));
  return ok(learner('POST', `/me/assignments/${assignmentId}/attempts`, { answers: [{ questionId: detail.version.questions[0]._id, selected: [correct ? 0 : 1] }] }));
}

test('6-8. complete, attempt, fail, remediate', async () => {
  await takeModule(assignmentA, true);
  const failed = await takeModule(assignmentB, false);
  assert.equal(failed.result, 'failed');
  const detail = await ok(learner('GET', `/me/assignments/${assignmentB}`));
  assert.equal(detail.assignment.state, 'failed');
  assert.equal(detail.assignment.completedLessonIds.length, 0, 'lessons must be read again');
  const direct = await learner('POST', `/me/assignments/${assignmentB}/attempts`, { answers: [] });
  assert.equal(direct.status, 409);
});

test('9. a passed retake completes the module but grants no level', async () => {
  const passed = await takeModule(assignmentB, true);
  assert.equal(passed.result, 'passed');
  const profile = await ok(learner('GET', `/users/${learnerId}/profile`));
  assert.equal(profile.attempts.length, 3, 'history keeps every attempt');
  assert.equal(profile.certificates.length, 2);
  assert.ok(!profile.matrix.find((m) => m.competencyId === competencyId && m.level > 0));
});

test('10-11. evaluator verifies and the matrix updates', async () => {
  evaluator = await signIn('evaluator@kaushal.local');
  const requests = await ok(evaluator('GET', '/verifications'));
  const request = requests.find((r) => r.userId._id === learnerId && r.status === 'pending');
  await ok(evaluator('POST', `/verifications/${request._id}/decision`, { approve: true, level: 3, evidence: 'Observed five joints' }));
  const profile = await ok(learner('GET', `/users/${learnerId}/profile`));
  const row = profile.matrix.find((m) => m.competencyId === competencyId);
  assert.equal(row.level, 3);
  assert.equal(row.assessor, 'Vikram Shetty');
  assert.equal(profile.history.length, 1);
});

test('12-14. evaluation cycle finds gaps and recommends training', async () => {
  await ok(admin('POST', '/impact/requirement/apply', { jobRoleId, competencyId, level: 3 }));
  const cycle = await ok(admin('POST', '/cycles', { name: 'Test cycle', startDate: '2027-01-01', endDate: '2027-03-31' }));
  await ok(admin('POST', `/cycles/${cycle._id}/participants`, { userIds: [learnerId], evaluatorId: evaluator.user._id }));
  const list = await ok(evaluator('GET', '/evaluations'));
  const evaluation = list.find((e) => e.cycleId._id === cycle._id);
  await ok(evaluator('POST', `/evaluations/${evaluation._id}/submit`, { items: [{ competencyId, rating: 2, evidence: 'Needed help' }] }));
  const submitted = await ok(evaluator('GET', `/evaluations/${evaluation._id}`));
  assert.equal(submitted.recommendedModuleIds[0].code, 'TB');
  await ok(admin('POST', `/evaluations/${evaluation._id}/approve`));
  const profile = await ok(learner('GET', `/users/${learnerId}/profile`));
  assert.equal(profile.matrix.find((m) => m.competencyId === competencyId).level, 2);
  assert.ok(profile.assignments.some((a) => a.source === 'evaluation'));
  assert.equal((await evaluator('PUT', `/evaluations/${evaluation._id}`, { items: [] })).status, 409, 'approved results are frozen');
});

test('15-16. requirement and module changes identify the affected people', async () => {
  const preview = await ok(admin('POST', '/impact/requirement/preview', { jobRoleId, competencyId, level: 4 }));
  assert.equal(preview.counts.affected, 1);
  assert.equal(preview.people[0].gap, 2);

  const { versions } = await ok(admin('GET', `/modules/${moduleB}`));
  const current = versions[0];
  await ok(admin('PUT', `/modules/${moduleB}`, { code: 'TB', title: 'Module TB', version: { ...current, authorId: undefined, reviewerId: undefined, changeType: 'major', changeNote: 'SOP revised', competencyId } }));
  const impact = await ok(admin('POST', '/impact/module/preview', { moduleId: moduleB }));
  assert.equal(impact.counts.affected, 1);
  await ok(admin('POST', `/modules/${moduleB}/submit`));
  await ok(admin('POST', `/modules/${moduleB}/publish`));
  const rows = await ok(learner('GET', '/me/learning'));
  assert.ok(rows.some((r) => r.moduleId._id === moduleB && r.version === '2.0' && r.state !== 'completed'));
});

test('17. dashboard figures come from the database', async () => {
  const before = await ok(admin('GET', '/dashboard'));
  assert.equal(before.stats.employees, 16);
  await ok(admin('PATCH', `/users/${learnerId}`, { status: 'inactive' }));
  const afterChange = await ok(admin('GET', '/dashboard'));
  assert.equal(afterChange.stats.employees, 15);
});

test('18. restricted functions are blocked', async () => {
  const employee = await signIn('aarav@kaushal.local');
  for (const [method, path] of [['GET', '/users'], ['GET', '/audit'], ['GET', '/modules'], ['POST', '/verifications/000000000000000000000000/decision']]) {
    assert.equal((await employee(method, path, method === 'POST' ? {} : undefined)).status, 403, path);
  }
  assert.equal((await employee('GET', `/users/${admin.user._id}/profile`)).status, 403);
  assert.equal((await employee('GET', `/me/assignments/${assignmentA}`)).status, 404, 'other people\'s assignments are invisible');
  assert.equal((await learner('GET', '/auth/me')).status, 401, 'deactivated users are signed out at once');
});

test('running the daily checks twice creates nothing new', async () => {
  await ok(admin('POST', '/jobs/run'));
  const second = await ok(admin('POST', '/jobs/run'));
  assert.equal(second.refreshersAssigned, 0);
});

const json = { 'Content-Type': 'application/json' };

async function cookieFor(email) {
  const res = await fetch(`${base}/auth/login`, { method: 'POST', headers: json, body: JSON.stringify({ email, password: DEMO_PASSWORD }) });
  return res.headers.get('set-cookie').split(';')[0];
}

test('BI report: KPIs, funnel and risk are consistent with each other', async () => {
  const report = await ok(admin('GET', '/analytics/bi?months=12'));
  assert.equal(report.kpis.length, 6);
  assert.equal(report.trend.length, 12);
  const counts = report.funnel.map((s) => s.count);
  assert.deepEqual(counts, [...counts].sort((a, b) => b - a), 'each funnel stage is no larger than the one before');
  assert.ok(report.modules.length > 0 && report.risk.every((r) => r.score >= 30 && r.reasons.length));
  assert.equal((await admin('GET', '/analytics/bi?departmentId=oops')).status, 400);
});

test('web analytics records visitors, strips ids and reports them', async () => {
  const before = await ok(admin('GET', '/analytics/web?days=7'));
  const event = { sessionId: 'test-session-1', path: '/app/employees/6b2bcb1e88d4b89ed33f818d', width: 390 };
  const send = (body) => fetch(`${base}/events`, { method: 'POST', headers: json, body: JSON.stringify(body) });
  assert.equal((await send(event)).status, 204);
  assert.equal((await send({ ...event, width: 'wide' })).status, 400);
  const afterSend = await ok(admin('GET', '/analytics/web?days=7'));
  assert.equal(afterSend.totals.views, before.totals.views + 1);
  assert.equal(afterSend.totals.sessions, before.totals.sessions + 1);
  assert.ok(afterSend.pages.every((p) => !/[a-f\d]{24}/.test(p.name)));
});

test('CSV exports work for administrators only', async () => {
  const cookie = await cookieFor('admin@kaushal.local');
  for (const dataset of ['training', 'competency', 'web']) {
    const res = await fetch(`${base}/analytics/export/${dataset}`, { headers: { Cookie: cookie } });
    assert.equal(res.status, 200, dataset);
    assert.match(res.headers.get('content-type'), /text\/csv/);
    assert.ok((await res.text()).split('\r\n').length > 10, `${dataset} has rows`);
  }
  const employee = await signIn('aarav@kaushal.local');
  assert.equal((await employee('GET', '/analytics/bi')).status, 403);
});
