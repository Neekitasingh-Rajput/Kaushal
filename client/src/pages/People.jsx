// Employee directory and the full employee profile.
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../services/api';
import useFetch from '../hooks/useFetch';
import FormModal from '../components/FormModal';
import Icon from '../components/Icon';
import { Badge, Card, DataTable, Load, PageHeader, Stat } from '../components/ui';
import { date, label } from '../utils/format';
import Matrix, { Certificates, Evaluations, History } from './Matrix';

export function Employees() {
  const users = useFetch('/users');
  const org = useFetch('/org');
  const [editing, setEditing] = useState(null); // {} = new
  const [role, setRole] = useState('');
  const pairs = (list = [], text) => list.map((x) => [x._id, x[text]]);
  const isNew = editing && !editing._id;

  const fields = [
    { name: 'employeeId', label: 'Employee ID', required: true },
    { name: 'name', label: 'Full name', required: true },
    { name: 'email', label: 'Email', type: 'email', required: true },
    ...(isNew ? [{ name: 'password', label: 'Temporary password', type: 'password', required: true, hint: 'At least 8 characters' }] : []),
    { name: 'role', label: 'Access role', type: 'select', required: true, options: ['employee', 'trainer', 'evaluator', 'admin'].map((r) => [r, label(r)]) },
    { name: 'departmentId', label: 'Department', type: 'select', options: pairs(org.data?.departments, 'name') },
    { name: 'jobRoleId', label: 'Job role', type: 'select', options: pairs(org.data?.jobRoles, 'title'), hint: 'The matching learning path is assigned automatically' },
    { name: 'managerId', label: 'Manager', type: 'select', options: pairs(users.data?.filter((u) => u.role !== 'employee'), 'name') },
    { name: 'designation', label: 'Designation' },
    { name: 'joiningDate', label: 'Joining date', type: 'date' },
    ...(isNew ? [] : [{ name: 'status', label: 'Status', type: 'select', required: true, options: [['active', 'Active'], ['inactive', 'Inactive']] }]),
  ];

  return (
    <>
      <PageHeader title="Employees" subtitle="Accounts, job roles and onboarding."
        actions={<button className="btn btn-primary" onClick={() => setEditing({})}><Icon name="plus" /> Add employee</button>} />
      <Card>
        <Load state={users}>{(rows) => (
          <DataTable rows={rows.filter((u) => !role || u.role === role)} search={(u) => `${u.name} ${u.employeeId} ${u.email} ${u.departmentId?.name}`}
            filters={(
              <select className="form-select w-auto" value={role} onChange={(e) => setRole(e.target.value)} aria-label="Filter by role">
                <option value="">All roles</option>
                {['employee', 'trainer', 'evaluator', 'admin'].map((r) => <option key={r} value={r}>{label(r)}</option>)}
              </select>
            )}
            columns={[
              { title: 'Name', render: (u) => <><Link to={`/app/employees/${u._id}`}>{u.name}</Link><small className="sub">{u.employeeId}</small></> },
              { title: 'Role', render: (u) => label(u.role) },
              { title: 'Department', render: (u) => u.departmentId?.name || '-' },
              { title: 'Job role', render: (u) => u.jobRoleId?.title || '-' },
              { title: 'Status', render: (u) => <Badge value={u.status} /> },
              { title: '', render: (u) => (
                <button className="btn btn-sm btn-outline-secondary" onClick={() => setEditing({ ...u, departmentId: u.departmentId?._id, jobRoleId: u.jobRoleId?._id, joiningDate: u.joiningDate?.slice(0, 10) })}>Edit</button>
              ) },
            ]} />
        )}</Load>
      </Card>
      {editing && (
        <FormModal title={isNew ? 'Add employee' : 'Edit employee'} fields={fields} initial={editing} onClose={() => setEditing(null)}
          onSubmit={async (values) => {
            const body = Object.fromEntries(Object.entries(values).filter(([, v]) => v !== ''));
            await (isNew ? api.post('/users', body) : api.patch(`/users/${editing._id}`, body));
            users.reload();
          }} />
      )}
    </>
  );
}

export function EmployeeProfile() {
  const { id } = useParams();
  const state = useFetch(`/users/${id}/profile`);
  const [tab, setTab] = useState('Competencies');
  return (
    <Load state={state}>{(p) => (
      <>
        <PageHeader title={p.user.name} crumbs={[['Employees', '/app/employees']]}
          subtitle={`${p.user.employeeId} | ${p.jobRole?.title || label(p.user.role)} | ${p.user.departmentId?.name || 'No department'} | Manager: ${p.user.managerId?.name || '-'} | Joined ${date(p.user.joiningDate)}`} />
        <div className="stats">
          <Stat icon="shield" label="Qualification" value={p.readiness.qualified ? 'Qualified' : 'Not yet'} tone={p.readiness.qualified ? 'teal' : 'amber'} />
          <Stat icon="book" label="Mandatory training" value={`${p.readiness.mandatoryCompleted}/${p.readiness.mandatoryTotal}`} />
          <Stat icon="target" label="Competencies met" value={`${p.readiness.competenciesMet}/${p.readiness.competenciesRequired}`} />
          <Stat icon="alert" tone="red" label="Overdue" value={p.readiness.overdue} />
        </div>
        <div className="tabs">
          {['Competencies', 'Training', 'Assessments', 'Certificates', 'Evaluations', 'History'].map((t) => (
            <button key={t} className={t === tab ? 'active' : ''} onClick={() => setTab(t)}>{t}</button>
          ))}
        </div>
        <Card>
          {tab === 'Competencies' && <Matrix rows={p.matrix} />}
          {tab === 'Training' && (
            <DataTable rows={p.assignments} columns={[
              { title: 'Module', render: (a) => a.moduleId.title },
              { title: 'Source', render: (a) => label(a.source) },
              { title: 'Due', render: (a) => date(a.dueDate) },
              { title: 'Status', render: (a) => <Badge value={a.state} /> },
            ]} />
          )}
          {tab === 'Assessments' && (
            <DataTable rows={p.attempts} columns={[
              { title: 'Module', render: (t) => p.assignments.find((a) => a._id === t.assignmentId)?.moduleId.title || '-' },
              { title: 'Attempt', render: (t) => t.number },
              { title: 'Date', render: (t) => date(t.createdAt) },
              { title: 'Score', render: (t) => (t.score == null ? '-' : `${t.score}%`) },
              { title: 'Result', render: (t) => <Badge value={t.result} /> },
              { title: 'Feedback', render: (t) => t.feedback || '-' },
            ]} />
          )}
          {tab === 'Certificates' && <Certificates rows={p.certificates} />}
          {tab === 'Evaluations' && <Evaluations rows={p.evaluations} />}
          {tab === 'History' && <History rows={p.history} />}
        </Card>
      </>
    )}</Load>
  );
}
