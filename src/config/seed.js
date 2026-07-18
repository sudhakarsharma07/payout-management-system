require('dotenv').config();
const connectDB = require('./db');
const User = require('../models/User');
const Sale = require('../models/Sale');
const Transaction = require('../models/Transaction');
const Withdrawal = require('../models/Withdrawal');

async function seed() {
  await connectDB();

  await Promise.all([
    User.deleteMany({}),
    Sale.deleteMany({}),
    Transaction.deleteMany({}),
    Withdrawal.deleteMany({})
  ]);

  const user = await User.create({ name: 'John Doe', email: 'john_doe@example.com' });

  // Matches the assignment's worked example: 3 pending sales of ₹40 each on brand_1
  await Sale.insertMany([
    { userId: user._id, brand: 'brand_1', earning: 40, status: 'pending' },
    { userId: user._id, brand: 'brand_1', earning: 40, status: 'pending' },
    { userId: user._id, brand: 'brand_1', earning: 40, status: 'pending' }
  ]);

  console.log('Seeded user:', user._id.toString());
  console.log('Next steps:');
  console.log('  1. POST /api/payouts/advance/run   -> pays 10% advance on all 3 sales');
  console.log('  2. POST /api/sales/:id/reconcile    -> reject one, approve two (per example)');
  console.log('  3. GET  /api/payouts/balance/' + user._id + '  -> should show ₹68 withdrawable');

  process.exit(0);
}

seed();
