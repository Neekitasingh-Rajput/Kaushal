// Practical verification, quarterly evaluations and the Impact Engine.
import {
  Competency, CompetencyRecord, Evaluation, EvaluationCycle, JobRole, User, Verification,
} from '../models/index.js';
import { setLevel, modulesFor } from '../services/competencyService.js';
import { assignModule } from '../services/assignmentService.js';
import { analyseModule, analyseRequirement, applyRequirementChange } from '../services/impactService.js';
import { effectiveLevel } from '../services/rules.js';
import { audit, notify, notifyRole } from '../services/notify.js';
import { ApiError, found, ok, same } from '../utils/http.js';

export async function listVerifications(req, res) {
  ok(res, await Verification.find().sort('-createdAt').populate('userId', 'name employeeId').populate('competencyId', 'name code evidenceRequired').populate('evaluatorId', 'name'));
}

export async function decideVerification(req, res) {
  const request = found(await Verification.findById(req.params.id), 'Request');
  if (request.status !== 'pending') throw new ApiError(409, 'This request has already been decided');
  if (same(request.userId, req.user)) throw new ApiError(403, 'You cannot verify yourself');
  const { approve, level, evidence, comment } = req.body;
  request.set({ status: approve ? 'approved' : 'rejected', evaluatorId: req.user._id, awardedLevel: approve ? level : undefined, evidence, comment, decidedAt: new Date() });
  await request.save();
  if (approve) await setLevel({ userId: request.userId, competencyId: request.competencyId, level, actor: req.user, source: 'verification', evidence });
  const competency = await Competency.findById(request.competencyId);
  await notify(request.userId, approve ? `${competency.name} verified at level ${level}` : `${competency.name} was not verified: ${comment || evidence}`, '/my-competencies', `decision:${request._id}`);
  await audit(req.user, approve ? 'competency.verified' : 'competency.rejected', 'Verification', request._id, competency.name);
  ok(res, null);
}

export async function listCycles(req, res) {
  const cycles = await EvaluationCycle.find().sort('-startDate');
  const evaluations = await Evaluation.find().populate('userId', 'name').populate('evaluatorId', 'name');
  ok(res, cycles.map((c) => ({ ...c.toObject(), evaluations: evaluations.filter((e) => same(e.cycleId, c)) })));
}

export async function createCycle(req, res) {
  const cycle = await EvaluationCycle.create(req.body);
  await audit(req.user, 'cycle.created', 'EvaluationCycle', cycle._id, cycle.name);
  ok(res, cycle, 201);
}

export async function addParticipants(req, res) {
  const cycle = found(await EvaluationCycle.findById(req.params.id), 'Cycle');
  const evaluator = found(await User.findOne({ _id: req.body.evaluatorId, role: 'evaluator' }), 'Evaluator');
  let added = 0;
  for (const userId of req.body.userIds) {
    if (same(userId, evaluator)) throw new ApiError(400, 'Nobody can evaluate themselves');
    if (await Evaluation.findOne({ cycleId: cycle._id, userId })) continue;
    const user = found(await User.findOne({ _id: userId, role: 'employee' }), 'Employee');
    const jobRole = found(await JobRole.findById(user.jobRoleId), 'Job role');
    const records = await CompetencyRecord.find({ userId });
    const items = jobRole.requirements.map((r) => ({
      competencyId: r.competencyId,
      requiredLevel: r.level,
      previousLevel: effectiveLevel(records.find((x) => same(x.competencyId, r.competencyId))),
    }));
    await Evaluation.create({ cycleId: cycle._id, userId, evaluatorId: evaluator._id, items });
    added += 1;
  }
  if (added) await notify(evaluator._id, `${added} evaluation(s) assigned in ${cycle.name}`, '/evaluations', `cycle:${cycle._id}:${Date.now()}`);
  await audit(req.user, 'cycle.participants', 'EvaluationCycle', cycle._id, `${added} added`);
  ok(res, { added });
}

export async function listEvaluations(req, res) {
  const filter = req.user.role === 'evaluator' ? { evaluatorId: req.user._id } : {};
  ok(res, await Evaluation.find(filter).sort('-createdAt').populate('cycleId', 'name endDate').populate('userId', 'name employeeId').populate('evaluatorId', 'name'));
}

export async function getEvaluation(req, res) {
  const evaluation = found(await Evaluation.findById(req.params.id)
    .populate('cycleId', 'name endDate').populate('userId', 'name employeeId').populate('evaluatorId', 'name')
    .populate('items.competencyId', 'name code').populate('recommendedModuleIds', 'code title'), 'Evaluation');
  if (req.user.role === 'evaluator' && !same(evaluation.evaluatorId, req.user)) throw new ApiError(403, 'This evaluation is assigned to someone else');
  ok(res, evaluation);
}

/** Evaluator saves ratings. Gaps produce training recommendations. */
async function fill(req) {
  const evaluation = found(await Evaluation.findById(req.params.id), 'Evaluation');
  if (!same(evaluation.evaluatorId, req.user)) throw new ApiError(403, 'This evaluation is assigned to someone else');
  if (!['assigned', 'returned'].includes(evaluation.status)) throw new ApiError(409, 'This evaluation can no longer be edited');
  const recommended = new Set();
  for (const item of evaluation.items) {
    const input = req.body.items.find((i) => same(i.competencyId, item.competencyId));
    if (input) Object.assign(item, { rating: input.rating, evidence: input.evidence, comment: input.comment });
    if (item.rating != null && item.rating < item.requiredLevel) {
      const [best] = await modulesFor(item.competencyId);
      if (best) recommended.add(String(best.module._id));
    }
  }
  evaluation.recommendedModuleIds = [...recommended];
  evaluation.summary = req.body.summary;
  return evaluation;
}

export async function saveEvaluation(req, res) {
  await (await fill(req)).save();
  ok(res, null);
}

export async function submitEvaluation(req, res) {
  const evaluation = await fill(req);
  if (evaluation.items.some((i) => i.rating == null || !i.evidence)) throw new ApiError(400, 'Rate every competency and record evidence for each');
  evaluation.status = 'submitted';
  await evaluation.save();
  await notifyRole('admin', 'An evaluation is waiting for approval', '/cycles', `submit:${evaluation._id}:${Date.now()}`);
  await audit(req.user, 'evaluation.submitted', 'Evaluation', evaluation._id, 'Submitted for approval');
  ok(res, null);
}

/** Approval freezes the evaluation, updates records and assigns training. */
export async function approveEvaluation(req, res) {
  const evaluation = found(await Evaluation.findById(req.params.id), 'Evaluation');
  if (evaluation.status !== 'submitted') throw new ApiError(409, 'Only submitted evaluations can be approved');
  evaluation.status = 'approved';
  evaluation.approvedBy = req.user._id;
  evaluation.approvedAt = new Date();
  await evaluation.save();
  const evaluator = await User.findById(evaluation.evaluatorId);
  for (const item of evaluation.items) {
    await setLevel({ userId: evaluation.userId, competencyId: item.competencyId, level: item.rating, actor: evaluator, source: 'evaluation', evidence: item.evidence });
  }
  for (const moduleId of evaluation.recommendedModuleIds) {
    await assignModule({ userId: evaluation.userId, moduleId, source: 'evaluation', actor: req.user, cycleKey: `eval-${evaluation._id}` });
  }
  await notify(evaluation.userId, 'Your competency evaluation has been completed', '/my-competencies', `eval:${evaluation._id}`);
  await audit(req.user, 'evaluation.approved', 'Evaluation', evaluation._id, 'Approved');
  ok(res, null);
}

export async function returnEvaluation(req, res) {
  const evaluation = found(await Evaluation.findById(req.params.id), 'Evaluation');
  if (evaluation.status !== 'submitted') throw new ApiError(409, 'Only submitted evaluations can be returned');
  evaluation.status = 'returned';
  evaluation.returnNote = req.body.note;
  await evaluation.save();
  await notify(evaluation.evaluatorId, `An evaluation was returned: ${req.body.note}`, `/evaluations/${evaluation._id}`, `return:${evaluation._id}:${Date.now()}`);
  await audit(req.user, 'evaluation.returned', 'Evaluation', evaluation._id, req.body.note);
  ok(res, null);
}

export const previewModule = async (req, res) => ok(res, await analyseModule(req.body.moduleId));
export const previewRequirement = async (req, res) => ok(res, await analyseRequirement(req.body));
export const applyRequirement = async (req, res) => ok(res, await applyRequirementChange(req.body, req.user));
