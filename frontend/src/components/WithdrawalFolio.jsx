import { useState } from 'react';

export default function WithdrawalFolio({ selectedUser, balance, onWithdraw, onRunAdvance, folioNum }) {
  const [amount, setAmount] = useState('');

  const submit = (e) => {
    e.preventDefault();
    if (!amount) return;
    onWithdraw(Number(amount));
    setAmount('');
  };

  return (
    <div className="folio">
      <div className="folio-head">
        <h2>Payout Desk</h2>
        <span className="folio-num">FOLIO {folioNum}</span>
      </div>
      <div className="folio-body">
        <div style={{ marginBottom: 20 }}>
          <button className="secondary" onClick={onRunAdvance} style={{ width: '100%' }}>
            Run Advance Payout Job (10% of all pending sales)
          </button>
          <p className="helper-text">
            Idempotent — safe to click repeatedly. Sales that already received an advance are skipped.
          </p>
        </div>

        <form onSubmit={submit}>
          <div className="field">
            <label>Withdraw Amount (₹)</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder={balance ? `Up to ₹${balance.withdrawableBalance.toFixed(2)}` : '0.00'}
              disabled={!selectedUser}
            />
          </div>
          <button type="submit" className="credit" disabled={!selectedUser}>
            Request Withdrawal
          </button>
        </form>
        <p className="helper-text">Limited to one withdrawal per user every 24 hours.</p>
      </div>
    </div>
  );
}
