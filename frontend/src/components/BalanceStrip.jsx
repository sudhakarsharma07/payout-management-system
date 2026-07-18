export default function BalanceStrip({ balance }) {
  if (!balance) return null;
  return (
    <div className="balance-strip">
      <div className="balance-cell">
        <span className="label">Pending Balance</span>
        <span className="value">₹{Number(balance.pendingBalance).toFixed(2)}</span>
      </div>
      <div className="balance-cell">
        <span className="label">Withdrawable</span>
        <span className="value" style={{ color: 'var(--credit)' }}>
          ₹{Number(balance.withdrawableBalance).toFixed(2)}
        </span>
      </div>
      <div className="balance-cell">
        <span className="label">Last Withdrawal</span>
        <span className="value" style={{ fontSize: '15px' }}>
          {balance.lastWithdrawalAt
            ? new Date(balance.lastWithdrawalAt).toLocaleString()
            : '— never —'}
        </span>
      </div>
    </div>
  );
}
