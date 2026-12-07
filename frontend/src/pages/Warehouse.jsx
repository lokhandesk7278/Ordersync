import { useMemo, useState } from 'react';
import { api, useLoad } from '../api.js';
import { fmtDate, fmtMoney } from '../format.js';
import {
  Badge, DetailList, Empty, ErrorBanner, Loading, Modal, PageHeader, STAGES, Stepper, useToast,
} from '../components/ui.jsx';

function WarehouseDetail({ order, onClose, onAdvance, busy, error }) {
  return (
    <Modal title={`${order.warehouseOrderId}`} onClose={onClose} wide>
      <ErrorBanner message={error} />
      <Stepper current={order.status} cancelled={order.cancelled} />
      {order.cancelled && (
        <div className="banner banner-warn"><span>The customer cancelled this order. It can no longer move through the warehouse.</span></div>
      )}
      <DetailList items={[
        ['E-commerce order ID', `#${order.externalOrderId}`],
        ['Customer', order.customerName],
        ['Email', order.customerEmail],
        ['Product', order.productName],
        ['Quantity', order.quantity],
        ['Total amount', fmtMoney(order.totalAmount)],
        ['Current status', <Badge key="s" value={order.status} />],
        ['Received', fmtDate(order.receivedAt)],
        ['Last update', fmtDate(order.updatedAt)],
      ]} />
      {order.nextStatus && !order.cancelled && (
        <div className="form-actions">
          <button className="btn btn-primary" disabled={busy} onClick={() => onAdvance(order)}>
            {busy ? 'Updating...' : `Mark as ${order.nextStatus.toLowerCase()}`}
          </button>
        </div>
      )}
    </Modal>
  );
}

export default function Warehouse() {
  const toast = useToast();
  const { data, loading, error, reload } = useLoad(() => api.warehouse.list(), []);
  const [query, setQuery] = useState('');
  const [stage, setStage] = useState('ALL');
  const [trackId, setTrackId] = useState('');
  const [trackError, setTrackError] = useState('');
  const [tracking, setTracking] = useState(false);
  const [open, setOpen] = useState(null);       // the warehouse order shown in the modal
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data || []).filter((w) => {
      if (stage !== 'ALL' && w.status !== stage) return false;
      if (!q) return true;
      return [w.warehouseOrderId, w.externalOrderId, w.customerName, w.productName]
        .join(' ').toLowerCase().includes(q);
    });
  }, [data, query, stage]);

  async function advance(order) {
    setBusy(true);
    setActionError('');
    try {
      const updated = await api.warehouse.updateStatus(order.id, order.nextStatus);
      toast(`${updated.warehouseOrderId} is now ${updated.status.toLowerCase()}`);
      setOpen((current) => (current && current.id === updated.id ? updated : current));
      await reload();
    } catch (e) {
      setActionError(e.message);
      toast(e.message, 'bad');
    } finally {
      setBusy(false);
    }
  }

  async function track(e) {
    e.preventDefault();
    setTrackError('');
    if (!/^\d+$/.test(trackId.trim()) || Number(trackId) <= 0) {
      setTrackError('Enter the numeric e-commerce order ID, for example 1');
      return;
    }
    setTracking(true);
    try {
      setActionError('');
      setOpen(await api.warehouse.track(trackId.trim()));
    } catch (err) {
      setTrackError(err.message);
    } finally {
      setTracking(false);
    }
  }

  return (
    <>
      <PageHeader title="Warehouse" subtitle="Orders received from the e-commerce system and their processing status.">
        <button className="btn" onClick={reload} disabled={loading}>Refresh</button>
      </PageHeader>

      <form className="card track" onSubmit={track} noValidate>
        <div>
          <h2>Track an order</h2>
          <p className="card-sub">Use the original e-commerce order ID.</p>
        </div>
        <div className="track-input">
          <input inputMode="numeric" placeholder="E-commerce order ID" value={trackId}
            onChange={(e) => setTrackId(e.target.value)} aria-label="E-commerce order ID" />
          <button className="btn btn-primary" disabled={tracking}>{tracking ? 'Searching...' : 'Track order'}</button>
        </div>
        {trackError && <span className="field-error">{trackError}</span>}
      </form>

      <div className="toolbar">
        <input className="search" type="search" placeholder="Search by warehouse ID, order ID, customer or product"
          value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search warehouse orders" />
        <select value={stage} onChange={(e) => setStage(e.target.value)} aria-label="Filter by status">
          <option value="ALL">All statuses</option>
          {STAGES.map((s) => <option key={s} value={s}>{s.charAt(0) + s.slice(1).toLowerCase()}</option>)}
        </select>
      </div>

      <ErrorBanner message={error} onRetry={reload} />
      {loading && !data && <Loading text="Loading warehouse orders..." />}

      {data && (rows.length === 0 ? (
        <Empty title={data.length ? 'No warehouse orders match your filters' : 'No warehouse orders yet'}
          hint={data.length ? 'Clear the search or status filter.' : 'Orders appear here after the e-commerce system sends them.'} />
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Warehouse ID</th><th>Order</th><th>Customer</th><th>Product</th>
                <th className="num">Qty</th><th>Received</th><th>Status</th><th />
              </tr>
            </thead>
            <tbody>
              {rows.map((w) => (
                <tr key={w.id}>
                  <td>{w.warehouseOrderId}</td>
                  <td>#{w.externalOrderId}</td>
                  <td>{w.customerName}</td>
                  <td>{w.productName}</td>
                  <td className="num">{w.quantity}</td>
                  <td>{fmtDate(w.receivedAt)}</td>
                  <td>
                    <Badge value={w.status} />
                    {w.cancelled && <> <Badge value="CANCELLED" /></>}
                  </td>
                  <td className="actions">
                    <button className="btn btn-small" onClick={() => { setActionError(''); setOpen(w); }}>Details</button>
                    {w.nextStatus && !w.cancelled && (
                      <button className="btn btn-small btn-primary" disabled={busy} onClick={() => advance(w)}>
                        Mark {w.nextStatus.toLowerCase()}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}

      {open && (
        <WarehouseDetail order={open} onClose={() => setOpen(null)} onAdvance={advance} busy={busy} error={actionError} />
      )}
    </>
  );
}
