// Business intelligence: KPIs against targets, trends, funnel, heatmap, risk and forecast.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import useFetch from '../hooks/useFetch';
import Icon from '../components/Icon';
import { Card, DataTable, Empty, Load, PageHeader } from '../components/ui';
import { date } from '../utils/format';
import Bars, { Lines } from './dashboards/Charts';

/** Single-hue scale: the darker the cell, the more people meet the competency. */
const shade = (value) => ({ background: `rgba(79, 70, 229, ${0.08 + value * 0.0092})`, color: value >= 55 ? '#fff' : '#1e1b4b' });

export const ExportLink = ({ dataset, children }) => (
  <a className="btn btn-outline-secondary btn-sm" href={`/api/v1/analytics/export/${dataset}`} download><Icon name="file" size={15} /> {children}</a>
);

export default function Intelligence() {
  const [filters, setFilters] = useState({ months: 6, departmentId: '' });
  const [departments, setDepartments] = useState([]);
  const state = useFetch(`/analytics/bi?months=${filters.months}${filters.departmentId && `&departmentId=${filters.departmentId}`}`);
  if (state.data && !departments.length) setDepartments(state.data.departments);
  const set = (key, value) => setFilters({ ...filters, [key]: value });

  return (
    <>
      <PageHeader title="KPI reports" subtitle="What happened, where the gaps are, and what needs attention next."
        actions={<><ExportLink dataset="training">Training facts (CSV)</ExportLink><ExportLink dataset="competency">Competency facts (CSV)</ExportLink></>} />
      <div className="filters">
        <select className="form-select w-auto" value={filters.departmentId} onChange={(e) => set('departmentId', e.target.value)} aria-label="Department">
          <option value="">All departments</option>
          {departments.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
        </select>
        <select className="form-select w-auto" value={filters.months} onChange={(e) => set('months', Number(e.target.value))} aria-label="Period">
          {[3, 6, 12].map((m) => <option key={m} value={m}>Last {m} months</option>)}
        </select>
      </div>
      <Load state={state}>{(d) => (
        <>
          <div className="kpis">
            {d.kpis.map((k) => (
              <div key={k.key} className={`kpi ${k.met === null ? '' : k.met ? 'met' : 'missed'}`} title={k.definition}>
                <span>{k.label}</span>
                <strong>{k.basis ? `${k.value}${k.unit}` : '-'}</strong>
                <small>Target {k.direction === 'up' ? 'at least' : 'at most'} {k.target}{k.unit} | {k.met === null ? 'no data' : k.met ? 'met' : 'not met'} | n = {k.basis}</small>
              </div>
            ))}
          </div>
          <div className="grid two">
            <Card title="Assigned and completed by month"><Lines data={d.trend} lines={[['assigned', 'Assigned'], ['completed', 'Completed']]} /></Card>
            <Card title="On-time completion by month (%)"><Lines data={d.trend} lines={[['onTime', 'On time']]} percent /></Card>
            <Card title="Learning funnel (assignments made in the period)"><Bars data={d.funnel} bars={[['count', 'Assignments']]} horizontal /></Card>
            <Card title="Certificates expiring, next 12 months"><Bars data={d.expiry} bars={[['count', 'Certificates']]} /></Card>
          </div>
          <Card title="Competency heatmap: people meeting the requirement (%)">
            {d.heatmap.rows.length === 0 ? <Empty /> : (
              <div className="table-responsive">
                <table className="heat">
                  <thead><tr><th>Department</th>{d.heatmap.columns.map((c) => <th key={c}>{c}</th>)}</tr></thead>
                  <tbody>{d.heatmap.rows.map((row) => (
                    <tr key={row.department}><th>{row.department}</th>
                      {row.values.map((v, i) => (v ? <td key={d.heatmap.columns[i]} style={shade(v.percent)} title={`${v.people} people need this`}>{v.percent}</td> : <td key={d.heatmap.columns[i]} className="muted">-</td>))}
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            )}
          </Card>
          <Card title="Assessment difficulty (hardest first)">
            <DataTable rows={d.modules} pageSize={6} columns={[
              { title: 'Module', render: (m) => m.name },
              { title: 'First-attempt pass rate', render: (m) => (m.firstPassRate == null ? '-' : `${m.firstPassRate}%`) },
              { title: 'Average score', render: (m) => `${m.avgScore}%` },
              { title: 'Attempts', render: (m) => m.attempts },
            ]} />
          </Card>
          <Card title="Likely to be late">
            <p className="muted">A rule-based score from due date, progress and history. It is not a trained model.</p>
            <DataTable rows={d.risk.map((r) => ({ ...r, _id: r.id }))} search={(r) => `${r.employee} ${r.module}`} empty={<Empty title="No open training is at risk" />} columns={[
              { title: 'Employee', render: (r) => <Link to={`/app/employees/${r.userId}`}>{r.employee}</Link> },
              { title: 'Module', render: (r) => r.module },
              { title: 'Due', render: (r) => date(r.dueOn) },
              { title: 'Score', render: (r) => <span className={`tag ${r.score >= 70 ? 'bad' : 'warn'}`}>{r.score}</span> },
              { title: 'Why', render: (r) => r.reasons.join(', ') },
            ]} />
          </Card>
        </>
      )}</Load>
    </>
  );
}
