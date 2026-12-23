// Small building blocks used by every page.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from './Icon';
import { label, LEVELS } from '../utils/format';

/** Page title with breadcrumbs. `crumbs` is a list of [text, link] pairs before the current page. */
export function PageHeader({ title, subtitle, crumbs = [], actions }) {
  useEffect(() => { document.title = `${title} - Kaushal`; }, [title]);
  return (
    <header className="page-header">
      <div>
        <nav aria-label="Breadcrumb" className="crumbs">
          <Link to="/app"><Icon name="home" size={14} /> Home</Link>
          {crumbs.map(([text, to]) => (
            <span key={text}><Icon name="chevron" size={12} /><Link to={to}>{text}</Link></span>
          ))}
          <span><Icon name="chevron" size={12} /><span aria-current="page">{title}</span></span>
        </nav>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {actions && <div className="actions">{actions}</div>}
    </header>
  );
}

export const Card = ({ title, action, children, className = '' }) => (
  <section className={`panel ${className}`}>
    {title && <div className="panel-head"><h2>{title}</h2>{action}</div>}
    {children}
  </section>
);

export const Stat = ({ icon, label: text, value, hint, tone = 'teal', to }) => {
  const body = (
    <>
      <span className={`stat-icon ${tone}`}><Icon name={icon} size={20} /></span>
      <span><span className="stat-value">{value}</span><span className="stat-label">{text}</span>{hint && <small>{hint}</small>}</span>
    </>
  );
  return to ? <Link className="stat" to={to}>{body}</Link> : <div className="stat">{body}</div>;
};

const TONES = {
  good: ['completed', 'competent', 'approved', 'passed', 'published', 'active', 'qualified'],
  bad: ['expired', 'failed', 'competency gap', 'rejected', 'overdue', 'inactive', 'locked'],
  warn: ['training required', 'revalidation due', 'awaiting verification', 'awaiting_review', 'pending_review', 'pending', 'review', 'submitted', 'returned'],
  info: ['in progress', 'in_progress', 'assigned'],
};

export const Badge = ({ value }) => {
  const key = String(value).toLowerCase();
  const tone = Object.keys(TONES).find((t) => TONES[t].includes(key)) || 'neutral';
  return <span className={`tag ${tone}`}>{label(value)}</span>;
};

export const ProgressBar = ({ value }) => (
  <div className="bar" role="progressbar" aria-valuenow={value} aria-valuemin="0" aria-valuemax="100">
    <span style={{ width: `${value}%` }} /><em>{value}%</em>
  </div>
);

/** Four segments: filled = verified level, outlined = still required. */
export const Level = ({ level, required = 0 }) => (
  <span className="level" title={`Level ${level}: ${LEVELS[level]}${required ? `, required ${required}` : ''}`}>
    {[1, 2, 3, 4].map((n) => <i key={n} className={n <= level ? 'on' : n <= required ? 'need' : ''} />)}
    <b>{level}{required ? ` / ${required}` : ''}</b>
  </span>
);

export const Empty = ({ title = 'Nothing here yet', children }) => (
  <div className="empty"><Icon name="inbox" size={34} /><strong>{title}</strong>{children && <p>{children}</p>}</div>
);

/** Renders loading and error states, then the page content. */
export function Load({ state, children }) {
  if (state.loading) return <div className="empty"><div className="spinner-border text-secondary" role="status" /><p>Loading</p></div>;
  if (state.error) {
    return (
      <div className="empty error"><Icon name="alert" size={34} /><strong>{state.error}</strong>
        <button className="btn btn-outline-secondary btn-sm" onClick={state.reload}>Try again</button>
      </div>
    );
  }
  return children(state.data);
}

/** Searchable, paginated table. `columns` = [{ title, render(row) }]. `search(row)` returns the searchable text. */
export function DataTable({ columns, rows, search, filters, pageSize = 10, empty }) {
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const shown = search && query ? rows.filter((r) => search(r).toLowerCase().includes(query.toLowerCase())) : rows;
  const pages = Math.max(1, Math.ceil(shown.length / pageSize));
  const current = Math.min(page, pages);
  return (
    <>
      {(search || filters) && (
        <div className="toolbar">
          {search && (
            <label className="search"><Icon name="search" />
              <input value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} placeholder="Search" aria-label="Search" />
            </label>
          )}
          {filters}
        </div>
      )}
      {shown.length === 0 ? (empty || <Empty title="No matching records" />) : (
        <div className="table-responsive">
          <table className="table align-middle">
            <thead><tr>{columns.map((c) => <th key={c.title}>{c.title}</th>)}</tr></thead>
            <tbody>
              {shown.slice((current - 1) * pageSize, current * pageSize).map((row, i) => (
                <tr key={row._id || row.competencyId || i}>{columns.map((c) => <td key={c.title}>{c.render(row)}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {pages > 1 && (
        <div className="pager">
          <span>Page {current} of {pages} ({shown.length} records)</span>
          <button className="btn btn-sm btn-outline-secondary" disabled={current === 1} onClick={() => setPage(current - 1)}>Previous</button>
          <button className="btn btn-sm btn-outline-secondary" disabled={current === pages} onClick={() => setPage(current + 1)}>Next</button>
        </div>
      )}
    </>
  );
}

export function Modal({ title, onClose, children, wide }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`dialog ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="panel-head"><h2>{title}</h2><button className="icon-button" onClick={onClose} aria-label="Close"><Icon name="close" /></button></div>
        {children}
      </div>
    </div>
  );
}
