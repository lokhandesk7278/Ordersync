import { createContext, useCallback, useContext, useEffect, useState } from 'react';

export const STAGES = ['RECEIVED', 'PROCESSING', 'PACKED', 'SHIPPED', 'DELIVERED'];

const BADGE_TONE = {
  RECEIVED: 'info',
  PROCESSING: 'warn',
  PACKED: 'violet',
  SHIPPED: 'primary',
  DELIVERED: 'ok',
  PLACED: 'info',
  CANCELLED: 'muted',
  PENDING: 'muted',
  SUCCESS: 'ok',
  FAILED: 'bad',
};

export function Badge({ value, label }) {
  return <span className={`badge badge-${BADGE_TONE[value] || 'muted'}`}>{label || value}</span>;
}

export function Loading({ text = 'Loading...' }) {
  return (
    <div className="loading" role="status">
      <span className="spinner" aria-hidden="true" />
      {text}
    </div>
  );
}

export function ErrorBanner({ message, onRetry }) {
  if (!message) return null;
  return (
    <div className="banner banner-bad" role="alert">
      <span>{message}</span>
      {onRetry && (
        <button className="btn btn-small" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

export function Empty({ title, hint }) {
  return (
    <div className="empty">
      <strong>{title}</strong>
      {hint && <span>{hint}</span>}
    </div>
  );
}

export function PageHeader({ title, subtitle, children }) {
  return (
    <header className="page-header">
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      <div className="page-actions">{children}</div>
    </header>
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
      <div className={`modal${wide ? ' modal-wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            &times;
          </button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

export function Field({ label, error, children }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
      {error && <span className="field-error">{error}</span>}
    </label>
  );
}

/** Horizontal progress through the five warehouse stages. */
export function Stepper({ current, cancelled }) {
  const index = STAGES.indexOf(current);
  return (
    <ol className={`stepper${cancelled ? ' stepper-cancelled' : ''}`}>
      {STAGES.map((stage, i) => (
        <li key={stage} className={i < index ? 'done' : i === index ? 'current' : ''}>
          <span className="step-dot" />
          <span className="step-name">{stage.charAt(0) + stage.slice(1).toLowerCase()}</span>
        </li>
      ))}
    </ol>
  );
}

export function DetailList({ items }) {
  return (
    <dl className="detail-list">
      {items.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

// ---- Toasts ---------------------------------------------------------------
const ToastContext = createContext(() => {});
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const push = useCallback((message, tone = 'ok') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, message, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500);
  }, []);

  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.tone}`}>
            {t.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
