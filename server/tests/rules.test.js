// Unit tests for the pure business rules. No database needed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { addDays, addMonths, classifyRequirement, competencyStatus, createsCycle, gradeAttempt } from '../services/rules.js';

const now = new Date('2026-06-15T00:00:00Z');
const record = (level, days) => ({ level, validUntil: days === undefined ? null : addDays(now, days) });

test('month arithmetic clamps to the end of a short month', () => {
  assert.equal(addMonths('2027-01-31T00:00:00Z', 1).toISOString().slice(0, 10), '2027-02-28');
});

test('competency status follows the documented precedence', () => {
  const status = (input) => competencyStatus({ required: 3, ...input }, now);
  assert.equal(status({ record: record(3, -1), pending: true }), 'Expired');
  assert.equal(status({ record: record(1), pending: true }), 'Awaiting Verification');
  assert.equal(status({ record: record(1), assignmentState: 'in_progress' }), 'In Progress');
  assert.equal(status({ assignmentState: 'assigned' }), 'Training Required');
  assert.equal(status({ record: record(2) }), 'Competency Gap');
  assert.equal(status({}), 'Not Assessed');
  assert.equal(status({ record: record(3, 10) }), 'Revalidation Due');
  assert.equal(status({ record: record(3, 200) }), 'Competent');
});

test('grading needs every correct option and nothing extra', () => {
  const questions = [{ _id: 'a', type: 'multiple', correct: [0, 1], points: 1 }];
  const grade = (selected) => gradeAttempt(questions, [{ questionId: 'a', selected }], 70).result;
  assert.equal(grade([1, 0]), 'passed');
  assert.equal(grade([0]), 'failed');
  assert.equal(grade([0, 1, 2]), 'failed');
});

test('written answers wait for a reviewer', () => {
  const out = gradeAttempt([{ _id: 'd', type: 'descriptive', correct: [], points: 1 }], [{ questionId: 'd', text: 'x' }], 70);
  assert.equal(out.result, 'pending_review');
});

test('requirement classification', () => {
  assert.equal(classifyRequirement(record(3, 5), 3, now), 'compliant');
  assert.equal(classifyRequirement(record(3, -5), 3, now), 'revalidation');
  assert.equal(classifyRequirement(record(2), 3, now), 'gap');
  assert.equal(classifyRequirement(undefined, 3, now), 'not_assessed');
});

test('prerequisite loops are detected', () => {
  const graph = new Map([['b', ['a']], ['c', ['b']]]);
  assert.equal(createsCycle('a', ['c'], graph), true);
  assert.equal(createsCycle('c', ['a'], graph), false);
});
