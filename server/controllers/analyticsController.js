// Page-view collection, BI and web reports, and CSV exports.
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User, WebEvent } from '../models/index.js';
import { biReport, competencyFacts, trainingFacts } from '../services/biService.js';
import { normalisePage, webReport } from '../services/webAnalyticsService.js';
import { csvCell } from '../services/rules.js';
import { ApiError, ok } from '../utils/http.js';

/** The signed-in user if there is one. Visitors are allowed, so failure is not an error. */
async function optionalUser(req) {
  try {
    const { sub } = jwt.verify(req.cookies.token, env.jwtSecret);
    return await User.findById(sub);
  } catch {
    return null;
  }
}

export async function track(req, res) {
  const { sessionId, path, width, referrer } = req.body;
  const user = await optionalUser(req);
  await WebEvent.create({
    sessionId,
    userId: user?._id,
    role: user?.role || 'visitor',
    page: normalisePage(path),
    device: width < 640 ? 'mobile' : width < 1024 ? 'tablet' : 'desktop',
    referrer,
  });
  res.status(204).end();
}

/** Keeps a query value inside an allowed list. */
const pick = (value, allowed, fallback) => (allowed.includes(Number(value)) ? Number(value) : fallback);

export async function bi(req, res) {
  const { departmentId } = req.query;
  if (departmentId && !/^[a-f\d]{24}$/i.test(departmentId)) throw new ApiError(400, 'Unknown department');
  ok(res, await biReport({ departmentId: departmentId || null, months: pick(req.query.months, [3, 6, 12], 6) }));
}

export const web = async (req, res) => ok(res, await webReport(pick(req.query.days, [7, 30, 90], 30)));

const DATASETS = {
  training: async () => (await trainingFacts()).rows.map((row) => ({ ...row, assignmentId: undefined, userId: undefined, started: undefined, firstAttemptOn: undefined })),
  competency: async () => {
    const { users, departments } = await trainingFacts();
    return competencyFacts(users, departments);
  },
  web: async () => (await WebEvent.find().sort('createdAt').limit(50000)).map((e) => ({
    timestamp: e.createdAt.toISOString(), sessionId: e.sessionId, role: e.role, page: e.page, device: e.device, referrer: e.referrer,
  })),
};

export async function exportCsv(req, res) {
  const build = DATASETS[req.params.dataset];
  if (!build) throw new ApiError(404, 'Unknown dataset');
  const rows = await build();
  const columns = rows.length ? Object.keys(rows[0]).filter((key) => rows[0][key] !== undefined) : [];
  const csv = [columns.join(','), ...rows.map((r) => columns.map((c) => csvCell(r[c])).join(','))].join('\r\n');
  res.type('text/csv').attachment(`kaushal-${req.params.dataset}.csv`).send(csv);
}
