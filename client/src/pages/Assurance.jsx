// Verifications, evaluation cycles and evaluations.
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api from '../services/api';
import useFetch from '../hooks/useFetch';
import { useAuth } from '../context/contexts';
import { useToast } from '../context/contexts';
import FormModal from '../components/FormModal';
import Icon from '../components/Icon';
import { Badge, Card, DataTable, Empty, Level, Load, PageHeader } from '../components/ui';
import { date, LEVELS } from '../utils/format';

const levelOptions = [1, 2, 3, 4].map((n) => [String(n), `${n}: ${LEVELS[n]}`]);

export function Verifications() {
  const state = useFetch('/verifications');
  const [open, setOpen] = useState(null);
  return (
    <>
      <PageHeader title="Verifications" subtitle="Confirm practical skills and record what you saw." />
      <Card>
        <Load state={state}>{(rows) => (
          <DataTable rows={rows} search={(r) => `${r.userId.name} ${r.competencyId.name}`} empty={<Empty title="No requests" />} columns={[
            { title: 'Employee', render: (r) => r.userId.name },
            { title: 'Competency', render: (r) => <>{r.competencyId.name}<small className="sub">{r.competencyId.evidenceRequired}</small></> },
            { title: 'Target', render: (r) => <Level level={r.targetLevel} /> },
            { title: 'Reason', render: (r) => r.reason },
            { title: 'Status', render: (r) => <><Badge value={r.status} />{r.evaluatorId && <small className="sub">{r.evaluatorId.name}</small>}</> },
            { title: '', render: (r) => r.status === 'pending' && <button className="btn btn-sm btn-primary" onClick={() => setOpen(r)}>Decide</button> },
          ]} />
        )}</Load>
      </Card>
      {open && (
        <FormModal title={`${open.userId.name}: ${open.competencyId.name}`} initial={{ outcome: 'approve', level: String(open.targetLevel) }} submitLabel="Record decision" onClose={() => setOpen(null)}
          fields={[
            { name: 'outcome', label: 'Decision', type: 'select', required: true, options: [['approve', 'Approve'], ['reject', 'Reject']] },
            { name: 'level', label: 'Verified level', type: 'select', options: levelOptions },
            { name: 'evidence', label: 'Evidence observed', type: 'textarea', required: true, hint: open.competencyId.evidenceRequired },
            { name: 'comment', label: 'Comment to the employee', type: 'textarea' },
          ]}
          onSubmit={async ({ outcome, level, ...v }) => {
            await api.post(`/verifications/${open._id}/decision`, { ...v, approve: outcome === 'approve', level: Number(level) || undefined });
            state.reload();
          }} />
      )}
    </>
  );
}

export function Cycles() {
  const cycles = useFetch('/cycles');
  const users = useFetch('/users');
  const [modal, setModal] = useState(null); // 'new' or a cycle id
  const { run } = useToast();
  const act = (url, message, body) => run(async () => { await api.post(url, body); cycles.reload(); }, message);
  const active = (role) => users.data?.filter((u) => u.role === role && u.status === 'active').map((u) => [u._id, u.name]) || [];
  return (
    <>
      <PageHeader title="Evaluation cycles" subtitle="Create a cycle, assign evaluators, then approve the results."
        actions={<button className="btn btn-primary" onClick={() => setModal('new')}><Icon name="plus" /> New cycle</button>} />
      <Load state={cycles}>{(rows) => rows.map((c) => (
        <Card key={c._id} title={c.name} action={<button className="btn btn-sm btn-outline-secondary" onClick={() => setModal(c._id)}>Assign employees</button>}>
          <p className="muted">{date(c.startDate)} to {date(c.endDate)} | {c.evaluations.filter((e) => e.status === 'approved').length} of {c.evaluations.length} approved</p>
          <DataTable rows={c.evaluations} empty={<Empty title="No employees assigned" />} columns={[
            { title: 'Employee', render: (e) => e.userId.name },
            { title: 'Evaluator', render: (e) => e.evaluatorId.name },
            { title: 'Status', render: (e) => <Badge value={e.status} /> },
            { title: '', render: (e) => <span className="actions">
              <Link className="btn btn-sm btn-outline-secondary" to={`/app/evaluations/${e._id}`}>View</Link>
              {e.status === 'submitted' && <>
                <button className="btn btn-sm btn-primary" onClick={() => act(`/evaluations/${e._id}/approve`, 'Approved. Records updated and training assigned.')}>Approve</button>
                <button className="btn btn-sm btn-outline-danger" onClick={() => { const note = window.prompt('Why is it returned?'); if (note) act(`/evaluations/${e._id}/return`, 'Returned', { note }); }}>Return</button>
              </>}
            </span> },
          ]} />
        </Card>
      ))}</Load>
      {modal === 'new' && (
        <FormModal title="New evaluation cycle" onClose={() => setModal(null)} onSubmit={async (v) => { await api.post('/cycles', v); cycles.reload(); }}
          fields={[{ name: 'name', label: 'Name', required: true }, { name: 'startDate', label: 'Start date', type: 'date', required: true }, { name: 'endDate', label: 'End date', type: 'date', required: true }]} />
      )}
      {modal && modal !== 'new' && (
        <FormModal title="Assign employees" submitLabel="Assign" onClose={() => setModal(null)}
          onSubmit={async (v) => { await api.post(`/cycles/${modal}/participants`, v); cycles.reload(); }}
          fields={[{ name: 'evaluatorId', label: 'Evaluator', type: 'select', required: true, options: active('evaluator') }, { name: 'userIds', label: 'Employees', type: 'multiselect', options: active('employee') }]} />
      )}
    </>
  );
}

export function Evaluations() {
  const state = useFetch('/evaluations');
  return (
    <>
      <PageHeader title="Evaluations" subtitle="Reviews assigned to you." />
      <Card>
        <Load state={state}>{(rows) => (
          <DataTable rows={rows} search={(e) => `${e.userId.name} ${e.cycleId.name}`} empty={<Empty title="Nothing assigned" />} columns={[
            { title: 'Employee', render: (e) => <Link to={`/app/evaluations/${e._id}`}>{e.userId.name}</Link> },
            { title: 'Cycle', render: (e) => e.cycleId.name },
            { title: 'Due', render: (e) => date(e.cycleId.endDate) },
            { title: 'Status', render: (e) => <Badge value={e.status} /> },
          ]} />
        )}</Load>
      </Card>
    </>
  );
}

export function EvaluationForm() {
  const { id } = useParams();
  const state = useFetch(`/evaluations/${id}`);
  return <Load state={state}>{(e) => <EvaluationBody key={e.updatedAt} evaluation={e} reload={state.reload} />}</Load>;
}

function EvaluationBody({ evaluation, reload }) {
  const [items, setItems] = useState(evaluation.items.map((i) => ({ competencyId: i.competencyId._id, rating: i.rating ?? '', evidence: i.evidence || '', comment: i.comment || '' })));
  const [summary, setSummary] = useState(evaluation.summary || '');
  const { run } = useToast();
  const navigate = useNavigate();
  const isAdmin = useAuth().user.role === 'admin';
  const editable = !isAdmin && ['assigned', 'returned'].includes(evaluation.status);
  const set = (n, key, value) => setItems(items.map((x, i) => (i === n ? { ...x, [key]: value } : x)));
  const body = () => ({ summary, items: items.map((i) => ({ ...i, rating: i.rating === '' ? null : Number(i.rating) })) });

  return (
    <>
      <PageHeader title={evaluation.userId.name} crumbs={[isAdmin ? ['Evaluation cycles', '/app/cycles'] : ['Evaluations', '/app/evaluations']]} subtitle={`${evaluation.cycleId.name} | evaluator ${evaluation.evaluatorId.name}`} actions={<Badge value={evaluation.status} />} />
      {evaluation.returnNote && evaluation.status === 'returned' && <div className="alert alert-warning">Returned: {evaluation.returnNote}</div>}
      <form onSubmit={async (e) => {
        e.preventDefault();
        if (await run(() => api.post(`/evaluations/${evaluation._id}/submit`, body()), 'Submitted for approval')) navigate('/app/evaluations');
      }}>
        <fieldset disabled={!editable}>
          {evaluation.items.map((item, n) => (
            <Card key={item.competencyId._id} title={item.competencyId.name} action={<span className="muted">Level before this review <Level level={item.previousLevel} required={item.requiredLevel} /></span>}>
              <div className="form-grid">
                <label className="field"><span className="form-label">Assessed level</span>
                  <select className="form-select" required value={items[n].rating} onChange={(e) => set(n, 'rating', e.target.value)}>
                    <option value="">Select</option><option value="0">0: {LEVELS[0]}</option>{levelOptions.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
                  </select></label>
                <label className="field"><span className="form-label">Evidence</span><input className="form-control" required value={items[n].evidence} onChange={(e) => set(n, 'evidence', e.target.value)} /></label>
                <label className="field"><span className="form-label">Comment</span><input className="form-control" value={items[n].comment} onChange={(e) => set(n, 'comment', e.target.value)} /></label>
              </div>
              {items[n].rating !== '' && Number(items[n].rating) < item.requiredLevel && <p className="lock-reason">Gap of {item.requiredLevel - Number(items[n].rating)} level(s). Training will be recommended.</p>}
            </Card>
          ))}
          <Card title="Summary">
            <textarea className="form-control" rows="3" value={summary} onChange={(e) => setSummary(e.target.value)} />
            {evaluation.recommendedModuleIds.length > 0 && <p>Recommended training: {evaluation.recommendedModuleIds.map((m) => `${m.code} ${m.title}`).join(', ')}</p>}
          </Card>
          {editable && <div className="actions">
            <button type="button" className="btn btn-outline-secondary" onClick={() => run(async () => { await api.put(`/evaluations/${evaluation._id}`, body()); reload(); }, 'Saved')}>Save draft</button>
            <button className="btn btn-primary">Submit for approval</button>
          </div>}
        </fieldset>
      </form>
    </>
  );
}
