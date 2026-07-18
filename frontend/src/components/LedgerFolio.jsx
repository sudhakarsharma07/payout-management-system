export default function LedgerFolio({ ledger, pendingWithdrawal, onComplete, onFail, folioNum }) {
  return (
    <div className="folio">
      <div className="folio-head">
        <h2>Transaction Ledger</h2>
        <span className="folio-num">FOLIO {folioNum}</span>
      </div>
      <div className="folio-body">
        {pendingWithdrawal && (
          <div
            style={{
              border: '1px dashed var(--brass)',
              padding: '12px 14px',
              marginBottom: 18,
              background: 'rgba(138,109,59,0.06)'
            }}
          >
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 12, marginBottom: 8 }}>
              Withdrawal <strong>₹{pendingWithdrawal.amount.toFixed(2)}</strong> initiated —
              simulate the payment gateway outcome:
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="credit" onClick={() => onComplete(pendingWithdrawal._id)}>
                Mark Completed
              </button>
              <button className="debit" onClick={() => onFail(pendingWithdrawal._id, 'failed')}>
                Simulate Failure (credit back)
              </button>
            </div>
          </div>
        )}

        {ledger.length === 0 ? (
          <div className="empty-state">No transactions yet.</div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Type</th>
                <th>Note</th>
                <th className="amount">Amount</th>
                <th>When</th>
              </tr>
            </thead>
            <tbody>
              {ledger.map((t) => (
                <tr key={t._id}>
                  <td style={{ fontSize: 11 }}>{t.type.replace(/_/g, ' ')}</td>
                  <td className="helper-text" style={{ maxWidth: 220 }}>{t.note}</td>
                  <td className={`amount ${t.amount >= 0 ? 'credit' : 'debit'}`}>
                    {t.amount >= 0 ? '+' : ''}
                    ₹{Number(t.amount).toFixed(2)}
                  </td>
                  <td style={{ fontSize: 11 }}>{new Date(t.createdAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
