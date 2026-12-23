// Training content, learning paths, assignments and assessment attempts.
import { Schema, model, ref, options } from './base.js';

// A module is the stable identity; its content lives in versions.
const moduleSchema = new Schema({
  code: { type: String, required: true, unique: true, uppercase: true },
  title: { type: String, required: true },
  category: String,
  description: String,
  mandatory: { type: Boolean, default: true },
  ownerId: ref('User', true),
  publishedVersionId: ref('ModuleVersion'),
  draftVersionId: ref('ModuleVersion'),
  archived: { type: Boolean, default: false },
}, options);

const lessonSchema = new Schema({
  title: { type: String, required: true },
  type: { type: String, enum: ['text', 'link', 'file'], default: 'text' },
  body: String,
  url: String,
  fileName: String,   // original name shown to the user
  storedName: String, // random name on disk
});

const questionSchema = new Schema({
  type: { type: String, enum: ['single', 'multiple', 'truefalse', 'descriptive'], required: true },
  text: { type: String, required: true },
  options: [String],
  correct: [Number], // indexes into options; never sent to learners
  points: { type: Number, default: 1 },
});

// Published versions are never edited. A change creates the next draft version.
const moduleVersionSchema = new Schema({
  moduleId: ref('Module', true),
  major: { type: Number, default: 1 },
  minor: { type: Number, default: 0 },
  state: { type: String, enum: ['draft', 'review', 'published', 'superseded'], default: 'draft' },
  changeType: { type: String, enum: ['major', 'minor'], default: 'major' },
  changeNote: String,
  reviewNote: String,
  objectives: String,
  lessons: [lessonSchema],
  prerequisiteIds: [ref('Module')],
  competencyId: ref('Competency'),
  grantsLevel: { type: Number, min: 1, max: 4, default: 2 },
  durationMinutes: { type: Number, default: 30 },
  validityMonths: { type: Number, default: 0 }, // 0 = never expires
  requiresVerification: { type: Boolean, default: false },
  passScore: { type: Number, default: 70 },
  maxAttempts: { type: Number, default: 3 },
  questions: [questionSchema],
  authorId: ref('User'),
  reviewerId: ref('User'),
  publishedAt: Date,
}, options);
moduleVersionSchema.index({ moduleId: 1, major: 1, minor: 1 }, { unique: true });

const learningPathSchema = new Schema({
  name: { type: String, required: true },
  description: String,
  jobRoleIds: [ref('JobRole')],
  items: [new Schema({
    moduleId: ref('Module', true),
    mandatory: { type: Boolean, default: true },
    dueDays: { type: Number, default: 30 },
  }, { _id: false })],
}, options);

export const ASSIGNMENT_STATES = ['assigned', 'in_progress', 'awaiting_review', 'completed', 'failed', 'cancelled'];

const assignmentSchema = new Schema({
  userId: ref('User', true),
  moduleId: ref('Module', true),
  versionId: ref('ModuleVersion', true),
  source: String, // why it was assigned: path, manual, impact, evaluation, refresher
  mandatory: { type: Boolean, default: true },
  dueDate: Date,
  state: { type: String, enum: ASSIGNMENT_STATES, default: 'assigned' },
  completedLessonIds: [String],
  extraAttempts: { type: Number, default: 0 },
  completedAt: Date,
  cycleKey: { type: String, default: 'initial' }, // separates retraining rounds
}, options);
assignmentSchema.index({ userId: 1, moduleId: 1, cycleKey: 1 }, { unique: true });

// One document per attempt. Questions are copied so later edits cannot change old results.
const attemptSchema = new Schema({
  assignmentId: ref('Assignment', true),
  userId: ref('User', true),
  number: { type: Number, required: true },
  questions: [questionSchema],
  answers: [new Schema({ questionId: String, selected: [Number], text: String, awarded: Number }, { _id: false })],
  score: Number,
  result: { type: String, enum: ['passed', 'failed', 'pending_review'], required: true },
  feedback: String,
  reviewerId: ref('User'),
}, options);
attemptSchema.index({ assignmentId: 1, number: 1 }, { unique: true });

export const Module = model('Module', moduleSchema);
export const ModuleVersion = model('ModuleVersion', moduleVersionSchema);
export const LearningPath = model('LearningPath', learningPathSchema);
export const Assignment = model('Assignment', assignmentSchema);
export const Attempt = model('Attempt', attemptSchema);
