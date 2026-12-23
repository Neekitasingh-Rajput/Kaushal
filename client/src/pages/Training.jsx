// Learning paths, assignments and the review queue.
import { useState } from 'react';
import api from '../services/api';
import useFetch from '../hooks/useFetch';
import { useAuth } from '../context/contexts';
import { useToast } from '../context/contexts';
import FormModal from '../components/FormModal';
import Icon from '../components/Icon';
import { Badge, Card, DataTable, Empty, Load, Modal, PageHeader } from '../components/ui';
import { date, label } from '../utils/format';

export function Paths() {
  const paths = useFetch('/learning-paths');
  const modules = useFetch('/modules');
  const org = useFetch('/org');
  const [editing, setEditing] = useState(null);
  return (
    <>
      <PageHeader title="Learning paths" subtitle="Modules each job role must complete. Order follows prerequisites."
        actions={<button className="btn btn-primary" onClick={() => setEditing({})}><Icon name="plus" /> New path</button>} />
      <Load state={paths}>{(rows) => (
        <div className="grid two">
          {rows.map((p) => (
            <Card key={p._id} title={p.name} action={<button className="btn btn-sm btn-outline-secondary" onClick={() => setEditing({
              _id: p._id, name: p.name, description: p.description, jobRoleIds: p.jobRoleIds.map((r) => r._id), moduleIds: p.items.map((i) => i.moduleId._id), items: p.items,
            })}>Edit</button>}>
              <p className="muted">{p.jobRoleIds.map((r) => r.title).join(', ')}</p>
              <ol className="timeline">{p.items.map((i) => <li key={i.moduleId._id}>{i.moduleId.title}<small className="sub">{i.moduleId.code} | {i.mandatory ? 'Mandatory' : 'Optional'} | due in {i.dueDays} days</small></li>)}</ol>
            </Card>
          ))}
        </div>
      )}</Load>
      {editing && modules.data && org.data && (
        <FormModal title={editing._id ? 'Edit path' : 'New path'} initial={editing} onClose={() => setEditing(null)}
          fields={[
            { name: 'name', label: 'Name', required: true },
            { name: 'description', label: 'Description' },
            { name: 'jobRoleIds', label: 'Job roles', type: 'multiselect', options: org.data.jobRoles.map((r) => [r._id, r.title]) },
            { name: 'moduleIds', label: 'Modules (in the order ticked)', type: 'multiselect', options: modules.data.choices.map((m) => [m._id, `${m.code} ${m.title}`]) },
            { name: 'dueDays', label: 'Due within (days)', type: 'number', hint: 'Leave empty to keep each module\'s current due period (30 days for new ones)' },
          ]}
          onSubmit={async ({ moduleIds, dueDays, ...v }) => {
            // Keep the settings of modules already on the path unless a new period is typed.
            const before = new Map((editing.items || []).map((i) => [i.moduleId._id, i]));
            const body = { ...v, items: moduleIds.map((moduleId) => ({ moduleId, dueDays: Number(dueDays || before.get(moduleId)?.dueDays || 30), mandatory: before.get(moduleId)?.mandatory ?? true })) };
            await (editing._id ? api.put(`/learning-paths/${editing._id}`, body) : api.post('/learning-paths', body));
            paths.reload();
          }} />
      )}
    </>
  );
}

export function Assignments() {
  const state = useFetch('/assignments');
  const users = useFetch('/users');
  const modules = useFetch('/modules');
  const [assigning, setAssigning] = useState(false);
  const [filter, setFilter] = useState('');
  const { run } = useToast();
  const overdue = (a) => a.state !== 'completed' && new Date(a.dueDate) < new Date();
  return (
    <>
      <PageHeader title="Assignments" subtitle="Who must complete what, and by when."
        actions={<>
          <button className="btn btn-outline-secondary" onClick={() => run(async () => { await api.post('/jobs/run'); state.reload(); }, 'Due dates, certificates and revalidations checked')}><Icon name="history" /> Run due checks</button>
          <button className="btn btn-primary" onClick={() => setAssigning(true)}><Icon name="plus" /> Assign module</button>
        </>} />
      <Card>
        <Load state={state}>{(rows) => (
          <DataTable rows={rows.filter((a) => !filter || (filter === 'overdue' ? overdue(a) : a.state === filter))} search={(a) => `${a.userId?.name} ${a.moduleId?.title}`}
            filters={(
              <select className="form-select w-auto" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter">
                <option value="">All</option>{['overdue', 'assigned', 'in_progress', 'awaiting_review', 'failed', 'completed'].map((s) => <option key={s} value={s}>{label(s)}</option>)}
              </select>
            )}
            columns={[
              { title: 'Employee', render: (a) => a.userId?.name },
              { title: 'Module', render: (a) => a.moduleId?.title },
              { title: 'Source', render: (a) => label(a.source) },
              { title: 'Due', render: (a) => date(a.dueDate) },
              { title: 'Status', render: (a) => <><Badge value={a.state} /> {overdue(a) && <Badge value="overdue" />}</> },
            ]} />
        )}</Load>
      </Card>
      {assigning && users.data && modules.data && (
        <FormModal title="Assign module" submitLabel="Assign" success="Assigned, including any missing prerequisites" onClose={() => setAssigning(false)}
          fields={[
            { name: 'moduleId', label: 'Published module', type: 'select', required: true, options: modules.data.choices.map((m) => [m._id, `${m.code} ${m.title}`]) },
            { name: 'userIds', label: 'Employees', type: 'multiselect', options: users.data.filter((u) => u.role === 'employee' && u.status === 'active').map((u) => [u._id, u.name]) },
            { name: 'dueDays', label: 'Due within (days)', type: 'number' },
          ]}
          initial={{ dueDays: 30 }}
          onSubmit={async (v) => { await api.post('/assignments', v); state.reload(); }} />
      )}
    </>
  );
}

export function Reviews() {
  const { user } = useAuth();
  const state = useFetch('/reviews');
  const [open, setOpen] = useState(null);
  const { run } = useToast();
  return (
    <>
      <PageHeader title="Review queue" subtitle="Written answers waiting for marks, and learners who have used all attempts." />
      <Load state={state}>{({ pending, locked }) => (
        <>
          <Card title="Written answers">
            <DataTable rows={pending} empty={<Empty title="Nothing to review" />} columns={[
              { title: 'Employee', render: (a) => a.userId.name },
              { title: 'Module', render: (a) => a.assignmentId?.moduleId?.title },
              { title: 'Submitted', render: (a) => date(a.createdAt) },
              { title: '', render: (a) => <button className="btn btn-sm btn-primary" onClick={() => setOpen(a)}>Review</button> },
            ]} />
          </Card>
          {user.role !== 'evaluator' && (
            <Card title="Out of attempts">
              <DataTable rows={locked} empty={<Empty title="Nobody is locked out" />} columns={[
                { title: 'Employee', render: (a) => a.name },
                { title: 'Module', render: (a) => a.module },
                { title: 'Attempts used', render: (a) => a.used },
                { title: '', render: (a) => <button className="btn btn-sm btn-outline-secondary" onClick={() => run(async () => { await api.post(`/assignments/${a._id}/grant-attempt`); state.reload(); }, 'One more attempt granted')}>Grant attempt</button> },
              ]} />
            </Card>
          )}
        </>
      )}</Load>
      {open && <ReviewForm attempt={open} onClose={() => setOpen(null)} onDone={state.reload} />}
    </>
  );
}

function ReviewForm({ attempt, onClose, onDone }) {
  const written = attempt.questions.filter((q) => q.type === 'descriptive');
  const [marks, setMarks] = useState({});
  const [feedback, setFeedback] = useState('');
  const { run } = useToast();
  const submit = async (e) => {
    e.preventDefault();
    if (await run(() => api.post(`/attempts/${attempt._id}/review`, { marks, feedback }), 'Review saved')) { onDone(); onClose(); }
  };
  return (
    <Modal title={`Review: ${attempt.userId.name}`} onClose={onClose}>
      <form onSubmit={submit}>
        <div className="dialog-body">
          {written.map((q) => (
            <div key={q._id}>
              <strong>{q.text}</strong>
              <blockquote>{attempt.answers.find((a) => a.questionId === q._id)?.text || 'No answer given'}</blockquote>
              <label className="form-label">Points (0 to {q.points})</label>
              <input type="number" min="0" max={q.points} required className="form-control" onChange={(e) => setMarks({ ...marks, [q._id]: Number(e.target.value) })} />
            </div>
          ))}
          <div><label className="form-label">Feedback to the learner</label><textarea className="form-control" required value={feedback} onChange={(e) => setFeedback(e.target.value)} /></div>
        </div>
        <div className="dialog-foot"><button className="btn btn-primary">Save review</button></div>
      </form>
    </Modal>
  );
}
