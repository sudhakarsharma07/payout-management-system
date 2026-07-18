import { useEffect, useState, useCallback } from 'react';
import { api } from './api';
import BalanceStrip from './components/BalanceStrip.jsx';
import SalesFolio from './components/SalesFolio.jsx';
import WithdrawalFolio from './components/WithdrawalFolio.jsx';
import LedgerFolio from './components/LedgerFolio.jsx';
import Toast from './components/Toast.jsx';

export default function App() {
  const [users, setUsers] = useState([]);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');

  const [sales, setSales] = useState([]);
  const [balance, setBalance] = useState(null);
  const [ledger, setLedger] = useState([]);
  const [pendingWithdrawal, setPendingWithdrawal] = useState(null);

  const [toast, setToast] = useState({ message: '', type: 'success' });

  const notify = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast({ message: '', type }), 3500);
  };

  const loadUsers = useCallback(async () => {
    const list = await api.listUsers();
    setUsers(list);
    if (!selectedUserId && list.length) setSelectedUserId(list[0]._id);
  }, [selectedUserId]);

  const refreshUserData = useCallback(async (userId) => {
    if (!userId) {
      setSales([]);
      setBalance(null);
      setLedger([]);
      return;
    }
    const [salesList, bal, txns] = await Promise.all([
      api.listSales(userId),
      api.getBalance(userId),
      api.getLedger(userId)
    ]);
    setSales(salesList);
    setBalance(bal);
    setLedger(txns);
  }, []);

  useEffect(() => {
    loadUsers().catch((e) => notify(e.message, 'error'));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    refreshUserData(selectedUserId).catch((e) => notify(e.message, 'error'));
  }, [selectedUserId, refreshUserData]);

  const handleCreateUser = async (e) => {
    e.preventDefault();
    if (!newUserName || !newUserEmail) return;
    try {
      const user = await api.createUser({ name: newUserName, email: newUserEmail });
      setNewUserName('');
      setNewUserEmail('');
      await loadUsers();
      setSelectedUserId(user._id);
      notify(`User "${user.name}" created`);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleCreateSale = async (payload) => {
    try {
      await api.createSale({ ...payload, userId: selectedUserId });
      await refreshUserData(selectedUserId);
      notify('Sale logged as pending');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleReconcile = async (saleId, status) => {
    try {
      const result = await api.reconcileSale(saleId, status);
      await refreshUserData(selectedUserId);
      notify(
        `Sale ${status} — adjustment ₹${result.finalAdjustment.toFixed(2)}`,
        result.finalAdjustment < 0 ? 'error' : 'success'
      );
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleRunAdvance = async () => {
    try {
      const res = await api.runAdvanceJob();
      await refreshUserData(selectedUserId);
      notify(`Advance job processed ${res.processed} sale(s)`);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleWithdraw = async (amount) => {
    try {
      const withdrawal = await api.withdraw(selectedUserId, amount);
      setPendingWithdrawal(withdrawal);
      await refreshUserData(selectedUserId);
      notify('Withdrawal initiated — awaiting gateway outcome');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleComplete = async (id) => {
    try {
      await api.completeWithdrawal(id);
      setPendingWithdrawal(null);
      await refreshUserData(selectedUserId);
      notify('Withdrawal completed');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleFail = async (id, reason) => {
    try {
      await api.failWithdrawal(id, reason);
      setPendingWithdrawal(null);
      await refreshUserData(selectedUserId);
      notify('Withdrawal failed — amount credited back to balance', 'error');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const selectedUser = users.find((u) => u._id === selectedUserId);

  return (
    <div className="app">
      <div className="masthead">
        <div>
          <span className="kicker">Affiliate Payouts · Ledger No. 01</span>
          <h1>Payout Console</h1>
        </div>
        <div className="meta">{new Date().toDateString()}</div>
      </div>

      <div className="folio" style={{ marginBottom: 28 }}>
        <div className="folio-head">
          <h2>Account Holder</h2>
          <span className="folio-num">FOLIO 00</span>
        </div>
        <div className="folio-body">
          <div className="user-select-bar">
            <div className="field">
              <label>Select User</label>
              <select value={selectedUserId} onChange={(e) => setSelectedUserId(e.target.value)}>
                <option value="">— choose —</option>
                {users.map((u) => (
                  <option key={u._id} value={u._id}>
                    {u.name} ({u.email})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <form onSubmit={handleCreateUser} className="row">
            <div className="field">
              <label>New User Name</label>
              <input value={newUserName} onChange={(e) => setNewUserName(e.target.value)} placeholder="Jane Doe" />
            </div>
            <div className="field">
              <label>Email</label>
              <input
                value={newUserEmail}
                onChange={(e) => setNewUserEmail(e.target.value)}
                placeholder="jane@example.com"
              />
            </div>
            <div className="field" style={{ flex: '0 0 auto', alignSelf: 'flex-end' }}>
              <button type="submit">Add User</button>
            </div>
          </form>
        </div>
      </div>

      {selectedUser && <BalanceStrip balance={balance} />}

      <div className="grid grid-2">
        <SalesFolio
          sales={sales}
          selectedUser={selectedUser}
          onCreateSale={handleCreateSale}
          onReconcile={handleReconcile}
          folioNum="01"
        />
        <WithdrawalFolio
          selectedUser={selectedUser}
          balance={balance}
          onWithdraw={handleWithdraw}
          onRunAdvance={handleRunAdvance}
          folioNum="02"
        />
      </div>

      <div style={{ marginTop: 28 }}>
        <LedgerFolio
          ledger={ledger}
          pendingWithdrawal={pendingWithdrawal}
          onComplete={handleComplete}
          onFail={handleFail}
          folioNum="03"
        />
      </div>

      <Toast message={toast.message} type={toast.type} />
    </div>
  );
}
