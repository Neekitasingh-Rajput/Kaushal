// Competency Impact Engine: choose a change, preview who it affects, then apply it.
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../services/api';
import useFetch from '../hooks/useFetch';
import { useToast } from '../context/contexts';
import Icon from '../components/Icon';
import { Badge, Card, DataTable, Empty, Load, PageHeader, Stat } from '../components/ui';
import { LEVELS } from '../utils/format';

export default function Impact() {
  const [params] = useSearchParams();
  const org = useFetch('/org');
  const modules = useFetch('/modules');
  const [type, setType] = useState(params.get('module') ? 'module' : 'requirement');
  const [form, setForm] = useState({ moduleId: params.get('module') || '', jobRoleId: params.get('role') || '', competencyId: '', level: '3' });
  const [report, setReport] = useState(null);
  const { run } = useToast();

  // Any change to the inputs discards the old preview, so Apply always matches what is shown.
  const set = (key, value) => { setForm({ ...form, [key]: value }); setReport(null); };
  const body = type === 'module' ? { moduleId: form.moduleId } : { jobRoleId: form.jobRoleId, competencyId: form.competencyId, level: Number(form.level) };

  const preview = (e) => {
    e.preventDefault();
    run(async () => setReport(await api.post(`/impact/${type}/preview`, body)));
  };
  const apply = () => window.confirm('Apply this change? Training and verification requests will be created.') && run(async () => {
    await (type === 'module' ? api.post(`/modules/${form.moduleId}/publish`) : api.post('/impact/requirement/apply', body));
    setReport(null);
    modules.reload();
    org.reload();
  }, 'Change applied');

  const select = (text, key, options) => (
    <label className="field"><span className="form-label">{text}</span>
      <select className="form-select" required value={form[key]} onChange={(e) => set(key, e.target.value)}>
        <option value="">Select</option>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select></label>
  );

  return (
    <>
      <PageHeader title="Impact analysis" subtitle="See who a change affects, and what they need to do, before you make it." />
      <Load state={modules}>{(m) => (
        <Load state={org}>{(o) => (
          <Card title="Proposed change">
            <div className="tabs">
              <button className={type === 'requirement' ? 'active' : ''} onClick={() => { setType('requirement'); setReport(null); }}>Role requirement or new competency</button>
              <button className={type === 'module' ? 'active' : ''} onClick={() => { setType('module'); setReport(null); }}>Updated training module</button>
            </div>
            <form onSubmit={preview} className="form-grid end">
              {type === 'module' ? select('Module with an unpublished change', 'moduleId', m.modules.filter((x) => x.draftState && x.publishedVersionId).map((x) => [x._id, `${x.code} ${x.title} (${x.draftState})`])) : <>
                {select('Job role', 'jobRoleId', o.jobRoles.map((r) => [r._id, r.title]))}
                {select('Competency', 'competencyId', o.competencies.map((c) => [c._id, c.name]))}
                {select('New required level', 'level', [1, 2, 3, 4].map((n) => [String(n), `${n}: ${LEVELS[n]}`]))}
              </>}
              <button className="btn btn-primary"><Icon name="pulse" /> Preview impact</button>
            </form>
          </Card>
        )}</Load>
      )}</Load>

      {!report ? <Empty title="No preview yet">Choose a change above. Previewing never alters data.</Empty> : (
        <>
          <Card title={report.change.title} action={<button className="btn btn-accent" onClick={apply}>Apply change</button>}>
            <p className="muted">{report.change.detail}</p>
            <div className="stats">
              <Stat icon="users" tone="amber" label="Affected" value={report.counts.affected} />
              <Stat icon="book" label="Need retraining" value={report.counts.retraining} />
              <Stat icon="shield" label="Need revalidation" value={report.counts.revalidation} />
              <Stat icon="check" label="Already compliant" value={report.counts.compliant} />
            </div>
            <p><strong>Departments:</strong> {report.departments.join(', ') || 'None'} <br /><strong>Job roles:</strong> {report.jobRoles.join(', ') || 'None'}</p>
          </Card>
          <div className="grid two">
            <Card title="Recommended actions"><ol className="timeline">{report.recommendedActions.map((a) => <li key={a}>{a}</li>)}</ol></Card>
            <Card title="Training workload">
              {report.workload.length === 0 ? <Empty title="No extra training hours" /> : (
                <ul className="rows">{report.workload.map((w) => <li key={w.department}><span>{w.department}</span><span>{w.people} people, {w.hours} hours</span></li>)}</ul>
              )}
            </Card>
          </div>
          <Card title="Employees">
            <DataTable rows={report.people} search={(p) => `${p.name} ${p.department} ${p.jobRole}`} columns={[
              { title: 'Employee', render: (p) => <>{p.name}<small className="sub">{p.employeeId}</small></> },
              { title: 'Department', render: (p) => p.department },
              { title: 'Job role', render: (p) => p.jobRole },
              { title: 'Position', render: (p) => <Badge value={p.position} /> },
              ...(report.change.type === 'requirement' ? [{ title: 'Level / gap', render: (p) => `${p.currentLevel} / ${p.gap}` }] : []),
              { title: 'Action', render: (p) => p.action },
            ]} />
          </Card>
        </>
      )}
    </>
  );
}
