import { Link } from 'react-router-dom';
import { Card, Empty, Stat } from '../../components/ui';
import { date } from '../../utils/format';
import Bars from './Charts';

export default function AdminDashboard({ data }) {
  const s = data.stats;
  return (
    <>
      <div className="stats">
        <Stat icon="users" label="Employees" value={s.employees} to="/app/employees" />
        <Stat icon="book" label="Active modules" value={s.activeModules} to="/app/modules" />
        <Stat icon="check" label="Training completion" value={`${s.completionRate}%`} hint={`Mandatory ${s.mandatoryCompletion}%`} />
        <Stat icon="alert" tone="red" label="Overdue training" value={s.overdue} to="/app/assignments" />
        <Stat icon="clipboard" label="Assessment pass rate" value={`${s.passRate}%`} />
        <Stat icon="shield" label="Workforce qualified" value={`${s.qualificationRate}%`} />
        <Stat icon="target" tone="amber" label="People with gaps" value={s.withGaps} to="/app/analytics" />
        <Stat icon="calendar" tone="amber" label="Certificates expiring" value={s.expiringCertificates} hint={`${s.upcomingCycles} open evaluation cycle(s)`} to="/app/cycles" />
      </div>
      <div className="grid two">
        <Card title="Mandatory training by department">
          <Bars data={data.byDepartment} bars={[['completion', 'Completion']]} percent />
        </Card>
        <Card title="Workforce readiness">
          <Bars data={data.byDepartment} bars={[['qualified', 'Qualified'], ['notQualified', 'Not yet qualified']]} stacked />
        </Card>
        <Card title="Needs attention" action={<Link to="/app/employees">All employees</Link>}>
          {data.attention.length === 0 ? <Empty title="Nothing overdue or expired" /> : (
            <ul className="rows">
              {data.attention.map((p) => (
                <li key={p._id}><Link to={`/app/employees/${p._id}`}>{p.name}</Link><span>{p.overdue > 0 && `${p.overdue} overdue`}{p.overdue > 0 && p.expired > 0 && ', '}{p.expired > 0 && `${p.expired} expired`}</span></li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Evaluation cycles" action={<Link to="/app/cycles">Manage</Link>}>
          {data.cycles.length === 0 ? <Empty title="No open cycle" /> : (
            <ul className="rows">{data.cycles.map((c) => <li key={c._id}><span>{c.name}</span><span>Ends {date(c.endDate)}</span></li>)}</ul>
          )}
        </Card>
      </div>
    </>
  );
}
