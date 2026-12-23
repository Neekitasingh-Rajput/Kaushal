// Employees, departments, job roles, competencies and employee profiles.
import bcrypt from 'bcrypt';
import {
  Assignment, Attempt, Certificate, Competency, CompetencyEvent, Department, Evaluation, JobRole, User,
} from '../models/index.js';
import { assignPaths } from '../services/assignmentService.js';
import { matrixFor, readiness } from '../services/competencyService.js';
import { audit } from '../services/notify.js';
import { ApiError, found, ok, same } from '../utils/http.js';

export async function listUsers(req, res) {
  // Trainers and evaluators only need names; administrators see everything.
  const query = User.find().sort('name').populate('departmentId', 'name').populate('jobRoleId', 'title');
  if (req.user.role !== 'admin') query.select('name employeeId role departmentId jobRoleId status');
  ok(res, await query);
}

export async function createUser(req, res) {
  const { password, ...fields } = req.body;
  const user = await User.create({ ...fields, passwordHash: await bcrypt.hash(password, 10) });
  await audit(req.user, 'user.created', 'User', user._id, `${user.name} (${user.role})`);
  const assigned = await assignPaths(user, req.user); // onboarding
  ok(res, { _id: user._id, assigned }, 201);
}

export async function updateUser(req, res) {
  const user = found(await User.findById(req.params.id), 'Employee');
  if (same(user, req.user) && (req.body.status === 'inactive' || (req.body.role && req.body.role !== 'admin'))) {
    throw new ApiError(400, 'You cannot remove your own administrator access');
  }
  const roleChanged = req.body.jobRoleId && !same(req.body.jobRoleId, user.jobRoleId);
  user.set(req.body);
  await user.save();
  await audit(req.user, 'user.updated', 'User', user._id, user.name, undefined, req.body);
  const assigned = roleChanged ? await assignPaths(user, req.user) : 0;
  ok(res, { _id: user._id, assigned });
}

/** Full profile. Employees see only their own; evaluators and admins see anyone's. */
export async function profile(req, res) {
  if (req.user.role === 'employee' && !same(req.params.id, req.user)) throw new ApiError(403, 'You can only view your own profile');
  if (req.user.role === 'trainer' && !same(req.params.id, req.user)) throw new ApiError(403, 'You do not have permission to do this');
  const user = found(await User.findById(req.params.id).populate('departmentId', 'name').populate('managerId', 'name'), 'Employee');
  const jobRole = user.jobRoleId && await JobRole.findById(user.jobRoleId);
  const [matrix, ready, assignments, attempts, certificates, evaluations, history] = await Promise.all([
    matrixFor(user),
    readiness(user),
    Assignment.find({ userId: user._id, state: { $ne: 'cancelled' } }).populate('moduleId', 'code title').sort('-createdAt'),
    Attempt.find({ userId: user._id }).select('assignmentId number score result feedback createdAt').sort('-createdAt'),
    Certificate.find({ userId: user._id }).populate('moduleId', 'title').sort('-issuedAt'),
    Evaluation.find({ userId: user._id, status: 'approved' }).populate('cycleId', 'name').populate('evaluatorId', 'name').populate('items.competencyId', 'name'),
    CompetencyEvent.find({ userId: user._id }).populate('competencyId', 'name').populate('actorId', 'name').sort('-createdAt'),
  ]);
  ok(res, { user, jobRole, matrix, readiness: ready, assignments, attempts, certificates, evaluations, history });
}

export async function listOrg(req, res) {
  const [departments, jobRoles, competencies] = await Promise.all([
    Department.find().sort('name'), JobRole.find().sort('title'), Competency.find().sort('code'),
  ]);
  ok(res, { departments, jobRoles, competencies });
}

/** Factory for the simple "create" endpoints. */
const creator = (Model, entity) => async (req, res) => {
  const doc = await Model.create(req.body);
  await audit(req.user, `${entity.toLowerCase()}.created`, entity, doc._id, doc.name || doc.title);
  ok(res, doc, 201);
};
export const createDepartment = creator(Department, 'Department');
export const createJobRole = creator(JobRole, 'JobRole');
export const createCompetency = creator(Competency, 'Competency');
