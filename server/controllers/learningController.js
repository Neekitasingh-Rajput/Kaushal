// The employee's learning portal and the reviewer's queue.
import { Assignment, Attempt, Module, ModuleVersion } from '../models/index.js';
import { lockReasons, assertUnlocked, isOpen } from '../services/assignmentService.js';
import { completeLesson, reviewAttempt, submitAttempt } from '../services/learningService.js';
import { audit } from '../services/notify.js';
import { found, ok } from '../utils/http.js';

/** Loads an assignment that belongs to the signed-in user. */
const mine = async (req) => found(await Assignment.findOne({ _id: req.params.id, userId: req.user._id }), 'Assignment');

export async function myLearning(req, res) {
  const rows = await Assignment.find({ userId: req.user._id, state: { $ne: 'cancelled' } }).sort('dueDate').populate('moduleId', 'code title category');
  const data = await Promise.all(rows.map(async (row) => {
    const version = await ModuleVersion.findById(row.versionId);
    return {
      ...row.toObject(),
      locks: isOpen(row) ? await lockReasons(row) : [],
      progress: row.state === 'completed' ? 100 : Math.round((row.completedLessonIds.length / Math.max(1, version.lessons.length)) * 100),
      durationMinutes: version.durationMinutes,
      version: `${version.major}.${version.minor}`,
    };
  }));
  ok(res, data);
}

export async function openAssignment(req, res) {
  const assignment = await mine(req);
  await assertUnlocked(assignment);
  const version = await ModuleVersion.findById(assignment.versionId);
  const module = await Module.findById(assignment.moduleId);
  const attempts = await Attempt.find({ assignmentId: assignment._id }).sort('number').select('number score result feedback createdAt');
  const safe = version.toObject();
  safe.questions = safe.questions.map(({ correct: _answer, ...question }) => question); // answers stay on the server
  ok(res, { assignment, module, version: safe, attempts, attemptsAllowed: version.maxAttempts + assignment.extraAttempts });
}

export async function markLesson(req, res) {
  await completeLesson(await mine(req), req.params.lessonId, req.user);
  ok(res, null);
}

export async function attempt(req, res) {
  const result = await submitAttempt(await mine(req), req.body.answers, req.user);
  ok(res, { number: result.number, score: result.score, result: result.result }, 201);
}

export async function reviewQueue(req, res) {
  const pending = await Attempt.find({ result: 'pending_review' }).populate('userId', 'name employeeId')
    .populate({ path: 'assignmentId', populate: { path: 'moduleId', select: 'title ownerId' } });
  const locked = [];
  if (req.user.role !== 'evaluator') {
    const failed = await Assignment.find({ state: 'failed' }).populate('userId', 'name').populate('moduleId', 'title');
    for (const a of failed) {
      const version = await ModuleVersion.findById(a.versionId);
      const used = await Attempt.countDocuments({ assignmentId: a._id });
      if (used >= version.maxAttempts + a.extraAttempts) locked.push({ _id: a._id, name: a.userId.name, module: a.moduleId.title, used });
    }
  }
  ok(res, { pending, locked });
}

export async function review(req, res) {
  const record = found(await Attempt.findById(req.params.id), 'Attempt');
  await reviewAttempt(record, req.body.marks, req.body.feedback, req.user);
  ok(res, null);
}

export async function grantAttempt(req, res) {
  const assignment = found(await Assignment.findById(req.params.id), 'Assignment');
  assignment.extraAttempts += 1;
  await assignment.save();
  await audit(req.user, 'assessment.attempt_granted', 'Assignment', assignment._id, 'One more attempt granted');
  ok(res, null);
}
