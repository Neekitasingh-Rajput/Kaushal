// Web analytics: traffic, engagement and the path from the home page into the app.
import { useState } from 'react';
import useFetch from '../hooks/useFetch';
import { Card, DataTable, Load, PageHeader } from '../components/ui';
import { label } from '../utils/format';
import Bars, { Lines } from './dashboards/Charts';
import { ExportLink } from './Intelligence';

const METRICS = [
  ['views', 'Page views', 'Pages opened'],
  ['sessions', 'Sessions', 'Visits from one browser tab'],
  ['users', 'Signed-in users', 'Different people who used the app'],
  ['pagesPerSession', 'Pages per session', 'Average depth of a visit'],
  ['bounceRate', 'Bounce rate (%)', 'Visits that saw only one page'],
  ['avgMinutes', 'Average visit (min)', 'First to last page view, visits with 2 or more'],
];

export default function WebAnalytics() {
  const [days, setDays] = useState(30);
  const state = useFetch(`/analytics/web?days=${days}`);
  return (
    <>
      <PageHeader title="Site usage" subtitle="How the site is used. Collected by Kaushal itself: no third-party trackers, no IP addresses."
        actions={<ExportLink dataset="web">Events (CSV)</ExportLink>} />
      <div className="filters">
        <select className="form-select w-auto" value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="Period">
          {[7, 30, 90].map((d) => <option key={d} value={d}>Last {d} days</option>)}
        </select>
      </div>
      <Load state={state}>{(d) => (
        <>
          <div className="kpis">
            {METRICS.map(([key, title, help]) => <div key={key} className="kpi"><span>{title}</span><strong>{d.totals[key]}</strong><small>{help}</small></div>)}
          </div>
          <Card title="Traffic by day"><Lines data={d.daily} lines={[['views', 'Page views'], ['sessions', 'Sessions']]} /></Card>
          <div className="grid two">
            <Card title="Visitor journey (sessions)"><Bars data={d.funnel} bars={[['count', 'Sessions']]} horizontal /></Card>
            <Card title="Device (sessions)"><Bars data={d.devices.map((x) => ({ ...x, name: label(x.name) }))} bars={[['sessions', 'Sessions']]} /></Card>
            <Card title="Page views by role"><Bars data={d.roles.map((x) => ({ ...x, name: label(x.name) }))} bars={[['views', 'Page views']]} horizontal /></Card>
            <Card title="Most viewed pages">
              <DataTable rows={d.pages.map((p) => ({ ...p, _id: p.name }))} columns={[
                { title: 'Page', render: (p) => p.name },
                { title: 'Views', render: (p) => p.views },
                { title: 'Sessions', render: (p) => p.sessions },
              ]} />
            </Card>
          </div>
        </>
      )}</Load>
    </>
  );
}
