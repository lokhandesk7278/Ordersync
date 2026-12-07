import { useCallback, useEffect, useState } from 'react';

// Empty in development (Vite proxies /api). Set VITE_API_BASE_URL for a deployed build.
const BASE = import.meta.env.VITE_API_BASE_URL || '';

export class ApiError extends Error {
  constructor(message, status, fieldErrors) {
    super(message);
    this.status = status;
    this.fieldErrors = fieldErrors || {};
  }
}

async function request(path, { method = 'GET', body } = {}) {
  let res;
  try {
    res = await fetch(BASE + path, {
      method,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('Cannot reach the OrderSync backend. Start it on port 8080 and try again.', 0);
  }

  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }

  if (!res.ok) {
    const fallback =
      res.status >= 500 && !data
        ? 'The backend is not responding. Check that it is running on port 8080.'
        : `Request failed (HTTP ${res.status}).`;
    throw new ApiError(data?.message || fallback, res.status, data?.fieldErrors);
  }
  return data;
}

export const api = {
  stats: () => request('/api/dashboard/stats'),
  orders: {
    list: () => request('/api/orders'),
    create: (payload) => request('/api/orders', { method: 'POST', body: payload }),
    update: (id, payload) => request(`/api/orders/${id}`, { method: 'PUT', body: payload }),
    cancel: (id) => request(`/api/orders/${id}/cancel`, { method: 'PATCH' }),
    sync: (id) => request(`/api/orders/${id}/sync`, { method: 'POST' }),
  },
  warehouse: {
    list: () => request('/api/warehouse/orders'),
    updateStatus: (id, status) =>
      request(`/api/warehouse/orders/${id}/status`, { method: 'PATCH', body: { status } }),
    track: (orderId) => request(`/api/warehouse/orders/track/${orderId}`),
  },
  logs: {
    list: () => request('/api/integration/logs'),
    get: (id) => request(`/api/integration/logs/${id}`),
  },
};

/** Runs an async loader on mount and exposes { data, loading, error, reload }. */
export function useLoad(loader, deps = []) {
  const [state, setState] = useState({ data: null, loading: true, error: null });

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const data = await loader();
      setState({ data, loading: false, error: null });
    } catch (e) {
      setState((s) => ({ data: s.data, loading: false, error: e.message }));
    }
  }, deps);

  useEffect(() => {
    load();
  }, [load]);

  return { ...state, reload: load };
}
