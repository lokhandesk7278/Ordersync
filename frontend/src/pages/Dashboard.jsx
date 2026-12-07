import { api, useLoad } from '../api.js';
import { ErrorBanner, Loading, PageHeader, STAGES } from '../components/ui.jsx';

const STAGE_COLOR = {
  RECEIVED: 'var(--info)',
  PROCESSING: 'var(--warn)',
  PACKED: 'var(--violet)',
  SHIPPED: 'var(--primary)',
  DELIVERED: 'var(--ok)',
};

function Stat({ label, value, note, tone }) {
  return (
    <div className={`stat${tone ? ` stat-${tone}` : ''}`}>
      <span className="stat-label">{label}</span>
      <span className="stat-value">{value}</span>
      {note && <span className="stat-note">{note}</span>}
    </div>
  );
}

function Pipeline({ counts }) {
  const max = Math.max(1, ...STAGES.map((s) => counts[s] || 0));
  return (
    <div className="pipeline">
      {STAGES.map((stage) => {
        const n = counts[stage] || 0;
        return (
          <div className="pipeline-row" key={stage}>
            <span className="pipeline-name">{stage.charAt(0) + stage.slice(1).toLowerCase()}</span>
            <div className="pipeline-track">
              <div className="pipeline-bar" style={{ width: `${(n / max) * 100}%`, background: STAGE_COLOR[stage] }} />
            </div>
            <span className="pipeline-count">{n}</span>
          </div>
        );
      })}
    </div>
  );
}

function Donut({ success, failed }) {
  const total = success + failed;
  const r = 44;
  const c = 2 * Math.PI * r;
  const okLen = total ? (success / total) * c : 0;
  const badLen = total ? (failed / total) * c : 0;
  return (
    <div className="donut-wrap">
      <svg viewBox="0 0 120 120" className="donut" role="img" aria-label={`${success} successful and ${failed} failed integrations`}>
        <circle cx="60" cy="60" r={r} fill="none" stroke="var(--line)" strokeWidth="14" />
        {total > 0 && (
          <>
            <circle cx="60" cy="60" r={r} fill="none" stroke="var(--ok)" strokeWidth="14"
              strokeDasharray={`${okLen} ${c - okLen}`} transform="rotate(-90 60 60)" />
            <circle cx="60" cy="60" r={r} fill="none" stroke="var(--bad)" strokeWidth="14"
              strokeDasharray={`${badLen} ${c - badLen}`} strokeDashoffset={-okLen} transform="rotate(-90 60 60)" />
          </>
        )}
        <text x="60" y="58" textAnchor="middle" className="donut-total">{total}</text>
        <text x="60" y="74" textAnchor="middle" className="donut-caption">attempts</text>
      </svg>
      <ul className="legend">
        <li><span className="swatch" style={{ background: 'var(--ok)' }} />Successful <b>{success}</b></li>
        <li><span className="swatch" style={{ background: 'var(--bad)' }} />Failed <b>{failed}</b></li>
      </ul>
    </div>
  );
}

export default function Dashboard() {
  const { data, loading, error, reload } = useLoad(() => api.stats(), []);
  const w = data?.warehouseByStatus || {};

  return (
    <>
      <PageHeader title="Dashboard" subtitle="Live counts from the e-commerce, warehouse and integration databases.">
        <button className="btn" onClick={reload} disabled={loading}>Refresh</button>
      </PageHeader>

      <ErrorBanner message={error} onRetry={reload} />
      {loading && !data && <Loading text="Loading dashboard..." />}

      {data && (
        <>
          <section className="stats">
            <Stat label="Total orders" value={data.totalOrders} note={`${data.cancelledOrders} cancelled`} />
            <Stat label="Received" value={w.RECEIVED ?? 0} note="Waiting in warehouse" tone="info" />
            <Stat label="Processing" value={w.PROCESSING ?? 0} note="Being picked" tone="warn" />
            <Stat label="Delivered" value={w.DELIVERED ?? 0} note="Completed" tone="ok" />
            <Stat label="Integrations succeeded" value={data.integrationSuccess} tone="ok" />
            <Stat label="Integrations failed" value={data.integrationFailed} tone="bad" />
          </section>

          <section className="grid-2">
            <div className="card">
              <h2>Warehouse pipeline</h2>
              <p className="card-sub">{data.warehouseTotal} orders in the warehouse, by stage</p>
              <Pipeline counts={w} />
            </div>
            <div className="card">
              <h2>Integration results</h2>
              <p className="card-sub">E-commerce to warehouse calls</p>
              <Donut success={data.integrationSuccess} failed={data.integrationFailed} />
            </div>
          </section>
        </>
      )}
    </>
  );
}
