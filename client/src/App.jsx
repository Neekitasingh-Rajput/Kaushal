// Route table. Each private page lists the roles that may open it.
// Pages are loaded on demand, so the landing page stays light.
import { Suspense, lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import AppLayout from './layouts/AppLayout';
import { useAuth } from './context/contexts';
import usePageTracking from './hooks/usePageTracking';
import Landing from './pages/Landing';
import Login from './pages/Login';

const page = (load, name = 'default') => lazy(() => load().then((module) => ({ default: module[name] })));

const Dashboard = page(() => import('./pages/Dashboard'));
const Employees = page(() => import('./pages/People'), 'Employees');
const EmployeeProfile = page(() => import('./pages/People'), 'EmployeeProfile');
const MyCompetencies = page(() => import('./pages/Matrix'), 'MyCompetencies');
const Organisation = page(() => import('./pages/Setup'), 'Organisation');
const Competencies = page(() => import('./pages/Setup'), 'Competencies');
const Modules = page(() => import('./pages/Modules'));
const ModuleEditor = page(() => import('./pages/ModuleEditor'));
const Paths = page(() => import('./pages/Training'), 'Paths');
const Assignments = page(() => import('./pages/Training'), 'Assignments');
const Reviews = page(() => import('./pages/Training'), 'Reviews');
const MyLearning = page(() => import('./pages/Learning'), 'MyLearning');
const LearningModule = page(() => import('./pages/Learning'), 'LearningModule');
const Verifications = page(() => import('./pages/Assurance'), 'Verifications');
const Cycles = page(() => import('./pages/Assurance'), 'Cycles');
const Evaluations = page(() => import('./pages/Assurance'), 'Evaluations');
const EvaluationForm = page(() => import('./pages/Assurance'), 'EvaluationForm');
const Impact = page(() => import('./pages/Impact'));
const Intelligence = page(() => import('./pages/Intelligence'));
const WebAnalytics = page(() => import('./pages/WebAnalytics'));
const Analytics = page(() => import('./pages/Insights'), 'Analytics');
const Audit = page(() => import('./pages/Insights'), 'Audit');
const Notifications = page(() => import('./pages/Insights'), 'Notifications');
const Account = page(() => import('./pages/Insights'), 'Account');
const NotFound = page(() => import('./pages/Insights'), 'NotFound');

/** Hides pages from the wrong role. The API performs the real check. */
function Only({ roles, children }) {
  const { user } = useAuth();
  return roles.includes(user.role) ? children : <Navigate to="/app" replace />;
}

const ALL = ['admin', 'trainer', 'employee', 'evaluator'];
const PAGES = [
  { path: 'notifications', Page: Notifications, roles: ALL },
  { path: 'account', Page: Account, roles: ALL },
  { path: 'intelligence', Page: Intelligence, roles: ['admin'] },
  { path: 'web-analytics', Page: WebAnalytics, roles: ['admin'] },
  { path: 'learning', Page: MyLearning, roles: ['employee'] },
  { path: 'learning/:id', Page: LearningModule, roles: ['employee'] },
  { path: 'my-competencies', Page: MyCompetencies, roles: ['employee'] },
  { path: 'analytics', Page: Analytics, roles: ['admin'] },
  { path: 'employees', Page: Employees, roles: ['admin'] },
  { path: 'employees/:id', Page: EmployeeProfile, roles: ['admin'] },
  { path: 'organisation', Page: Organisation, roles: ['admin'] },
  { path: 'competencies', Page: Competencies, roles: ['admin'] },
  { path: 'modules', Page: Modules, roles: ['admin', 'trainer'] },
  { path: 'modules/new', Page: ModuleEditor, roles: ['admin', 'trainer'] },
  { path: 'modules/:id', Page: ModuleEditor, roles: ['admin', 'trainer'] },
  { path: 'paths', Page: Paths, roles: ['admin'] },
  { path: 'assignments', Page: Assignments, roles: ['admin'] },
  { path: 'reviews', Page: Reviews, roles: ['admin', 'trainer', 'evaluator'] },
  { path: 'verifications', Page: Verifications, roles: ['evaluator'] },
  { path: 'evaluations', Page: Evaluations, roles: ['evaluator'] },
  { path: 'evaluations/:id', Page: EvaluationForm, roles: ['evaluator', 'admin'] },
  { path: 'cycles', Page: Cycles, roles: ['admin'] },
  { path: 'impact', Page: Impact, roles: ['admin'] },
  { path: 'audit', Page: Audit, roles: ['admin'] },
];

export default function App() {
  usePageTracking();
  return (
    <Suspense fallback={<div className="empty"><div className="spinner-border text-secondary" /></div>}>
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/app" element={<AppLayout />}>
        <Route index element={<Dashboard />} />
        {PAGES.map(({ path, Page, roles }) => <Route key={path} path={path} element={<Only roles={roles}><Page /></Only>} />)}
        <Route path="*" element={<NotFound />} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
    </Suspense>
  );
}
