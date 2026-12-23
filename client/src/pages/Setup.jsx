// Departments, job roles and the competency catalogue.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import useFetch from '../hooks/useFetch';
import FormModal from '../components/FormModal';
import Icon from '../components/Icon';
import { Card, DataTable, Level, Load, PageHeader } from '../components/ui';

export function Organisation() {
  const state = useFetch('/org');
  const [adding, setAdding] = useState(null);
  const forms = {
    department: { title: 'Add department', url: '/departments', fields: [{ name: 'code', label: 'Code', required: true }, { name: 'name', label: 'Name', required: true }] },
    jobRole: { title: 'Add job role', url: '/job-roles', fields: [
      { name: 'code', label: 'Code', required: true }, { name: 'title', label: 'Title', required: true },
      { name: 'departmentId', label: 'Department', type: 'select', required: true, options: state.data?.departments.map((d) => [d._id, d.name]) || [] },
    ] },
  };
  return (
    <>
      <PageHeader title="Organisation" subtitle="Departments, job roles and what each role requires."
        actions={<>
          <button className="btn btn-outline-secondary" onClick={() => setAdding('department')}><Icon name="plus" /> Department</button>
          <button className="btn btn-primary" onClick={() => setAdding('jobRole')}><Icon name="plus" /> Job role</button>
        </>} />
      <Load state={state}>{({ departments, jobRoles, competencies }) => (
        <div className="grid two">
          {jobRoles.map((role) => (
            <Card key={role._id} title={role.title} action={<span className="muted">{departments.find((d) => d._id === role.departmentId)?.name}</span>}>
              <ul className="rows">
                {role.requirements.map((r) => <li key={r.competencyId}><span>{competencies.find((c) => c._id === r.competencyId)?.name}</span><Level level={r.level} /></li>)}
              </ul>
              <Link to={`/app/impact?role=${role._id}`}>Change a requirement through impact analysis <Icon name="arrow" size={14} /></Link>
            </Card>
          ))}
        </div>
      )}</Load>
      {adding && <FormModal {...forms[adding]} onClose={() => setAdding(null)} onSubmit={async (v) => { await api.post(forms[adding].url, v); state.reload(); }} />}
    </>
  );
}

export function Competencies() {
  const state = useFetch('/org');
  const [adding, setAdding] = useState(false);
  return (
    <>
      <PageHeader title="Competencies" subtitle="Scale: 1 awareness, 2 with supervision, 3 independent, 4 can mentor."
        actions={<button className="btn btn-primary" onClick={() => setAdding(true)}><Icon name="plus" /> Add competency</button>} />
      <Card>
        <Load state={state}>{({ competencies, jobRoles }) => (
          <DataTable rows={competencies} search={(c) => `${c.name} ${c.code} ${c.category}`} columns={[
            { title: 'Competency', render: (c) => <>{c.name}<small className="sub">{c.code}</small></> },
            { title: 'Category', render: (c) => c.category || '-' },
            { title: 'Evidence required', render: (c) => c.evidenceRequired || '-' },
            { title: 'Revalidation', render: (c) => (c.validityMonths ? `${c.validityMonths} months` : 'None') },
            { title: 'Required by', render: (c) => jobRoles.filter((r) => r.requirements.some((q) => q.competencyId === c._id)).map((r) => r.title).join(', ') || '-' },
          ]} />
        )}</Load>
      </Card>
      {adding && (
        <FormModal title="Add competency" onClose={() => setAdding(false)} onSubmit={async (v) => { await api.post('/competencies', v); state.reload(); }} fields={[
          { name: 'code', label: 'Code', required: true }, { name: 'name', label: 'Name', required: true },
          { name: 'category', label: 'Category' }, { name: 'description', label: 'Description', type: 'textarea' },
          { name: 'evidenceRequired', label: 'Evidence required' },
          { name: 'validityMonths', label: 'Revalidate every (months, 0 = never)', type: 'number' },
        ]} />
      )}
    </>
  );
}
