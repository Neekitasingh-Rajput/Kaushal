// The employee's learning path, lessons and assessment.
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../services/api';
import useFetch from '../hooks/useFetch';
import { useToast } from '../context/contexts';
import Icon from '../components/Icon';
import { Badge, Card, Empty, Load, PageHeader, ProgressBar } from '../components/ui';
import { date } from '../utils/format';

export function MyLearning() {
  const state = useFetch('/me/learning');
  return (
    <>
      <PageHeader title="My learning" subtitle="Your modules, in order of due date." />
      <Load state={state}>{(rows) => (rows.length === 0 ? <Empty title="No training assigned" /> : (
        <div className="grid three">
          {rows.map((a) => {
            const locked = a.locks.length > 0;
            return (
              <article key={a._id} className={`module-card ${locked ? 'locked' : ''}`}>
                <div className="module-top"><span className={`stat-icon ${locked ? 'grey' : 'teal'}`}><Icon name={locked ? 'lock' : a.state === 'completed' ? 'check' : 'book'} /></span><Badge value={locked ? 'locked' : a.state} /></div>
                <h3>{a.moduleId.title}</h3>
                <p className="muted">{a.moduleId.code} v{a.version} | {a.durationMinutes} min | due {date(a.dueDate)}</p>
                <ProgressBar value={a.progress} />
                {locked ? <p className="lock-reason">{a.locks.join('. ')}</p>
                  : <Link className={`btn btn-sm ${a.state === 'completed' ? 'btn-outline-secondary' : 'btn-primary'}`} to={`/app/learning/${a._id}`}>{a.state === 'completed' ? 'Review' : a.progress ? 'Continue' : 'Start'}</Link>}
              </article>
            );
          })}
        </div>
      ))}</Load>
    </>
  );
}

export function LearningModule() {
  const { id } = useParams();
  const state = useFetch(`/me/assignments/${id}`);
  return <Load state={state}>{(d) => <Module data={d} reload={state.reload} />}</Load>;
}

function Module({ data, reload }) {
  const { assignment, module, version, attempts, attemptsAllowed } = data;
  const [answers, setAnswers] = useState({});
  const { run, show } = useToast();
  const read = new Set(assignment.completedLessonIds);
  const completed = assignment.state === 'completed';
  const allRead = version.lessons.every((l) => read.has(l._id));
  const left = attemptsAllowed - attempts.length;

  const answer = (q, patch) => setAnswers((a) => ({ ...a, [q._id]: { questionId: q._id, ...patch } }));

  const submit = async (e) => {
    e.preventDefault();
    await run(async () => {
      const r = await api.post(`/me/assignments/${assignment._id}/attempts`, { answers: Object.values(answers) });
      if (r.result === 'pending_review') show('Submitted. A trainer will review your written answers.');
      else show(r.result === 'passed' ? `Passed with ${r.score}%. Well done.` : `Scored ${r.score}%. Review the lessons and try again.`, r.result === 'passed' ? 'success' : 'error');
      setAnswers({});
      reload();
    });
  };

  return (
    <>
      <PageHeader title={module.title} crumbs={[['My learning', '/app/learning']]} subtitle={version.objectives} actions={<Badge value={assignment.state} />} />
      {assignment.state === 'failed' && <div className="alert alert-warning">Your last attempt did not pass. Read the lessons again to unlock the assessment.</div>}
      <Card title="Lessons">
        {version.lessons.map((l, i) => (
          <div className="lesson" key={l._id}>
            <span className={`step ${read.has(l._id) || completed ? 'done' : ''}`}>{read.has(l._id) || completed ? <Icon name="check" size={15} /> : i + 1}</span>
            <div>
              <h3>{l.title}</h3>
              <p className="pre">{l.body}</p>
              {l.type === 'link' && <p><a href={l.url} target="_blank" rel="noreferrer">Open resource <Icon name="arrow" size={14} /></a></p>}
              {l.type === 'file' && l.storedName && <p><a href={`/api/v1/files/${l.storedName}`}><Icon name="file" size={15} /> {l.fileName}</a></p>}
              {!completed && !read.has(l._id) && <button className="btn btn-sm btn-outline-secondary" onClick={() => run(async () => { await api.post(`/me/assignments/${assignment._id}/lessons/${l._id}`); reload(); })}>Mark as read</button>}
            </div>
          </div>
        ))}
      </Card>

      {version.questions.length > 0 && !completed && (
        <Card title="Assessment" action={<span className="muted">Pass mark {version.passScore}% | {Math.max(0, left)} of {attemptsAllowed} attempts left</span>}>
          {assignment.state === 'awaiting_review' ? <Empty title="Waiting for review" />
            : left <= 0 ? <Empty title="No attempts left">Ask your trainer to grant another attempt.</Empty>
              : !allRead ? <Empty title="Read every lesson to unlock the assessment" />
                : (
                  <form onSubmit={submit}>
                    {version.questions.map((q, i) => (
                      <fieldset key={q._id} className="block">
                        <legend>{i + 1}. {q.text}{q.type === 'multiple' && <small> (choose all that apply)</small>}</legend>
                        {q.type === 'descriptive'
                          ? <textarea className="form-control" required onChange={(e) => answer(q, { text: e.target.value })} />
                          : q.options.map((o, n) => {
                            const chosen = answers[q._id]?.selected || [];
                            return (
                              <label className="form-check" key={n}>
                                <input className="form-check-input" type={q.type === 'multiple' ? 'checkbox' : 'radio'} name={q._id} checked={chosen.includes(n)}
                                  onChange={(e) => answer(q, { selected: q.type === 'multiple' ? (e.target.checked ? [...chosen, n] : chosen.filter((x) => x !== n)) : [n] })} /> {o}
                              </label>
                            );
                          })}
                      </fieldset>
                    ))}
                    <button className="btn btn-primary" disabled={Object.keys(answers).length < version.questions.length}>Submit answers</button>
                  </form>
                )}
        </Card>
      )}

      {attempts.length > 0 && (
        <Card title="Attempt history">
          <ul className="rows">{attempts.map((a) => <li key={a.number}><span>Attempt {a.number}, {date(a.createdAt)}{a.feedback && <small className="sub">{a.feedback}</small>}</span><span>{a.score != null && `${a.score}% `}<Badge value={a.result} /></span></li>)}</ul>
        </Card>
      )}
    </>
  );
}
