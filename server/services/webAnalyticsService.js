// Web analytics from our own page-view events, using MongoDB aggregation pipelines.
import { WebEvent } from '../models/index.js';
import { env } from '../config/env.js';
import { DAY } from './rules.js';

const round = (value, places = 1) => Math.round(value * 10 ** places) / 10 ** places;

/** Strips query strings and database ids, so pages group together and nothing personal is kept. */
export const normalisePage = (path) => path.split(/[?#]/)[0].replace(/[a-f\d]{24}/gi, ':id').slice(0, 100);

const countBy = (field) => [
  { $group: { _id: `$${field}`, sessions: { $addToSet: '$sessionId' }, views: { $sum: 1 } } },
  { $project: { _id: 0, name: '$_id', views: 1, sessions: { $size: '$sessions' } } },
  { $sort: { views: -1, name: 1 } },
];

export async function webReport(days) {
  const since = new Date(Date.now() - days * DAY);
  const [result] = await WebEvent.aggregate([
    { $match: { createdAt: { $gte: since } } },
    { $facet: {
      sessions: [
        { $group: { _id: '$sessionId', views: { $sum: 1 }, first: { $min: '$createdAt' }, last: { $max: '$createdAt' }, pages: { $addToSet: '$page' } } },
      ],
      users: [{ $match: { userId: { $ne: null } } }, { $group: { _id: '$userId' } }, { $count: 'n' }],
      daily: [
        { $group: { _id: { $dateToString: { format: '%m-%d', date: '$createdAt', timezone: env.timezone } }, day: { $min: '$createdAt' }, views: { $sum: 1 }, sessions: { $addToSet: '$sessionId' } } },
        { $sort: { day: 1 } },
        { $project: { _id: 0, name: '$_id', views: 1, sessions: { $size: '$sessions' } } },
      ],
      pages: [...countBy('page'), { $limit: 10 }],
      devices: countBy('device'),
      roles: countBy('role'),
      referrers: [{ $match: { referrer: { $nin: [null, ''] } } }, ...countBy('referrer'), { $limit: 8 }],
    } },
  ]);

  const { sessions } = result;
  const total = sessions.length;
  const views = sessions.reduce((sum, s) => sum + s.views, 0);
  const engaged = sessions.filter((s) => s.views > 1);
  const reached = (test) => sessions.filter((s) => s.pages.some(test)).length;
  const sawLanding = sessions.filter((s) => s.pages.includes('/'));
  const sawLogin = sawLanding.filter((s) => s.pages.includes('/login'));

  return {
    totals: {
      views,
      sessions: total,
      users: result.users[0]?.n || 0,
      pagesPerSession: total ? round(views / total) : 0,
      bounceRate: total ? Math.round(((total - engaged.length) / total) * 100) : 0,
      avgMinutes: engaged.length ? round(engaged.reduce((sum, s) => sum + (s.last - s.first), 0) / engaged.length / 60000) : 0,
      appSessions: reached((p) => p.startsWith('/app')),
    },
    funnel: [
      { name: 'Visited home page', count: sawLanding.length },
      { name: 'Opened sign in', count: sawLogin.length },
      { name: 'Reached the app', count: sawLogin.filter((s) => s.pages.some((p) => p.startsWith('/app'))).length },
    ],
    daily: result.daily,
    pages: result.pages,
    devices: result.devices,
    roles: result.roles,
    referrers: result.referrers,
  };
}
