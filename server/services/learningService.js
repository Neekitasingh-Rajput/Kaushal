// Lesson progress, assessment attempts and completion.
import { Assignment, Attempt, Certificate, Module, ModuleVersion } from '../models/index.js';
import { addMonths, gradeAttempt } from './rules.js';
import { assertUnlocked } from './assignmentService.js';
import { requestVerification } from './competencyService.js';
import { notify, notifyRole, audit } from './notify.js';
import { ApiError } from '../utils/http.js';

/** Marks the module done, issues a certificate and asks for verification if needed. */
async function complete(assignment, version, actor) {
  assignment.state = 'completed';
  assignment.completedAt = new Date();
  await assignment.save();
  const module = await Module.findById(assignment.moduleId);
  const certificateNo = `KSL-${module.code}-${String(assignment._id).slice(-8).toUpperCase()}`;
  await Certificate.updateOne(
    { certificateNo },
    { $setOnInsert: { userId: assignment.userId, moduleId: module._id, certificateNo, issuedAt: new Date(), expiresAt: version.validityMonths ? addMonths(new Date(), version.validityMonths) : null } },
    { upsert: true },
  );
  if (version.competencyId && version.requiresVerification) {
    await requestVerification({ userId: assignment.userId, competencyId: version.competencyId, targetLevel: version.grantsLevel, reason: `Completed ${module.code}` });
  }
  await audit(actor, 'training.completed', 'Assignment', assignment._id, `${module.code} completed`);
}

export async function completeLesson(assignment, lessonId, actor) {
  await assertUnlocked(assignment);
  if (!['assigned', 'in_progress', 'failed'].includes(assignment.state)) return;
  const version = await ModuleVersion.findById(assignment.versionId);
  if (!version.lessons.some((l) => String(l._id) === lessonId)) throw new ApiError(404, 'Lesson not found');
  if (!assignment.completedLessonIds.includes(lessonId)) assignment.completedLessonIds.push(lessonId);
  // After a failed attempt, re-reading a lesson clears the remediation flag.
  assignment.state = 'in_progress';
  const allRead = version.lessons.every((l) => assignment.completedLessonIds.includes(String(l._id)));
  if (allRead && !version.questions.length) await complete(assignment, version, actor);
  else await assignment.save();
}

async function applyResult(assignment, version, attempt, actor) {
  const module = await Module.findById(assignment.moduleId);
  if (attempt.result === 'passed') {
    await complete(assignment, version, actor);
    await notify(assignment.userId, `Assessment passed: ${module.title} (${attempt.score}%)`, '/learning', `attempt:${attempt._id}`);
  } else {
    // Remediation: lessons must be read again before the next attempt.
    assignment.state = 'failed';
    assignment.completedLessonIds = [];
    await assignment.save();
    await notify(assignment.userId, `Assessment not passed: ${module.title} (${attempt.score}%). Review the lessons and retake.`, `/learning/${assignment._id}`, `attempt:${attempt._id}`);
  }
}

export async function submitAttempt(assignment, answers, user) {
  await assertUnlocked(assignment);
  const version = await ModuleVersion.findById(assignment.versionId);
  if (!version.questions.length) throw new ApiError(400, 'This module has no assessment');
  if (assignment.state === 'completed') throw new ApiError(409, 'You have already passed this module');
  if (assignment.state === 'awaiting_review') throw new ApiError(409, 'Your last attempt is waiting for review');
  if (assignment.state === 'cancelled') throw new ApiError(409, 'This assignment was cancelled');
  const allRead = version.lessons.every((l) => assignment.completedLessonIds.includes(String(l._id)));
  if (!allRead) throw new ApiError(409, 'Read every lesson before taking the assessment');

  const used = await Attempt.countDocuments({ assignmentId: assignment._id });
  if (used >= version.maxAttempts + assignment.extraAttempts) {
    throw new ApiError(409, 'No attempts left. Ask a trainer to grant another.');
  }
  const graded = gradeAttempt(version.questions, answers, version.passScore);
  const attempt = await Attempt.create({
    assignmentId: assignment._id, userId: user._id, number: used + 1,
    questions: version.questions.map((q) => q.toObject()), ...graded,
  });
  await audit(user, 'assessment.attempted', 'Attempt', attempt._id, `Attempt ${attempt.number}: ${attempt.result}`);

  if (graded.result === 'pending_review') {
    assignment.state = 'awaiting_review';
    await assignment.save();
    await notifyRole('trainer', `${user.name} submitted answers for review`, '/reviews', `review:${attempt._id}`);
  } else {
    await applyResult(assignment, version, attempt, user);
  }
  return attempt;
}

/** A reviewer awards points to the descriptive answers. */
export async function reviewAttempt(attempt, marks, feedback, reviewer) {
  if (attempt.result !== 'pending_review') throw new ApiError(409, 'This attempt was already reviewed');
  const assignment = await Assignment.findById(attempt.assignmentId);
  const version = await ModuleVersion.findById(assignment.versionId);
  let earned = 0;
  let total = 0;
  for (const question of attempt.questions) {
    const answer = attempt.answers.find((a) => a.questionId === String(question._id));
    if (question.type === 'descriptive') {
      const mark = marks[String(question._id)];
      if (mark === undefined || mark < 0 || mark > question.points) throw new ApiError(400, `Give each written answer 0 to ${question.points} points`);
      answer.awarded = mark;
    }
    earned += answer.awarded || 0;
    total += question.points;
  }
  attempt.score = Math.round((earned / total) * 100);
  attempt.result = attempt.score >= version.passScore ? 'passed' : 'failed';
  attempt.feedback = feedback;
  attempt.reviewerId = reviewer._id;
  await attempt.save();
  await applyResult(assignment, version, attempt, reviewer);
}
