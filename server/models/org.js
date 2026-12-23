// People and organisation structure.
import { Schema, model, ref, options } from './base.js';

export const ROLES = ['admin', 'trainer', 'employee', 'evaluator'];

const userSchema = new Schema({
  employeeId: { type: String, required: true, unique: true, trim: true },
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false }, // never returned by default
  role: { type: String, enum: ROLES, required: true },
  departmentId: ref('Department'),
  jobRoleId: ref('JobRole'),
  managerId: ref('User'),
  designation: String,
  joiningDate: Date,
  status: { type: String, enum: ['active', 'inactive'], default: 'active' },
}, options);

const departmentSchema = new Schema({
  code: { type: String, required: true, unique: true, uppercase: true },
  name: { type: String, required: true },
}, options);

// Competency requirements live inside the job role: they are always read together.
const requirementSchema = new Schema({
  competencyId: ref('Competency', true),
  level: { type: Number, min: 1, max: 4, required: true },
}, { _id: false });

const jobRoleSchema = new Schema({
  code: { type: String, required: true, unique: true, uppercase: true },
  title: { type: String, required: true },
  departmentId: ref('Department', true),
  requirements: [requirementSchema],
}, options);

export const User = model('User', userSchema);
export const Department = model('Department', departmentSchema);
export const JobRole = model('JobRole', jobRoleSchema);
