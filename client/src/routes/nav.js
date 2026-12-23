// Sidebar entries. `roles` decides who sees each one; the API enforces the same rules.
export const NAV = [
  { section: 'Overview', items: [
    { to: '/app', icon: 'home', text: 'Dashboard', roles: ['admin', 'trainer', 'employee', 'evaluator'] },
  ] },
  { section: 'My development', items: [
    { to: '/app/learning', icon: 'book', text: 'My learning', roles: ['employee'] },
    { to: '/app/my-competencies', icon: 'target', text: 'My competencies', roles: ['employee'] },
  ] },
  { section: 'People', items: [
    { to: '/app/employees', icon: 'users', text: 'Employees', roles: ['admin'] },
    { to: '/app/organisation', icon: 'building', text: 'Organisation', roles: ['admin'] },
    { to: '/app/competencies', icon: 'target', text: 'Competencies', roles: ['admin'] },
  ] },
  { section: 'Training', items: [
    { to: '/app/modules', icon: 'book', text: 'Modules', roles: ['admin', 'trainer'] },
    { to: '/app/paths', icon: 'route', text: 'Learning paths', roles: ['admin'] },
    { to: '/app/assignments', icon: 'clipboard', text: 'Assignments', roles: ['admin'] },
    { to: '/app/reviews', icon: 'file', text: 'Review queue', roles: ['admin', 'trainer', 'evaluator'] },
  ] },
  { section: 'Assurance', items: [
    { to: '/app/verifications', icon: 'shield', text: 'Verifications', roles: ['evaluator'] },
    { to: '/app/evaluations', icon: 'clipboard', text: 'Evaluations', roles: ['evaluator'] },
    { to: '/app/cycles', icon: 'calendar', text: 'Evaluation cycles', roles: ['admin'] },
    { to: '/app/impact', icon: 'pulse', text: 'Impact analysis', roles: ['admin'] },
    { to: '/app/audit', icon: 'history', text: 'Audit log', roles: ['admin'] },
  ] },
  { section: 'Reports', items: [
    { to: '/app/analytics', icon: 'chart', text: 'Workforce summary', roles: ['admin'] },
    { to: '/app/intelligence', icon: 'target', text: 'KPI reports', roles: ['admin'] },
    { to: '/app/web-analytics', icon: 'pulse', text: 'Site usage', roles: ['admin'] },
  ] },
];
