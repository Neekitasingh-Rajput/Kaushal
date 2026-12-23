// SYNTHETIC history, so that trend and web-analytics charts have something to show in the demo.
// A seeded random generator makes every run produce the same pattern.
import { Assignment, Attempt, Certificate, ModuleVersion, User, WebEvent } from '../models/index.js';
import { DAY, addDays, addMonths } from '../services/rules.js';

function generator(seed) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

/** Spreads completed training over the last nine months, with some late and some failed first tries. */
export async function addHistory() {
  const random = generator(2026);
  const completed = await Assignment.find({ state: 'completed' }).sort('_id');
  for (const [i, assignment] of completed.entries()) {
    const completedAt = new Date(Date.now() - (3 + Math.floor(random() ** 1.3 * 260)) * DAY);
    const assignedAt = new Date(completedAt - (3 + Math.floor(random() * 33)) * DAY);
    // The native driver is used because Mongoose protects createdAt from being changed.
    await Assignment.collection.updateOne({ _id: assignment._id }, { $set: { createdAt: assignedAt, completedAt, dueDate: addDays(assignedAt, 28) } });

    const passed = await Attempt.findOne({ assignmentId: assignment._id });
    if (passed) {
      await Attempt.collection.updateOne({ _id: passed._id }, { $set: { createdAt: completedAt, number: i % 6 === 0 ? 2 : 1 } });
      if (i % 6 === 0) {
        const { _id, ...copy } = passed.toObject();
        const answers = copy.answers.map((a) => ({ ...a, selected: [], awarded: 0 }));
        await Attempt.collection.insertOne({ ...copy, number: 1, answers, score: 40, result: 'failed', createdAt: new Date(completedAt - DAY) });
      }
    }
    const version = await ModuleVersion.findById(assignment.versionId);
    await Certificate.collection.updateOne(
      { userId: assignment.userId, moduleId: assignment.moduleId },
      { $set: { issuedAt: completedAt, expiresAt: version.validityMonths ? addMonths(completedAt, version.validityMonths) : null } },
    );
  }
}

const JOURNEYS = {
  admin: ['/app', '/app/analytics', '/app/employees', '/app/employees/:id', '/app/impact', '/app/assignments', '/app/intelligence'],
  trainer: ['/app', '/app/modules', '/app/modules/:id', '/app/reviews'],
  evaluator: ['/app', '/app/verifications', '/app/evaluations', '/app/evaluations/:id'],
  employee: ['/app', '/app/learning', '/app/learning/:id', '/app/my-competencies', '/app/notifications'],
};

/** Thirty days of page views. Weekends are quieter and employees mostly use phones or desktops. */
export async function addWebTraffic() {
  const random = generator(7);
  const users = await User.find().sort('employeeId');
  const any = (list) => list[Math.floor(random() * list.length)];
  const events = [];
  for (let daysAgo = 30; daysAgo >= 1; daysAgo -= 1) {
    const day = addDays(new Date(), -daysAgo);
    const weekend = [0, 6].includes(day.getDay());
    const sessions = (weekend ? 3 : 9) + Math.floor(random() * 6);
    for (let n = 0; n < sessions; n += 1) {
      const visitor = random() < 0.25;
      const user = visitor ? null : any(users);
      const device = any(['desktop', 'desktop', 'desktop', 'mobile', 'mobile', 'tablet']);
      const referrer = visitor && random() < 0.4 ? any(['intranet.example.com', 'mail.example.com']) : undefined;
      const pages = random() < 0.15 ? ['/'] : ['/', '/login'];
      if (user) for (let p = 0, size = 1 + Math.floor(random() * 6); p < size && pages.length > 1; p += 1) pages.push(p === 0 ? '/app' : any(JOURNEYS[user.role]));
      let time = day.getTime() - Math.floor(random() * 8 * 60) * 60000;
      for (const page of pages) {
        time += (15 + Math.floor(random() * 150)) * 1000;
        events.push({ sessionId: `demo-${daysAgo}-${n}`.padEnd(8, '0'), userId: user && page.startsWith('/app') ? user._id : null, role: user && page.startsWith('/app') ? user.role : 'visitor', page, device, referrer, createdAt: new Date(time) });
      }
    }
  }
  await WebEvent.collection.insertMany(events);
}
