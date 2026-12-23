// Picks the dashboard for the signed-in role.
import { useAuth } from '../context/contexts';
import useFetch from '../hooks/useFetch';
import { Load, PageHeader } from '../components/ui';
import AdminDashboard from './dashboards/AdminDashboard';
import EmployeeDashboard from './dashboards/EmployeeDashboard';
import { EvaluatorDashboard, TrainerDashboard } from './dashboards/StaffDashboards';

const VIEWS = { admin: AdminDashboard, employee: EmployeeDashboard, evaluator: EvaluatorDashboard, trainer: TrainerDashboard };

const greeting = () => {
  const hour = new Date().getHours();
  return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
};

export default function Dashboard() {
  const { user } = useAuth();
  const state = useFetch('/dashboard');
  const View = VIEWS[user.role];
  return (
    <>
      <PageHeader title="Dashboard" subtitle={`${greeting()}, ${user.name.split(' ')[0]}. Here is where things stand.`} />
      <Load state={state}>{(data) => <View data={data} />}</Load>
    </>
  );
}
