// Every endpoint and the roles allowed to call it, in one readable table.
import { Router } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/common.js';
import * as v from '../validators/index.js';
import * as auth from '../controllers/authController.js';
import * as org from '../controllers/orgController.js';
import * as modules from '../controllers/moduleController.js';
import * as learning from '../controllers/learningController.js';
import * as skill from '../controllers/competencyController.js';
import * as analytics from '../controllers/analyticsController.js';
import * as dash from '../controllers/dashboardController.js';

fs.mkdirSync(env.uploadDir, { recursive: true });
const ALLOWED = { '.pdf': 'application/pdf', '.png': 'image/png', '.jpg': 'image/jpeg', '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation' };
const upload = multer({
  storage: multer.diskStorage({
    destination: env.uploadDir,
    filename: (req, file, done) => done(null, crypto.randomUUID() + path.extname(file.originalname).toLowerCase()),
  }),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, done) => done(null, ALLOWED[path.extname(file.originalname).toLowerCase()] === file.mimetype),
});

const A = authorize('admin');
const AT = authorize('admin', 'trainer');
const E = authorize('employee');
const V = authorize('evaluator');

export const router = Router();

// Public
const loginLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, skipSuccessfulRequests: true, message: { success: false, error: { message: 'Too many attempts. Try again in 15 minutes.' } } });
router.post('/auth/login', loginLimit, validate(v.login), auth.login);
router.post('/auth/logout', auth.logout);

// Page views are accepted from visitors too, with a limit to stop flooding.
const trackLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 600, message: { success: false, error: { message: 'Too many events' } } });
router.post('/events', trackLimit, validate(v.pageView), analytics.track);

// Everything below requires a signed-in user
router.use(authenticate);
router.get('/auth/me', auth.me);
router.patch('/auth/password', validate(v.password), auth.changePassword);
router.get('/dashboard', dash.dashboard);
router.get('/notifications', dash.listNotifications);
router.patch('/notifications/read', dash.readNotifications);
router.get('/users/:id/profile', org.profile); // ownership checked in the controller
router.get('/files/:name', modules.downloadFile); // assignment checked in the controller

// Organisation
router.get('/org', org.listOrg);
router.get('/users', authorize('admin', 'trainer', 'evaluator'), org.listUsers);
router.post('/users', A, validate(v.newUser), org.createUser);
router.patch('/users/:id', A, validate(v.editUser), org.updateUser);
router.post('/departments', A, validate(v.department), org.createDepartment);
router.post('/job-roles', A, validate(v.jobRole), org.createJobRole);
router.post('/competencies', A, validate(v.competency), org.createCompetency);

// Modules and paths
router.get('/modules', AT, modules.listModules);
router.post('/modules', AT, validate(v.moduleBody), modules.createModule);
router.get('/modules/:id', AT, modules.getModule);
router.put('/modules/:id', AT, validate(v.moduleBody), modules.updateModule);
router.post('/modules/:id/submit', AT, modules.submitModule);
router.post('/modules/:id/reject', A, validate(v.rejectModule), modules.rejectModule);
router.post('/modules/:id/publish', A, modules.publishModule);
router.post('/modules/:id/archive', A, modules.archiveModule);
router.post('/files', AT, upload.single('file'), modules.uploadFile);
router.get('/learning-paths', A, modules.listPaths);
router.post('/learning-paths', A, validate(v.learningPath), modules.savePath);
router.put('/learning-paths/:id', A, validate(v.learningPath), modules.savePath);
router.get('/assignments', A, modules.listAssignments);
router.post('/assignments', A, validate(v.assign), modules.createAssignments);

// Learning and assessment
router.get('/me/learning', E, learning.myLearning);
router.get('/me/assignments/:id', E, learning.openAssignment);
router.post('/me/assignments/:id/lessons/:lessonId', E, learning.markLesson);
router.post('/me/assignments/:id/attempts', E, validate(v.attempt), learning.attempt);
router.get('/reviews', authorize('admin', 'trainer', 'evaluator'), learning.reviewQueue);
router.post('/attempts/:id/review', authorize('admin', 'trainer', 'evaluator'), validate(v.review), learning.review);
router.post('/assignments/:id/grant-attempt', AT, learning.grantAttempt);

// Competency
router.get('/verifications', authorize('evaluator', 'admin'), skill.listVerifications);
router.post('/verifications/:id/decision', V, validate(v.decision), skill.decideVerification);
router.get('/cycles', A, skill.listCycles);
router.post('/cycles', A, validate(v.cycle), skill.createCycle);
router.post('/cycles/:id/participants', A, validate(v.participants), skill.addParticipants);
router.get('/evaluations', authorize('evaluator', 'admin'), skill.listEvaluations);
router.get('/evaluations/:id', authorize('evaluator', 'admin'), skill.getEvaluation);
router.put('/evaluations/:id', V, validate(v.evaluation), skill.saveEvaluation);
router.post('/evaluations/:id/submit', V, validate(v.evaluation), skill.submitEvaluation);
router.post('/evaluations/:id/approve', A, skill.approveEvaluation);
router.post('/evaluations/:id/return', A, validate(v.returnNote), skill.returnEvaluation);

// Impact Engine, jobs and audit
router.post('/impact/module/preview', A, validate(v.moduleImpact), skill.previewModule);
router.post('/impact/requirement/preview', A, validate(v.requirement), skill.previewRequirement);
router.post('/impact/requirement/apply', A, validate(v.requirement), skill.applyRequirement);
router.post('/jobs/run', A, dash.runJobs);
router.get('/audit', A, dash.listAudit);

// Analytics
router.get('/analytics/bi', A, analytics.bi);
router.get('/analytics/web', A, analytics.web);
router.get('/analytics/export/:dataset', A, analytics.exportCsv);
