const mongoose = require('mongoose');
const { Schema } = mongoose;

const userSchema = new Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    // Denormalized balances for fast reads. Source of truth is the Transaction ledger;
    // these are kept in sync on every ledger write (see PayoutService).
    pendingBalance: { type: Number, default: 0 }, // sum of earnings still awaiting reconciliation
    withdrawableBalance: { type: Number, default: 0 },
    lastWithdrawalAt: { type: Date, default: null }
  },
  { timestamps: true }
);

module.exports = mongoose.model('User', userSchema);
