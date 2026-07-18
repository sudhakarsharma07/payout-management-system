const mongoose = require('mongoose');
const { Schema } = mongoose;

// Immutable audit ledger. Every balance-affecting event is recorded here.
// Balances on the User doc are a derived cache; this collection is the source of truth
// and can be used to rebuild/reconcile a user's balance at any time.
const transactionSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    saleId: { type: Schema.Types.ObjectId, ref: 'Sale', default: null },
    withdrawalId: { type: Schema.Types.ObjectId, ref: 'Withdrawal', default: null },
    type: {
      type: String,
      enum: ['ADVANCE_PAYOUT', 'FINAL_SETTLEMENT', 'WITHDRAWAL', 'WITHDRAWAL_REVERSAL'],
      required: true
    },
    amount: { type: Number, required: true }, // signed: positive = credit, negative = debit
    note: { type: String, default: '' }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Transaction', transactionSchema);
