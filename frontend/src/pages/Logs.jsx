import { useMemo, useState } from 'react';
import { api, useLoad } from '../api.js';
import { fmtDate } from '../format.js';
import {
  Badge, DetailList, Empty, ErrorBanner, Loading, Modal, PageHeader,
} from '../components/ui.jsx';

function LogDetail({ id, onClose }) {
  const { data, loading, error } = useLoad(() => api.logs.get(id), [id]);
  return (
    <Modal title={`Integration log #${id}`} onClose={onClose}>
      {loading && <Loading />}
      <ErrorBanner message={error} />
      {data && (
        <>
          <DetailList items={[
            ['Order ID', `#${data.orderId}`],
            ['Source', data.sourceApplication],
            ['Destination', data.destinationApplication],
            ['Requested at', fmtDate(data.requestTimestamp)],
            ['Result', <Badge key="s" value={data.status} />],
          ]} />
          {data.errorMessage && (
            <div className="banner banner-bad"><span><b>Error:</b> {data.errorMessage}</span></div>
          )}
        </>
      )}
    </Modal>
  );
}

export default function Logs() {
  const { data, loading, error, reload } = useLoad(() => api.logs.list(), []);
  const [status, setStatus] = useState('ALL');
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState(null);

  const rows = useMemo(() => {
    const q = query.trim().replace('#', '');
    return (data || []).filter((l) =>
      (status === 'ALL' || l.status === status) && (!q || String(l.orderId).includes(q)));
  }, [data, status, query]);

  return (
    <>
      <PageHeader title="Integration logs" subtitle="Every attempt to send an order from the e-commerce system to the warehouse.">
        <button className="btn" onClick={reload} disabled={loading}>Refresh</button>
      </PageHeader>

      <div className="toolbar">
        <input className="search" type="search" placeholder="Filter by order ID" value={query}
          onChange={(e) => setQuery(e.target.value)} aria-label="Filter by order ID" />
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by result">
          <option value="ALL">All results</option>
          <option value="SUCCESS">Success</option>
          <option value="FAILED">Failed</option>
        </select>
      </div>

      <ErrorBanner message={error} onRetry={reload} />
      {loading && !data && <Loading text="Loading logs..." />}

      {data && (rows.length === 0 ? (
        <Empty title={data.length ? 'No logs match your filters' : 'No integration activity yet'}
          hint={data.length ? 'Clear the filters to see everything.' : 'Create an order and its warehouse call will be logged here.'} />
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Log</th><th>Order</th><th>Source</th><th>Destination</th><th>Timestamp</th>
                <th>Result</th><th>Error message</th><th />
              </tr>
            </thead>
            <tbody>
              {rows.map((l) => (
                <tr key={l.id}>
                  <td>#{l.id}</td>
                  <td>#{l.orderId}</td>
                  <td>{l.sourceApplication}</td>
                  <td>{l.destinationApplication}</td>
                  <td>{fmtDate(l.requestTimestamp)}</td>
                  <td><Badge value={l.status} /></td>
                  <td className="error-cell" title={l.errorMessage || ''}>{l.errorMessage || '-'}</td>
                  <td className="actions"><button className="btn btn-small" onClick={() => setOpenId(l.id)}>Details</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}

      {openId && <LogDetail id={openId} onClose={() => setOpenId(null)} />}
    </>
  );
}
