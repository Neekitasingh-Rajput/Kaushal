import { Link } from 'react-router-dom';
import { Badge, Card, Empty, Level, ProgressBar, Stat } from '../../components/ui';
import { date } from '../../utils/format';

export default function EmployeeDashboard({ data }) {
  const r = data.readiness;
  const open = data.assignments.filter((a) => a.state !== 'completed');
  const progress = r.mandatoryTotal ? Math.round((r.mandatoryCompleted / r.mandatoryTotal) * 100) : 0;
  return (
    <>
      <div className={`banner ${r.qualified ? 'good' : ''}`}>
        <div>
          <h2>{r.qualified ? 'You are fully qualified for your role' : 'You are on your way'}</h2>
          <p>{r.mandatoryCompleted} of {r.mandatoryTotal} mandatory modules done, {r.competenciesMet} of {r.competenciesRequired} competencies verified.</p>
          <ProgressBar value={progress} />
        </div>
        <Link className="btn btn-accent" to="/app/learning">Continue learning</Link>
      </div>
      <div className="stats">
        <Stat icon="book" label="Assigned modules" value={data.assignments.length} to="/app/learning" />
        <Stat icon="check" label="Completed" value={data.assignments.length - open.length} />
        <Stat icon="alert" tone="red" label="Overdue" value={r.overdue} />
        <Stat icon="shield" label="Certificates" value={data.certificates.length} to="/app/my-competencies" />
      </div>
      <div className="grid two">
        <Card title="Next deadlines">
          {open.length === 0 ? <Empty title="You are all caught up" /> : (
            <ul className="rows">{open.slice(0, 6).map((a) => <li key={a._id}><Link to={`/app/learning/${a._id}`}>{a.moduleId.title}</Link><span>{date(a.dueDate)} <Badge value={a.state} /></span></li>)}</ul>
          )}
        </Card>
        <Card title="My competencies" action={<Link to="/app/my-competencies">Details</Link>}>
          <ul className="rows">{data.matrix.map((m) => <li key={m.competencyId}><span>{m.name}</span><span><Level level={m.level} required={m.required} /> <Badge value={m.status} /></span></li>)}</ul>
        </Card>
        {data.evaluations.length > 0 && (
          <Card title="Upcoming evaluations">
            <ul className="rows">{data.evaluations.map((e) => <li key={e._id}><span>{e.cycleId.name}</span><span>By {date(e.cycleId.endDate)}</span></li>)}</ul>
          </Card>
        )}
      </div>
    </>
  );
}
