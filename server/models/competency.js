// Competencies, verified records, history, evaluations and certificates.
import { Schema, model, ref, options } from './base.js';

const competencySchema = new Schema({
  code: { type: String, required: true, unique: true, uppercase: true },
  name: { type: String, required: true },
  category: String,
  description: String,
  evidenceRequired: String,
  validityMonths: { type: Number, default: 0 },
}, options);

// Current verified level: one per employee per competency.
const recordSchema = new Schema({
  userId: ref('User', true),
  competencyId: ref('Competency', true),
  level: { type: Number, min: 0, max: 4, default: 0 },
  assessorId: ref('User'),
  assessedAt: Date,
  validUntil: Date,
  evidence: String,
}, options);
recordSchema.index({ userId: 1, competencyId: 1 }, { unique: true });

// Append-only history of every level change.
const eventSchema = new Schema({
  userId: ref('User', true),
  competencyId: ref('Competency', true),
  fromLevel: Number,
  toLevel: Number,
  source: String, // verification or evaluation
  actorId: ref('User'),
  evidence: String,
}, options);

// A request for an evaluator to confirm a practical skill.
const verificationSchema = new Schema({
  userId: ref('User', true),
  competencyId: ref('Competency', true),
  targetLevel: { type: Number, default: 2 },
  reason: String,
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
  evaluatorId: ref('User'),
  awardedLevel: Number,
  evidence: String,
  comment: String,
  decidedAt: Date,
}, options);

const cycleSchema = new Schema({
  name: { type: String, required: true },
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
}, options);

const evaluationSchema = new Schema({
  cycleId: ref('EvaluationCycle', true),
  userId: ref('User', true),
  evaluatorId: ref('User', true),
  status: { type: String, enum: ['assigned', 'submitted', 'returned', 'approved'], default: 'assigned' },
  items: [new Schema({
    competencyId: ref('Competency'),
    requiredLevel: Number,
    previousLevel: Number,
    rating: Number,
    evidence: String,
    comment: String,
  }, { _id: false })],
  recommendedModuleIds: [ref('Module')],
  summary: String,
  returnNote: String,
  approvedBy: ref('User'),
  approvedAt: Date,
}, options);
evaluationSchema.index({ cycleId: 1, userId: 1 }, { unique: true });

const certificateSchema = new Schema({
  userId: ref('User', true),
  moduleId: ref('Module', true),
  certificateNo: { type: String, required: true, unique: true },
  issuedAt: { type: Date, default: Date.now },
  expiresAt: Date,
}, options);

export const Competency = model('Competency', competencySchema);
export const CompetencyRecord = model('CompetencyRecord', recordSchema);
export const CompetencyEvent = model('CompetencyEvent', eventSchema);
export const Verification = model('Verification', verificationSchema);
export const EvaluationCycle = model('EvaluationCycle', cycleSchema);
export const Evaluation = model('Evaluation', evaluationSchema);
export const Certificate = model('Certificate', certificateSchema);
