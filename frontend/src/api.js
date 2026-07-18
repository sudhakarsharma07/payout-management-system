const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

async function request(path, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  // Users
  listUsers: () => request('/users'),
  createUser: (payload) => request('/users', { method: 'POST', body: JSON.stringify(payload) }),

  // Sales
  listSales: (userId) => request(`/sales${userId ? `?userId=${userId}` : ''}`),
  createSale: (payload) => request('/sales', { method: 'POST', body: JSON.stringify(payload) }),
  reconcileSale: (id, status) =>
    request(`/sales/${id}/reconcile`, { method: 'POST', body: JSON.stringify({ status }) }),

  // Payouts
  runAdvanceJob: () => request('/payouts/advance/run', { method: 'POST' }),
  getBalance: (userId) => request(`/payouts/balance/${userId}`),
  getLedger: (userId) => request(`/payouts/ledger/${userId}`),
  withdraw: (userId, amount) =>
    request('/payouts/withdraw', { method: 'POST', body: JSON.stringify({ userId, amount }) }),
  completeWithdrawal: (id) => request(`/payouts/withdraw/${id}/complete`, { method: 'POST' }),
  failWithdrawal: (id, reason) =>
    request(`/payouts/withdraw/${id}/fail`, { method: 'POST', body: JSON.stringify({ reason }) })
};
