// Shapes of every request body the API accepts.
import { z } from 'zod';

const id = z.string().regex(/^[a-f\d]{24}$/i, 'invalid id');
const text = z.string().trim().min(1, 'is required');
const optionalId = z.preprocess((v) => v || null, id.nullable());
const level = z.coerce.number().int().min(1).max(4);

export const login = z.object({ email: z.email(), password: text });
export const password = z.object({ current: text, next: z.string().min(8, 'use at least 8 characters') });

const userFields = {
  employeeId: text,
  name: text,
  email: z.email(),
  role: z.enum(['admin', 'trainer', 'employee', 'evaluator']),
  departmentId: optionalId,
  jobRoleId: optionalId,
  managerId: optionalId,
  designation: z.string().optional(),
  joiningDate: z.string().optional(),
};
export const newUser = z.object({ ...userFields, password: z.string().min(8, 'use at least 8 characters') });
export const editUser = z.object({ ...userFields, status: z.enum(['active', 'inactive']) }).partial();

export const department = z.object({ code: text, name: text });
export const jobRole = z.object({ code: text, title: text, departmentId: id });
export const competency = z.object({
  code: text,
  name: text,
  category: z.string().optional(),
  description: z.string().optional(),
  evidenceRequired: z.string().optional(),
  validityMonths: z.coerce.number().int().min(0).default(0),
});

const lesson = z.object({
  _id: id.optional(),
  title: text,
  type: z.enum(['text', 'link', 'file']),
  body: z.string().optional(),
  url: z.union([z.url({ protocol: /^https?$/ }), z.literal('')]).optional(),
  fileName: z.string().optional(),
  storedName: z.string().regex(/^[\w-]*(\.\w+)?$/).optional(),
});

const question = z.object({
  _id: id.optional(),
  type: z.enum(['single', 'multiple', 'truefalse', 'descriptive']),
  text,
  options: z.array(text).default([]),
  correct: z.array(z.number().int().min(0)).default([]),
  points: z.coerce.number().int().min(1).default(1),
}).refine((q) => q.type === 'descriptive' || (q.options.length >= 2 && q.correct.length >= 1 && q.correct.every((i) => i < q.options.length)),
  { message: 'objective questions need 2 or more options and a correct answer' })
  .refine((q) => !['single', 'truefalse'].includes(q.type) || q.correct.length === 1, { message: 'choose exactly one correct answer' });

export const moduleBody = z.object({
  code: text,
  title: text,
  category: z.string().optional(),
  description: z.string().optional(),
  mandatory: z.boolean().default(true),
  version: z.object({
    changeType: z.enum(['major', 'minor']).default('major'),
    changeNote: z.string().optional(),
    objectives: z.string().optional(),
    lessons: z.array(lesson).min(1, 'add at least one lesson'),
    prerequisiteIds: z.array(id).default([]),
    competencyId: optionalId,
    grantsLevel: level.default(2),
    durationMinutes: z.coerce.number().int().min(1).default(30),
    validityMonths: z.coerce.number().int().min(0).default(0),
    requiresVerification: z.boolean().default(false),
    passScore: z.coerce.number().int().min(1).max(100).default(70),
    maxAttempts: z.coerce.number().int().min(1).default(3),
    questions: z.array(question).default([]),
  }),
});
export const rejectModule = z.object({ note: text });

export const learningPath = z.object({
  name: text,
  description: z.string().optional(),
  jobRoleIds: z.array(id).min(1, 'choose a job role'),
  items: z.array(z.object({ moduleId: id, mandatory: z.boolean().default(true), dueDays: z.coerce.number().int().min(1).default(30) })).min(1, 'add a module'),
});

export const assign = z.object({ userIds: z.array(id).min(1, 'choose an employee'), moduleId: id, dueDays: z.coerce.number().int().min(1).default(30), mandatory: z.boolean().default(true) });
export const attempt = z.object({ answers: z.array(z.object({ questionId: id, selected: z.array(z.number().int()).optional(), text: z.string().max(5000).optional() })) });
export const review = z.object({ marks: z.record(z.string(), z.coerce.number()), feedback: text });
export const decision = z.object({ approve: z.boolean(), level: level.optional(), evidence: text, comment: z.string().optional() })
  .refine((d) => !d.approve || d.level, { message: 'choose the verified level' });

export const cycle = z.object({ name: text, startDate: z.coerce.date(), endDate: z.coerce.date() })
  .refine((c) => c.endDate > c.startDate, { message: 'end date must be after start date' });
export const participants = z.object({ userIds: z.array(id).min(1, 'choose employees'), evaluatorId: id });
export const evaluation = z.object({
  items: z.array(z.object({ competencyId: id, rating: z.coerce.number().int().min(0).max(4).nullable().optional(), evidence: z.string().optional(), comment: z.string().optional() })),
  summary: z.string().optional(),
});
export const returnNote = z.object({ note: text });
export const requirement = z.object({ jobRoleId: id, competencyId: id, level });
export const moduleImpact = z.object({ moduleId: id });

export const pageView = z.object({
  sessionId: z.string().regex(/^[\w-]{8,64}$/),
  path: z.string().startsWith('/').max(200),
  width: z.coerce.number().int().min(100).max(10000),
  referrer: z.string().max(100).optional(),
});
