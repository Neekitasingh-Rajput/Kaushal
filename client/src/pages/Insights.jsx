// Analytics, audit log, notifications, account and not-found pages.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import useFetch from '../hooks/useFetch';
import { useToast } from '../context/contexts';
import Icon from '../components/Icon';
import { Card, DataTable, Empty, Load, PageHeader } from '../components/ui';
import { date, label } from '../utils/format';
import Bars from './dashboards/Charts';

export function Analytics() {
  const state = useFetch('/dashboard');
  return (
    <>
      <PageHeader title="Workforce summary" subtitle="Calculated from current records each time the page opens." />
      <Load state={state}>{(d) => (
        <div className="grid two">
          <Card title="Training completion by department (%)"><Bars data={d.byDepartment} bars={[['completion', 'Completion']]} percent /></Card>
          <Card title="Average competency level by role"><Bars data={d.byRole} bars={[['current', 'Verified'], ['required', 'Required']]} /></Card>
          <Card title="Skill gaps by competency (people)"><Bars data={d.gapsByCompetency} bars={[['count', 'People']]} horizontal /></Card>
          <Card title="Competency status (all requirements)"><Bars data={d.statuses} bars={[['count', 'Records']]} horizontal /></Card>
          <Card title="Overdue training by department"><Bars data={d.byDepartment} bars={[['overdue', 'Overdue']]} /></Card>
          <Card title="Workforce qualification"><Bars data={d.byDepartment} bars={[['qualified', 'Qualified'], ['notQualified', 'Not yet']]} stacked /></Card>
        </div>
      )}</Load>
    </>
  );
}

export function Audit() {
  const [page, setPage] = useState(1);
  const state = useFetch(`/audit?page=${page}`);
  return (
    <>
      <PageHeader title="Audit log" subtitle="Who did what, and when." />
      <Card>
        <Load state={state}>{(d) => (
          <>
            <DataTable rows={d.rows} pageSize={20} columns={[
              { title: 'When', render: (a) => new Date(a.createdAt).toLocaleString('en-GB') },
              { title: 'Who', render: (a) => a.actorId?.name || 'System' },
              { title: 'Action', render: (a) => a.action },
              { title: 'Details', render: (a) => <>{a.summary}{a.before && <small className="sub">From {JSON.stringify(a.before)} to {JSON.stringify(a.after)}</small>}</> },
            ]} />
            <div className="pager">
              <span>Page {d.page} of {d.pages} ({d.total} entries)</span>
              <button className="btn btn-sm btn-outline-secondary" disabled={page === 1} onClick={() => setPage(page - 1)}>Newer</button>
              <button className="btn btn-sm btn-outline-secondary" disabled={page >= d.pages} onClick={() => setPage(page + 1)}>Older</button>
            </div>
          </>
        )}</Load>
      </Card>
    </>
  );
}

export function Notifications() {
  const state = useFetch('/notifications');
  const { run } = useToast();
  return (
    <>
      <PageHeader title="Notifications" actions={<button className="btn btn-outline-secondary" onClick={() => run(async () => { await api.patch('/notifications/read'); state.reload(); })}>Mark all read</button>} />
      <Card>
        <Load state={state}>{(rows) => (rows.length === 0 ? <Empty title="You are up to date" /> : (
          <ul className="rows">{rows.map((n) => (
            <li key={n._id} className={n.readAt ? '' : 'unread'}><span><Icon name="bell" size={15} /> {n.link ? <Link to={`/app${n.link}`}>{n.message}</Link> : n.message}</span><span>{date(n.createdAt)}</span></li>
          ))}</ul>
        ))}</Load>
      </Card>
    </>
  );
}

export function Account() {
  const [form, setForm] = useState({ current: '', next: '' });
  const { run } = useToast();
  return (
    <>
      <PageHeader title="Account" subtitle="Change your password." />
      <Card className="narrow">
        <form onSubmit={async (e) => { e.preventDefault(); if (await run(() => api.patch('/auth/password', form), 'Password changed')) setForm({ current: '', next: '' }); }}>
          {[['current', 'Current password'], ['next', 'New password (8 or more characters)']].map(([key, text]) => (
            <label className="field" key={key}><span className="form-label">{label(text)}</span>
              <input type="password" className="form-control" required value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} /></label>
          ))}
          <button className="btn btn-primary">Change password</button>
        </form>
      </Card>
    </>
  );
}

export const NotFound = () => (
  <Empty title="Page not found"><Link to="/">Go to the home page</Link></Empty>
);
