// Competency matrix, certificates, evaluations and history. Used by profiles and "My competencies".
import { useAuth } from '../context/contexts';
import useFetch from '../hooks/useFetch';
import { Badge, Card, DataTable, Empty, Level, Load, PageHeader } from '../components/ui';
import { date, label, LEVELS } from '../utils/format';

export default function Matrix({ rows }) {
  return (
    <DataTable rows={rows} pageSize={20} empty={<Empty title="No competencies for this role" />} columns={[
      { title: 'Competency', render: (m) => <>{m.name}<small className="sub">{m.code}</small></> },
      { title: 'Level / required', render: (m) => <Level level={m.level} required={m.required} /> },
      { title: 'Gap', render: (m) => m.gap || '-' },
      { title: 'Status', render: (m) => <Badge value={m.status} /> },
      { title: 'Evidence', render: (m) => <>{m.evidence || '-'}{m.assessor && <small className="sub">{m.assessor}, {date(m.assessedAt)}</small>}</> },
      { title: 'Revalidate by', render: (m) => date(m.validUntil) },
      { title: 'Training to close gap', render: (m) => m.training.join(', ') || '-' },
    ]} />
  );
}

export const Certificates = ({ rows }) => (
  <DataTable rows={rows} empty={<Empty title="No certificates yet" />} columns={[
    { title: 'Module', render: (c) => c.moduleId.title },
    { title: 'Certificate', render: (c) => c.certificateNo },
    { title: 'Issued', render: (c) => date(c.issuedAt) },
    { title: 'Expires', render: (c) => (c.expiresAt ? date(c.expiresAt) : 'No expiry') },
    { title: 'Status', render: (c) => <Badge value={c.expiresAt && new Date(c.expiresAt) < new Date() ? 'Expired' : 'Active'} /> },
  ]} />
);

export function Evaluations({ rows }) {
  if (!rows.length) return <Empty title="No approved evaluations yet" />;
  return rows.map((e) => (
    <div key={e._id} className="block">
      <h3>{e.cycleId.name}</h3>
      <p className="muted">Evaluator: {e.evaluatorId.name}. {e.summary}</p>
      <ul className="rows">
        {e.items.map((i) => <li key={i.competencyId._id}><span>{i.competencyId.name}<small className="sub">{i.comment || i.evidence}</small></span><Level level={i.rating || 0} required={i.requiredLevel} /></li>)}
      </ul>
    </div>
  ));
}

export const History = ({ rows }) => (
  <DataTable rows={rows} empty={<Empty title="No verification events yet" />} columns={[
    { title: 'Date', render: (h) => date(h.createdAt) },
    { title: 'Competency', render: (h) => h.competencyId.name },
    { title: 'Change', render: (h) => `Level ${h.fromLevel} to ${h.toLevel} (${LEVELS[h.toLevel]})` },
    { title: 'Source', render: (h) => label(h.source) },
    { title: 'By', render: (h) => h.actorId?.name },
    { title: 'Evidence', render: (h) => h.evidence },
  ]} />
);

export function MyCompetencies() {
  const { user } = useAuth();
  const state = useFetch(`/users/${user._id}/profile`);
  return (
    <>
      <PageHeader title="My competencies" subtitle="Verified levels, certificates and feedback." />
      <Load state={state}>{(p) => (
        <>
          <Card title="Competency matrix"><Matrix rows={p.matrix} /></Card>
          <Card title="Certificates"><Certificates rows={p.certificates} /></Card>
          <Card title="Evaluation feedback"><Evaluations rows={p.evaluations} /></Card>
          <Card title="Verification history"><History rows={p.history} /></Card>
        </>
      )}</Load>
    </>
  );
}
