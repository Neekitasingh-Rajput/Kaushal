// Pure business rules: no database, no HTTP. Every rule here has a unit test.

export const DAY = 24 * 60 * 60 * 1000;
export const DUE_SOON_DAYS = 30;

export const addDays = (date, days) => new Date(new Date(date).getTime() + days * DAY);

export function addMonths(date, months) {
  const d = new Date(date);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, lastDay)); // 31 Jan + 1 month = end of February
  return d;
}

export const isExpired = (record, now = new Date()) => Boolean(record?.validUntil && record.validUntil < now);

/** An expired record counts as level 0. */
export const effectiveLevel = (record, now = new Date()) => (!record || isExpired(record, now) ? 0 : record.level);

/** Status shown in the competency matrix. The first matching rule wins. */
export function competencyStatus({ required, record, pending, assignmentState }, now = new Date()) {
  if (isExpired(record, now)) return 'Expired';
  if (pending) return 'Awaiting Verification';
  if (effectiveLevel(record, now) < required) {
    if (['in_progress', 'awaiting_review', 'failed'].includes(assignmentState)) return 'In Progress';
    if (assignmentState === 'assigned') return 'Training Required';
    return record ? 'Competency Gap' : 'Not Assessed';
  }
  if (record.validUntil && record.validUntil < addDays(now, DUE_SOON_DAYS)) return 'Revalidation Due';
  return 'Competent';
}

export const isQualifiedStatus = (status) => status === 'Competent' || status === 'Revalidation Due';

/** Grades objective questions. Descriptive answers wait for a reviewer. */
export function gradeAttempt(questions, answers, passScore) {
  let earned = 0;
  let total = 0;
  let needsReview = false;
  const graded = questions.map((question) => {
    const id = String(question._id);
    const answer = answers.find((a) => a.questionId === id) || {};
    const selected = [...new Set(answer.selected || [])];
    total += question.points;
    if (question.type === 'descriptive') {
      needsReview = true;
      return { questionId: id, text: answer.text || '', selected: [] };
    }
    // All correct options must be chosen and nothing else.
    const right = selected.length === question.correct.length && selected.every((i) => question.correct.includes(i));
    const awarded = right ? question.points : 0;
    earned += awarded;
    return { questionId: id, selected, awarded };
  });
  if (needsReview) return { answers: graded, score: null, result: 'pending_review' };
  const score = total ? Math.round((earned / total) * 100) : 0;
  return { answers: graded, score, result: score >= passScore ? 'passed' : 'failed' };
}

/** How one employee is affected by a role requirement of `level`. */
export function classifyRequirement(record, level, now = new Date()) {
  if (record && record.level >= level) return isExpired(record, now) ? 'revalidation' : 'compliant';
  return record ? 'gap' : 'not_assessed';
}

/** True if giving `moduleId` these prerequisites would create a loop. */
export function createsCycle(moduleId, prerequisiteIds, graph) {
  const seen = new Set();
  const stack = prerequisiteIds.map(String);
  while (stack.length) {
    const next = stack.pop();
    if (next === String(moduleId)) return true;
    if (!seen.has(next)) {
      seen.add(next);
      stack.push(...(graph.get(next) || []));
    }
  }
  return false;
}

/**
 * Rule-based (not machine-learned) risk that an open assignment will be finished late, 0 to 100.
 * Every point has a stated reason, so a manager can check the result.
 */
export function overdueRisk({ daysLeft, started, lateShare, failedBefore }) {
  const factors = [
    [daysLeft < 0, 50, 'already overdue'],
    [daysLeft >= 0 && daysLeft <= 7, 30, 'due within 7 days'],
    [!started, 20, 'not started'],
    [failedBefore, 15, 'failed an attempt'],
    [lateShare >= 0.25, Math.round(lateShare * 30), 'often late before'],
  ].filter(([applies]) => applies);
  return {
    score: Math.min(100, factors.reduce((sum, [, points]) => sum + points, 0)),
    reasons: factors.map(([, , reason]) => reason),
  };
}

export const median = (values) => {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};

/** One CSV cell. A leading quote stops spreadsheet programs running a value as a formula. */
export function csvCell(value) {
  let text = value == null ? '' : value instanceof Date ? value.toISOString().slice(0, 10) : String(value);
  if (/^[=+\-@\t\r]/.test(text) && typeof value !== 'number') text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}
