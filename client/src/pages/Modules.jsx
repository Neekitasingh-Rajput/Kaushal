// Module list with status filter.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import useFetch from '../hooks/useFetch';
import Icon from '../components/Icon';
import { Badge, Card, DataTable, Load, PageHeader } from '../components/ui';
import { label } from '../utils/format';

export default function Modules() {
  const state = useFetch('/modules');
  const [status, setStatus] = useState('');
  return (
    <>
      <PageHeader title="Modules" subtitle="Draft, review, publish and archive training content."
        actions={<Link className="btn btn-primary" to="/app/modules/new"><Icon name="plus" /> New module</Link>} />
      <Card>
        <Load state={state}>{({ modules }) => (
          <DataTable rows={modules.filter((m) => !status || m.status === status)} search={(m) => `${m.code} ${m.title} ${m.category}`}
            filters={(
              <select className="form-select w-auto" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status">
                <option value="">All statuses</option>
                {['draft', 'review', 'published', 'archived'].map((s) => <option key={s} value={s}>{label(s)}</option>)}
              </select>
            )}
            columns={[
              { title: 'Module', render: (m) => <><Link to={`/app/modules/${m._id}`}>{m.title}</Link><small className="sub">{m.code}</small></> },
              { title: 'Category', render: (m) => m.category || '-' },
              { title: 'Version', render: (m) => m.version },
              { title: 'Author', render: (m) => m.ownerId?.name },
              { title: 'Status', render: (m) => <><Badge value={m.status} />{m.status === 'published' && m.draftState && <small className="sub">new version in {m.draftState}</small>}</> },
            ]} />
        )}</Load>
      </Card>
    </>
  );
}
