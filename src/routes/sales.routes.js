const express = require('express');
const router = express.Router();
const Sale = require('../models/Sale');
const PayoutService = require('../services/PayoutService');

// POST /api/sales - create a new sale (defaults to 'pending')
router.post('/', async (req, res) => {
  try {
    const { userId, brand, earning } = req.body;
    if (!userId || !brand || earning == null) {
      return res.status(400).json({ error: 'userId, brand, earning are required' });
    }
    const sale = await Sale.create({ userId, brand, earning });
    res.status(201).json(sale);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// GET /api/sales?userId=... - list sales, optionally filtered by user
router.get('/', async (req, res) => {
  const filter = {};
  if (req.query.userId) filter.userId = req.query.userId;
  if (req.query.status) filter.status = req.query.status;
  const sales = await Sale.find(filter).sort({ createdAt: -1 });
  res.json(sales);
});

// POST /api/sales/:id/reconcile - admin reconciles a sale
router.post('/:id/reconcile', async (req, res) => {
  try {
    const { status } = req.body; // 'approved' | 'rejected'
    const result = await PayoutService.reconcileSale(req.params.id, status);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

module.exports = router;
