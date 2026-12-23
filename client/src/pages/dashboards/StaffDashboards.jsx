// Evaluator and trainer home screens.
import { Link } from 'react-router-dom';
import { Badge, Card, DataTable, Empty, Stat } from '../../components/ui';
import { date } from '../../utils/format';

export function EvaluatorDashboard({ data }) {
  const pending = data.evaluations.filter((e) => ['assigned', 'returned'].includes(e.status));
  return (
    <>
      <div className="stats">
        <Stat icon="users" label="Assigned employees" value={data.assignedCount} />
        <Stat icon="clipboard" tone="amber" label="Pending evaluations" value={pending.length} to="/app/evaluations" />
        <Stat icon="shield" tone="amber" label="Awaiting verification" value={data.verifications.length} to="/app/verifications" />
        <Stat icon="target" tone="red" label="People with gaps" value={data.withGaps.length} />
      </div>
      <div className="grid two">
        <Card title="Upcoming deadlines">
          {pending.length === 0 ? <Empty title="No evaluations waiting" /> : (
            <ul className="rows">{pending.map((e) => <li key={e._id}><Link to={`/app/evaluations/${e._id}`}>{e.userId.name}</Link><span>{date(e.cycleId.endDate)} <Badge value={e.status} /></span></li>)}</ul>
          )}
        </Card>
        <Card title="Gaps and recommended training">
          {data.withGaps.length === 0 ? <Empty title="No gaps found" /> : (
            <ul className="rows stacked">{data.withGaps.map((p) => <li key={p._id}><strong>{p.name}</strong><span>Gaps: {p.gaps.join(', ')}</span>{p.training.length > 0 && <span>Training: {p.training.join(', ')}</span>}</li>)}</ul>
          )}
        </Card>
      </div>
    </>
  );
}

export function TrainerDashboard({ data }) {
  return (
    <>
      <div className="stats">
        <Stat icon="book" label="My modules" value={data.modules} to="/app/modules" />
        <Stat icon="file" tone="amber" label="Answers to review" value={data.pendingReviews} to="/app/reviews" />
      </div>
      <Card title="Learner progress">
        <DataTable rows={data.byModule} search={(r) => r.name} columns={[
          { title: 'Module', render: (r) => <Link to={`/app/modules/${r._id}`}>{r.name}</Link> },
          { title: 'Assigned', render: (r) => r.assigned },
          { title: 'Completed', render: (r) => r.completed },
          { title: 'Needing remediation', render: (r) => r.failed },
        ]} />
      </Card>
    </>
  );
}
