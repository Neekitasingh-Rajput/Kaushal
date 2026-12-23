// Module authoring, the Draft > Review > Published > Archived lifecycle and learning paths.
import path from 'node:path';
import { LearningPath, Module, ModuleVersion, Assignment, User } from '../models/index.js';
import { env } from '../config/env.js';
import { createsCycle } from '../services/rules.js';
import { applyModuleChange } from '../services/impactService.js';
import { assignModule, assignPaths, isOpen } from '../services/assignmentService.js';
import { audit, notifyRole, notify } from '../services/notify.js';
import { ApiError, found, ok, same } from '../utils/http.js';

/** Label used in lists. A published module with a pending draft stays "published". */
const statusOf = (module, draft) => {
  if (module.archived) return 'archived';
  if (!module.publishedVersionId) return draft?.state || 'draft';
  return 'published';
};

const assertOwner = (module, user) => {
  if (user.role === 'trainer' && !same(module.ownerId, user)) throw new ApiError(403, 'This module belongs to another trainer');
};

export async function listModules(req, res) {
  const filter = req.user.role === 'trainer' ? { ownerId: req.user._id } : {};
  const modules = await Module.find(filter).sort('code').populate('ownerId', 'name');
  const all = await Module.find().select('code title publishedVersionId archived');
  const versions = await ModuleVersion.find({ moduleId: { $in: modules.map((m) => m._id) } });
  const data = modules.map((m) => {
    const published = versions.find((v) => same(v, m.publishedVersionId));
    const draft = versions.find((v) => same(v, m.draftVersionId));
    const current = published || draft;
    return { ...m.toObject(), status: statusOf(m, draft), draftState: draft?.state, version: current && `${current.major}.${current.minor}`, durationMinutes: current?.durationMinutes };
  });
  // "choices" lets trainers pick another trainer's published module as a prerequisite.
  ok(res, { modules: data, choices: all.filter((m) => m.publishedVersionId && !m.archived) });
}

export async function getModule(req, res) {
  const module = found(await Module.findById(req.params.id), 'Module');
  assertOwner(module, req.user);
  const versions = await ModuleVersion.find({ moduleId: module._id }).sort({ major: -1, minor: -1 }).populate('authorId', 'name').populate('reviewerId', 'name');
  ok(res, { module, versions });
}

async function assertNoLoop(moduleId, prerequisiteIds) {
  const modules = await Module.find();
  const versions = await ModuleVersion.find({ _id: { $in: modules.flatMap((m) => [m.publishedVersionId, m.draftVersionId]).filter(Boolean) } });
  const graph = new Map();
  for (const v of versions) graph.set(String(v.moduleId), [...(graph.get(String(v.moduleId)) || []), ...v.prerequisiteIds.map(String)]);
  if (createsCycle(moduleId, prerequisiteIds, graph)) throw new ApiError(400, 'These prerequisites would create a loop');
}

export async function createModule(req, res) {
  const { version, ...fields } = req.body;
  const module = await Module.create({ ...fields, ownerId: req.user._id });
  const draft = await ModuleVersion.create({ ...version, moduleId: module._id, authorId: req.user._id });
  module.draftVersionId = draft._id;
  await module.save();
  await audit(req.user, 'module.created', 'Module', module._id, module.title);
  ok(res, { _id: module._id }, 201);
}

/** Editing never changes a published version: it writes to a draft. */
export async function updateModule(req, res) {
  const module = found(await Module.findById(req.params.id), 'Module');
  assertOwner(module, req.user);
  if (module.archived) throw new ApiError(409, 'Archived modules cannot be edited');
  const { version, ...fields } = req.body;
  await assertNoLoop(module._id, version.prerequisiteIds);

  let draft = module.draftVersionId && await ModuleVersion.findById(module.draftVersionId);
  if (draft?.state === 'review') throw new ApiError(409, 'This draft is in review. It must be rejected before editing.');
  const published = module.publishedVersionId && await ModuleVersion.findById(module.publishedVersionId);
  const number = published
    ? (version.changeType === 'major' ? { major: published.major + 1, minor: 0 } : { major: published.major, minor: published.minor + 1 })
    : { major: 1, minor: 0 };

  if (draft) {
    draft.set({ ...version, ...number, authorId: req.user._id });
    await draft.save();
  } else {
    draft = await ModuleVersion.create({ ...version, ...number, moduleId: module._id, authorId: req.user._id });
    module.draftVersionId = draft._id;
  }
  module.set(fields);
  await module.save();
  await audit(req.user, 'module.updated', 'Module', module._id, `${module.title} draft v${draft.major}.${draft.minor}`);
  ok(res, { _id: module._id });
}

async function loadDraft(id, user, state) {
  const module = found(await Module.findById(id), 'Module');
  assertOwner(module, user);
  const draft = module.draftVersionId && await ModuleVersion.findById(module.draftVersionId);
  if (!draft || draft.state !== state) throw new ApiError(409, `There is no version in ${state} state`);
  return { module, draft };
}

export async function submitModule(req, res) {
  const { module, draft } = await loadDraft(req.params.id, req.user, 'draft');
  draft.state = 'review';
  await draft.save();
  await notifyRole('admin', `${module.title} is ready for review`, `/modules/${module._id}`, `review:${draft._id}:${Date.now()}`);
  await audit(req.user, 'module.submitted', 'Module', module._id, module.title);
  ok(res, null);
}

export async function rejectModule(req, res) {
  const { module, draft } = await loadDraft(req.params.id, req.user, 'review');
  draft.state = 'draft';
  draft.reviewNote = req.body.note;
  await draft.save();
  await notify(module.ownerId, `${module.title} was returned: ${req.body.note}`, `/modules/${module._id}`, `reject:${draft._id}:${Date.now()}`);
  await audit(req.user, 'module.rejected', 'Module', module._id, req.body.note);
  ok(res, null);
}

/** Publishing also runs retraining for a changed module (see impactService). */
export async function publishModule(req, res) {
  const report = await applyModuleChange(req.params.id, req.user);
  // A first-time publish may complete a learning path, so assign it to existing staff.
  if (!report) {
    const employees = await User.find({ role: 'employee', status: 'active' });
    for (const employee of employees) await assignPaths(employee, req.user);
  }
  ok(res, report);
}

export async function archiveModule(req, res) {
  const module = found(await Module.findById(req.params.id), 'Module');
  module.archived = true;
  await module.save();
  const open = (await Assignment.find({ moduleId: module._id })).filter(isOpen);
  await Assignment.updateMany({ _id: { $in: open.map((a) => a._id) } }, { $set: { state: 'cancelled' } });
  await audit(req.user, 'module.archived', 'Module', module._id, module.title);
  ok(res, null);
}

export function uploadFile(req, res) {
  if (!req.file) throw new ApiError(400, 'Choose a PDF, PNG, JPG or PPTX file up to 10 MB');
  ok(res, { storedName: req.file.filename, fileName: req.file.originalname }, 201);
}

/** Files are only served to staff, or to employees assigned to a module that uses them. */
export async function downloadFile(req, res) {
  const version = found(await ModuleVersion.findOne({ 'lessons.storedName': req.params.name }), 'File');
  if (req.user.role === 'employee') {
    found(await Assignment.findOne({ userId: req.user._id, moduleId: version.moduleId, state: { $ne: 'cancelled' } }), 'File');
  }
  const lesson = version.lessons.find((l) => l.storedName === req.params.name);
  res.download(path.join(env.uploadDir, path.basename(lesson.storedName)), lesson.fileName);
}

export async function listPaths(req, res) {
  ok(res, await LearningPath.find().sort('name').populate('jobRoleIds', 'title').populate('items.moduleId', 'code title'));
}

export async function savePath(req, res) {
  const existing = req.params.id && found(await LearningPath.findById(req.params.id), 'Learning path');
  const doc = existing ? existing.set(req.body) : new LearningPath(req.body);
  await doc.save();
  const employees = await User.find({ role: 'employee', status: 'active', jobRoleId: { $in: doc.jobRoleIds } });
  let assigned = 0;
  for (const employee of employees) assigned += await assignPaths(employee, req.user);
  await audit(req.user, 'path.saved', 'LearningPath', doc._id, doc.name);
  ok(res, { _id: doc._id, assigned });
}

export async function listAssignments(req, res) {
  const rows = await Assignment.find({ state: { $ne: 'cancelled' } }).sort('dueDate').populate('userId', 'name employeeId').populate('moduleId', 'code title');
  ok(res, rows);
}

export async function createAssignments(req, res) {
  const { userIds, moduleId, dueDays, mandatory } = req.body;
  let created = 0;
  for (const userId of userIds) {
    const user = found(await User.findOne({ _id: userId, role: 'employee', status: 'active' }), 'Active employee');
    created += await assignModule({ userId: user._id, moduleId, source: 'manual', actor: req.user, dueDays, mandatory });
  }
  ok(res, { created }, 201);
}
