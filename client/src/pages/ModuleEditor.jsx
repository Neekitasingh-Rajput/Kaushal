// Create or edit a module: details, lessons, rules, assessment and lifecycle actions.
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api from '../services/api';
import useFetch from '../hooks/useFetch';
import { useAuth } from '../context/contexts';
import { useToast } from '../context/contexts';
import Icon from '../components/Icon';
import { Badge, Card, Load, PageHeader } from '../components/ui';
import { date } from '../utils/format';

const BLANK = {
  code: '', title: '', category: '', description: '', mandatory: true,
  version: { changeType: 'major', changeNote: '', objectives: '', lessons: [{ title: '', type: 'text', body: '' }], prerequisiteIds: [], competencyId: '', grantsLevel: 2, durationMinutes: 30, validityMonths: 0, requiresVerification: false, passScore: 70, maxAttempts: 3, questions: [] },
};

export default function ModuleEditor() {
  const { id } = useParams();
  return id ? <Existing key={id} id={id} /> : <WithChoices />;
}

function Existing({ id }) {
  const state = useFetch(`/modules/${id}`);
  return <Load state={state}>{(d) => <WithChoices data={d} reload={state.reload} />}</Load>;
}

function WithChoices({ data, reload }) {
  const list = useFetch('/modules');
  const org = useFetch('/org');
  if (!list.data || !org.data) return <Load state={list.data ? org : list}>{() => null}</Load>;
  // Edit the pending draft if there is one, otherwise the published version.
  const current = data && (data.versions.find((v) => v._id === data.module.draftVersionId) || data.versions.find((v) => v._id === data.module.publishedVersionId));
  return <Form key={`${current?._id}-${current?.updatedAt}`} data={data} current={current} reload={reload} choices={list.data.choices} competencies={org.data.competencies} />;
}

function Form({ data, current, reload, choices, competencies }) {
  const { user } = useAuth();
  const { run } = useToast();
  const navigate = useNavigate();
  const module = data?.module;
  const [form, setForm] = useState(() => (data ? {
    ...BLANK, code: module.code, title: module.title, category: module.category || '', description: module.description || '', mandatory: module.mandatory,
    version: { ...BLANK.version, ...current, competencyId: current.competencyId || '' },
  } : structuredClone(BLANK)));
  const v = form.version;
  const inReview = current?.state === 'review';

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const setV = (key, value) => setForm((f) => ({ ...f, version: { ...f.version, [key]: value } }));
  const setItem = (list, i, patch) => setV(list, v[list].map((x, n) => (n === i ? { ...x, ...patch } : x)));
  const remove = (list, i) => setV(list, v[list].filter((_, n) => n !== i));

  const input = (text, value, onChange, props = {}) => (
    <label className="field"><span className="form-label">{text}</span><input className="form-control" value={value ?? ''} onChange={(e) => onChange(e.target.value)} {...props} /></label>
  );

  const save = async (e) => {
    e.preventDefault();
    const body = { ...form, version: { ...v, competencyId: v.competencyId || null, lessons: v.lessons.map((l) => ({ ...l, url: l.url || '' })) } };
    await run(async () => {
      if (module) {
        await api.put(`/modules/${module._id}`, body);
        reload();
      } else {
        const created = await api.post('/modules', body);
        navigate(`/app/modules/${created._id}`);
      }
    }, 'Draft saved');
  };

  const act = (path, message, body) => run(async () => { await api.post(`/modules/${module._id}/${path}`, body); reload(); }, message);

  const upload = async (i, file) => {
    const data = new FormData();
    data.append('file', file);
    await run(async () => setItem('lessons', i, await api.post('/files', data)), 'File uploaded. Save the draft to keep it.');
  };

  const addQuestion = (type) => setV('questions', [...v.questions, { type, text: '', options: type === 'truefalse' ? ['True', 'False'] : type === 'descriptive' ? [] : ['', ''], correct: type === 'descriptive' ? [] : [0], points: 1 }]);

  return (
    <>
      <PageHeader title={module ? module.title : 'New module'} crumbs={[['Modules', '/app/modules']]}
        subtitle={current ? `Version ${current.major}.${current.minor} (${current.state})` : 'Starts as a draft.'}
        actions={module && !module.archived && <>
          {current.state === 'draft' && <button className="btn btn-outline-secondary" onClick={() => act('submit', 'Sent for review')}>Submit for review</button>}
          {inReview && user.role === 'admin' && <>
            <button className="btn btn-outline-secondary" onClick={() => { const note = window.prompt('Why is it returned?'); if (note) act('reject', 'Returned to author', { note }); }}>Return</button>
            <button className="btn btn-primary" onClick={() => window.confirm('Publish this version? For a major change, everyone who completed the old version is assigned retraining.') && act('publish', 'Published')}>Publish</button>
          </>}
          {user.role === 'admin' && <button className="btn btn-outline-danger" onClick={() => window.confirm('Archive this module? Open assignments are cancelled.') && act('archive', 'Archived')}>Archive</button>}
        </>} />
      {current?.reviewNote && current.state === 'draft' && <div className="alert alert-warning">Reviewer note: {current.reviewNote}</div>}
      {inReview && <div className="alert alert-info">This version is in review and cannot be edited. {user.role === 'admin' && module.publishedVersionId && <Link to={`/app/impact?module=${module._id}`}>See who it affects before publishing.</Link>}</div>}

      <form onSubmit={save}>
        <fieldset disabled={inReview || module?.archived}>
          <Card title="Details">
            <div className="form-grid">
              {input('Module ID', form.code, (x) => set('code', x), { required: true })}
              {input('Title', form.title, (x) => set('title', x), { required: true })}
              {input('Category', form.category, (x) => set('category', x))}
              {input('Duration (minutes)', v.durationMinutes, (x) => setV('durationMinutes', x), { type: 'number', min: 1 })}
            </div>
            {input('Description', form.description, (x) => set('description', x))}
            {input('Learning objectives', v.objectives, (x) => setV('objectives', x))}
            {module?.publishedVersionId && (
              <div className="form-grid">
                <label className="field"><span className="form-label">Change type</span>
                  <select className="form-select" value={v.changeType} onChange={(e) => setV('changeType', e.target.value)}>
                    <option value="major">Major: retraining required</option><option value="minor">Minor: no retraining</option>
                  </select></label>
                {input('What changed', v.changeNote, (x) => setV('changeNote', x), { required: true })}
              </div>
            )}
          </Card>

          <Card title="Lessons" action={<button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setV('lessons', [...v.lessons, { title: '', type: 'text', body: '' }])}><Icon name="plus" /> Lesson</button>}>
            {v.lessons.map((l, i) => (
              <div className="block" key={l._id || i}>
                <div className="form-grid">
                  {input('Lesson title', l.title, (x) => setItem('lessons', i, { title: x }), { required: true })}
                  <label className="field"><span className="form-label">Type</span>
                    <select className="form-select" value={l.type} onChange={(e) => setItem('lessons', i, { type: e.target.value })}>
                      <option value="text">Text, SOP or checklist</option><option value="link">Video or external link</option><option value="file">Document upload</option>
                    </select></label>
                </div>
                <label className="field"><span className="form-label">{l.type === 'text' ? 'Content' : 'Notes'}</span>
                  <textarea className="form-control" rows="3" value={l.body || ''} onChange={(e) => setItem('lessons', i, { body: e.target.value })} /></label>
                {l.type === 'link' && input('Web address', l.url, (x) => setItem('lessons', i, { url: x }), { type: 'url', required: true })}
                {l.type === 'file' && (
                  <label className="field"><span className="form-label">PDF, PPTX, PNG or JPG up to 10 MB {l.fileName && `(current: ${l.fileName})`}</span>
                    <input type="file" className="form-control" accept=".pdf,.pptx,.png,.jpg" onChange={(e) => e.target.files[0] && upload(i, e.target.files[0])} /></label>
                )}
                {v.lessons.length > 1 && <button type="button" className="btn btn-link btn-sm text-danger" onClick={() => remove('lessons', i)}>Remove lesson</button>}
              </div>
            ))}
          </Card>

          <Card title="Rules">
            <span className="form-label">Prerequisite modules</span>
            <div className="checklist">
              {choices.filter((c) => c._id !== module?._id).map((c) => (
                <label key={c._id} className="form-check"><input type="checkbox" className="form-check-input" checked={v.prerequisiteIds.includes(c._id)}
                  onChange={(e) => setV('prerequisiteIds', e.target.checked ? [...v.prerequisiteIds, c._id] : v.prerequisiteIds.filter((x) => x !== c._id))} /> {c.code} {c.title}</label>
              ))}
            </div>
            <div className="form-grid">
              <label className="field"><span className="form-label">Competency developed</span>
                <select className="form-select" value={v.competencyId} onChange={(e) => setV('competencyId', e.target.value)}>
                  <option value="">None</option>{competencies.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
                </select></label>
              {input('Target level (1-4)', v.grantsLevel, (x) => setV('grantsLevel', x), { type: 'number', min: 1, max: 4 })}
              {input('Certificate valid (months, 0 = always)', v.validityMonths, (x) => setV('validityMonths', x), { type: 'number', min: 0 })}
              {input('Passing score (%)', v.passScore, (x) => setV('passScore', x), { type: 'number', min: 1, max: 100 })}
              {input('Attempts allowed', v.maxAttempts, (x) => setV('maxAttempts', x), { type: 'number', min: 1 })}
            </div>
            <label className="form-check"><input type="checkbox" className="form-check-input" checked={v.requiresVerification} onChange={(e) => setV('requiresVerification', e.target.checked)} /> Practical verification by an evaluator is required</label>
            <label className="form-check"><input type="checkbox" className="form-check-input" checked={form.mandatory} onChange={(e) => set('mandatory', e.target.checked)} /> Mandatory module</label>
          </Card>

          <Card title="Assessment" action={<span className="actions">
            {[['single', 'One answer'], ['multiple', 'Many answers'], ['truefalse', 'True or false'], ['descriptive', 'Written']].map(([t, text]) => <button type="button" key={t} className="btn btn-sm btn-outline-secondary" onClick={() => addQuestion(t)}><Icon name="plus" size={14} /> {text}</button>)}
          </span>}>
            {v.questions.length === 0 && <p className="muted">No questions. The module completes when all lessons are read.</p>}
            {v.questions.map((q, i) => (
              <div className="block" key={q._id || i}>
                {input(`Question ${i + 1} (${q.type})`, q.text, (x) => setItem('questions', i, { text: x }), { required: true })}
                {q.options.map((o, n) => (
                  <div className="option" key={n}>
                    <input type={q.type === 'multiple' ? 'checkbox' : 'radio'} className="form-check-input" aria-label="Correct answer" checked={q.correct.includes(n)}
                      onChange={(e) => setItem('questions', i, { correct: q.type === 'multiple' ? (e.target.checked ? [...q.correct, n] : q.correct.filter((x) => x !== n)) : [n] })} />
                    <input className="form-control" required value={o} placeholder={`Option ${n + 1}`} onChange={(e) => setItem('questions', i, { options: q.options.map((x, m) => (m === n ? e.target.value : x)) })} />
                  </div>
                ))}
                {['single', 'multiple'].includes(q.type) && <button type="button" className="btn btn-link btn-sm" onClick={() => setItem('questions', i, { options: [...q.options, ''] })}>Add option</button>}
                <button type="button" className="btn btn-link btn-sm text-danger" onClick={() => remove('questions', i)}>Remove question</button>
              </div>
            ))}
          </Card>
          <button className="btn btn-primary">Save draft</button>
        </fieldset>
      </form>

      {data && (
        <Card title="Version history">
          <ul className="rows">{data.versions.map((x) => (
            <li key={x._id}><span>Version {x.major}.{x.minor}<small className="sub">{x.changeNote || 'First version'} | {x.authorId?.name}{x.publishedAt && ` | published ${date(x.publishedAt)}`}</small></span><Badge value={x.state} /></li>
          ))}</ul>
        </Card>
      )}
    </>
  );
}
