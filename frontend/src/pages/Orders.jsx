import { useEffect, useMemo, useState } from 'react';
import { ApiError, api, useLoad } from '../api.js';
import { fmtDate, fmtMoney } from '../format.js';
import {
  Badge, DetailList, Empty, ErrorBanner, Field, Loading, Modal, PageHeader, Stepper, useToast,
} from '../components/ui.jsx';

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const EMPTY = { customerName: '', customerEmail: '', productName: '', quantity: '1', unitPrice: '' };

function validate(f) {
  const e = {};
  if (!f.customerName.trim()) e.customerName = 'Customer name is required';
  if (!f.customerEmail.trim()) e.customerEmail = 'Customer email is required';
  else if (!EMAIL_RE.test(f.customerEmail.trim())) e.customerEmail = 'Enter a valid email address';
  if (!f.productName.trim()) e.productName = 'Product name is required';
  const qty = Number(f.quantity);
  if (f.quantity === '' || !Number.isInteger(qty)) e.quantity = 'Quantity must be a whole number';
  else if (qty <= 0) e.quantity = 'Quantity must be greater than zero';
  else if (qty > 10000) e.quantity = 'Quantity must be at most 10000';
  const price = Number(f.unitPrice);
  if (f.unitPrice === '' || Number.isNaN(price)) e.unitPrice = 'Unit price is required';
  else if (price < 0) e.unitPrice = 'Unit price must not be negative';
  return e;
}

function OrderForm({ initial, submitLabel, onSubmit, onCancel }) {
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const total = Number(form.quantity) * Number(form.unitPrice);

  async function submit(e) {
    e.preventDefault();
    const found = validate(form);
    setErrors(found);
    setFormError('');
    if (Object.keys(found).length) return;

    setBusy(true);
    try {
      await onSubmit({
        customerName: form.customerName.trim(),
        customerEmail: form.customerEmail.trim(),
        productName: form.productName.trim(),
        quantity: Number(form.quantity),
        unitPrice: Number(form.unitPrice),
      });
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.fieldErrors).length) setErrors(err.fieldErrors);
      setFormError(err.message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="form">
      <ErrorBanner message={formError} />
      <div className="form-grid">
        <Field label="Customer name" error={errors.customerName}>
          <input value={form.customerName} onChange={set('customerName')} maxLength={100} autoFocus />
        </Field>
        <Field label="Customer email" error={errors.customerEmail}>
          <input type="email" value={form.customerEmail} onChange={set('customerEmail')} maxLength={150} />
        </Field>
        <Field label="Product name" error={errors.productName}>
          <input value={form.productName} onChange={set('productName')} maxLength={150} />
        </Field>
        <Field label="Quantity" error={errors.quantity}>
          <input type="number" min="1" step="1" value={form.quantity} onChange={set('quantity')} />
        </Field>
        <Field label="Unit price" error={errors.unitPrice}>
          <input type="number" min="0" step="0.01" value={form.unitPrice} onChange={set('unitPrice')} />
        </Field>
        <div className="total-preview">
          <span>Total amount</span>
          <strong>{Number.isFinite(total) && form.unitPrice !== '' ? fmtMoney(total) : '-'}</strong>
        </div>
      </div>
      <div className="form-actions">
        <button type="button" className="btn" onClick={onCancel} disabled={busy}>Cancel</button>
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Saving...' : submitLabel}</button>
      </div>
    </form>
  );
}

function OrderDetail({ order, onClose, onChanged, onEdit }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');
  const [warehouse, setWarehouse] = useState(null);

  // Show where the order is in the warehouse, if it has been delivered there.
  useEffect(() => {
    setWarehouse(null);
    if (order.integrationStatus !== 'SUCCESS') return;
    api.warehouse.track(order.id).then(setWarehouse).catch(() => setWarehouse(null));
  }, [order.id, order.integrationStatus, order.status]);

  async function run(action, successMessage) {
    setBusy(true);
    setError('');
    try {
      const result = await action();
      toast(successMessage(result));
      await onChanged();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  }

  const placed = order.status === 'PLACED';

  return (
    <Modal title={`Order #${order.id}`} onClose={onClose} wide>
      <ErrorBanner message={error} />
      <DetailList items={[
        ['Customer', order.customerName],
        ['Email', order.customerEmail],
        ['Product', order.productName],
        ['Quantity', order.quantity],
        ['Unit price', fmtMoney(order.unitPrice)],
        ['Total amount', <strong key="t">{fmtMoney(order.totalAmount)}</strong>],
        ['Order date', fmtDate(order.orderDate)],
        ['Order status', <Badge key="s" value={order.status} />],
        ['Warehouse sync', <Badge key="i" value={order.integrationStatus} />],
      ]} />

      {order.integrationError && (
        <div className="banner banner-bad"><span><b>Integration error:</b> {order.integrationError}</span></div>
      )}

      {warehouse && (
        <div className="subsection">
          <h3>Warehouse tracking <span className="muted">{warehouse.warehouseOrderId}</span></h3>
          <Stepper current={warehouse.status} cancelled={warehouse.cancelled} />
        </div>
      )}

      <div className="form-actions">
        {placed && order.integrationStatus !== 'SUCCESS' && (
          <button className="btn" disabled={busy}
            onClick={() => run(() => api.orders.sync(order.id), (o) => o.integrationStatus === 'SUCCESS' ? 'Order sent to the warehouse' : 'Retry finished, sync is still failing')}>
            Retry sync
          </button>
        )}
        {placed && <button className="btn" disabled={busy} onClick={() => onEdit(order)}>Edit</button>}
        {placed && !confirming && (
          <button className="btn btn-danger" disabled={busy} onClick={() => setConfirming(true)}>Cancel order</button>
        )}
        {placed && confirming && (
          <>
            <button className="btn" disabled={busy} onClick={() => setConfirming(false)}>Keep order</button>
            <button className="btn btn-danger-solid" disabled={busy}
              onClick={() => run(() => api.orders.cancel(order.id), () => `Order #${order.id} cancelled`)}>
              Confirm cancel
            </button>
          </>
        )}
      </div>
    </Modal>
  );
}

export default function Orders() {
  const toast = useToast();
  const { data, loading, error, reload } = useLoad(() => api.orders.list(), []);
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState(null);
  const [selectedId, setSelectedId] = useState(null);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return data || [];
    return (data || []).filter((o) =>
      [o.id, o.customerName, o.customerEmail, o.productName, o.status, o.integrationStatus]
        .join(' ').toLowerCase().includes(q));
  }, [data, query]);

  const selected = data?.find((o) => o.id === selectedId) || null;

  async function createOrder(payload) {
    const created = await api.orders.create(payload);
    setCreating(false);
    await reload();
    if (created.integrationStatus === 'SUCCESS') toast(`Order #${created.id} created and sent to the warehouse`);
    else toast(`Order #${created.id} saved, but the warehouse sync failed. Open it to retry.`, 'bad');
  }

  async function updateOrder(payload) {
    await api.orders.update(editing.id, payload);
    setEditing(null);
    await reload();
    toast(`Order #${editing.id} updated`);
  }

  return (
    <>
      <PageHeader title="Orders" subtitle="Customer orders in the e-commerce system.">
        <button className="btn btn-primary" onClick={() => setCreating(true)}>Create order</button>
      </PageHeader>

      <div className="toolbar">
        <input className="search" type="search" placeholder="Search by customer, product, email, ID or status"
          value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search orders" />
        <button className="btn" onClick={reload} disabled={loading}>Refresh</button>
      </div>

      <ErrorBanner message={error} onRetry={reload} />
      {loading && !data && <Loading text="Loading orders..." />}

      {data && (rows.length === 0 ? (
        <Empty title={data.length ? 'No orders match your search' : 'No orders yet'}
          hint={data.length ? 'Try a different search term.' : 'Use Create order to place the first one.'} />
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ID</th><th>Customer</th><th>Product</th><th className="num">Qty</th>
                <th className="num">Total</th><th>Date</th><th>Status</th><th>Warehouse sync</th><th />
              </tr>
            </thead>
            <tbody>
              {rows.map((o) => (
                <tr key={o.id}>
                  <td>#{o.id}</td>
                  <td>{o.customerName}<div className="sub">{o.customerEmail}</div></td>
                  <td>{o.productName}</td>
                  <td className="num">{o.quantity}</td>
                  <td className="num">{fmtMoney(o.totalAmount)}</td>
                  <td>{fmtDate(o.orderDate)}</td>
                  <td><Badge value={o.status} /></td>
                  <td><Badge value={o.integrationStatus} /></td>
                  <td className="actions"><button className="btn btn-small" onClick={() => setSelectedId(o.id)}>View</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}

      {creating && (
        <Modal title="Create order" onClose={() => setCreating(false)}>
          <OrderForm initial={EMPTY} submitLabel="Create order" onSubmit={createOrder} onCancel={() => setCreating(false)} />
        </Modal>
      )}

      {editing && (
        <Modal title={`Edit order #${editing.id}`} onClose={() => setEditing(null)}>
          <OrderForm
            initial={{ customerName: editing.customerName, customerEmail: editing.customerEmail,
              productName: editing.productName, quantity: String(editing.quantity), unitPrice: String(editing.unitPrice) }}
            submitLabel="Save changes" onSubmit={updateOrder} onCancel={() => setEditing(null)} />
        </Modal>
      )}

      {selected && !editing && (
        <OrderDetail order={selected} onClose={() => setSelectedId(null)} onChanged={reload}
          onEdit={(o) => setEditing(o)} />
      )}
    </>
  );
}
