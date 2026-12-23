// Recharts wrappers shared by the dashboard and analytics pages.
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Empty } from '../../components/ui';

const COLORS = ['#4f46e5', '#d97706', '#0d9488', '#e11d48'];

/** bars: [dataKey, legend text][]. `horizontal` puts category names on the left. */
export default function Bars({ data, bars, horizontal, stacked, percent, height = 260 }) {
  if (!data.length) return <Empty title="No data to chart" />;
  const category = { type: 'category', dataKey: 'name', tick: { fontSize: 12 } };
  const number = { type: 'number', tick: { fontSize: 12 }, allowDecimals: false, ...(percent && { domain: [0, 100], unit: '%' }) };
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout={horizontal ? 'vertical' : 'horizontal'} margin={{ top: 8, right: 12, left: 0 }}>
        <CartesianGrid stroke="#eceef1" vertical={Boolean(horizontal)} horizontal={!horizontal} />
        <XAxis {...(horizontal ? number : category)} />
        <YAxis {...(horizontal ? { ...category, width: 160 } : number)} />
        <Tooltip cursor={{ fill: 'rgba(79,70,229,.06)' }} />
        {bars.length > 1 && <Legend />}
        {bars.map(([key, name], i) => (
          <Bar key={key} dataKey={key} name={name} fill={COLORS[i]} stackId={stacked ? 'a' : undefined} radius={stacked ? 0 : 4} maxBarSize={38} isAnimationActive={false}>
          </Bar>
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Trend lines. lines: [dataKey, legend text][]. Months with no value leave a gap. */
export function Lines({ data, lines, percent, height = 260 }) {
  if (!data.length) return <Empty title="No data to chart" />;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 16, left: 0 }}>
        <CartesianGrid stroke="#eceef1" vertical={false} />
        <XAxis dataKey="name" tick={{ fontSize: 12 }} />
        <YAxis tick={{ fontSize: 12 }} allowDecimals={false} {...(percent && { domain: [0, 100], unit: '%' })} />
        <Tooltip />
        {lines.length > 1 && <Legend />}
        {lines.map(([key, name], i) => <Line key={key} dataKey={key} name={name} stroke={COLORS[i]} strokeWidth={2} dot={{ r: 3 }} isAnimationActive={false} />)}
      </LineChart>
    </ResponsiveContainer>
  );
}
