import { useState } from 'react';

export default function SalesFolio({ sales, selectedUser, onCreateSale, onReconcile, folioNum }) {
  const [brand, setBrand] = useState('brand_1');
  const [earning, setEarning] = useState('');

  const submit = (e) => {
    e.preventDefault();
    if (!earning) return;
    onCreateSale({ brand, earning: Number(earning) });
    setEarning('');
  };

  return (
    <div className="folio">
      <div className="folio-head">
        <h2>Sales Register</h2>
        <span className="folio-num">FOLIO {folioNum}</span>
      </div>
      <div className="folio-body">
        <form onSubmit={submit} className="row" style={{ marginBottom: 18 }}>
          <div className="field">
            <label>Brand</label>
            <select value={brand} onChange={(e) => setBrand(e.target.value)}>
              <option value="brand_1">brand_1</option>
              <option value="brand_2">brand_2</option>
              <option value="brand_3">brand_3</option>
            </select>
          </div>
          <div className="field">
            <label>Earning (₹)</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={earning}
              onChange={(e) => setEarning(e.target.value)}
              placeholder="40"
            />
          </div>
          <div className="field" style={{ flex: '0 0 auto', alignSelf: 'flex-end' }}>
            <button type="submit" disabled={!selectedUser}>Log Sale</button>
          </div>
        </form>

        {sales.length === 0 ? (
          <div className="empty-state">No sales entered for this user yet.</div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Brand</th>
                <th className="amount">Earning</th>
                <th className="amount">Advance</th>
                <th>Status</th>
                <th>Reconcile</th>
              </tr>
            </thead>
            <tbody>
              {sales.map((s) => (
                <tr key={s._id}>
                  <td>{s.brand}</td>
                  <td className="amount">₹{Number(s.earning).toFixed(2)}</td>
                  <td className="amount">
                    {s.advancePaid ? `₹${Number(s.advanceAmount).toFixed(2)}` : '—'}
                  </td>
                  <td>
                    <span className={`status-pill status-${s.status}`}>{s.status}</span>
                  </td>
                  <td>
                    {s.status === 'pending' ? (
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button className="credit" onClick={() => onReconcile(s._id, 'approved')}>
                          Approve
                        </button>
                        <button className="debit" onClick={() => onReconcile(s._id, 'rejected')}>
                          Reject
                        </button>
                      </div>
                    ) : (
                      <span className="helper-text">settled</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
