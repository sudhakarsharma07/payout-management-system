const express = require('express');
const router = express.Router();
const PayoutService = require('../services/PayoutService');
const User = require('../models/User');
const Transaction = require('../models/Transaction');

// POST /api/payouts/advance/run - manually trigger the advance payout job
// (in production this is also triggered by the cron job in src/jobs/advancePayoutJob.js)
router.post('/advance/run', async (req, res) => {
  try {
    const results = await PayoutService.processAdvancePayouts();
    res.json({ processed: results.length, results });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/payouts/withdraw
router.post('/withdraw', async (req, res) => {
  try {
    const { userId, amount } = req.body;
    const withdrawal = await PayoutService.requestWithdrawal(userId, amount);
    res.status(201).json(withdrawal);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// POST /api/payouts/withdraw/:id/fail - simulate/receive a gateway failure webhook
router.post('/withdraw/:id/fail', async (req, res) => {
  try {
    const { reason } = req.body; // 'failed' | 'cancelled' | 'rejected'
    const withdrawal = await PayoutService.handleWithdrawalFailure(req.params.id, reason);
    res.json(withdrawal);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// POST /api/payouts/withdraw/:id/complete - mark withdrawal successful
router.post('/withdraw/:id/complete', async (req, res) => {
  try {
    const withdrawal = await PayoutService.markWithdrawalCompleted(req.params.id);
    res.json(withdrawal);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// GET /api/payouts/balance/:userId - check balances
router.get('/balance/:userId', async (req, res) => {
  const user = await User.findById(req.params.userId);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json({
    pendingBalance: user.pendingBalance,
    withdrawableBalance: user.withdrawableBalance,
    lastWithdrawalAt: user.lastWithdrawalAt
  });
});

// GET /api/payouts/ledger/:userId - full transaction history (audit trail)
router.get('/ledger/:userId', async (req, res) => {
  const txns = await Transaction.find({ userId: req.params.userId }).sort({ createdAt: -1 });
  res.json(txns);
});

module.exports = router;
