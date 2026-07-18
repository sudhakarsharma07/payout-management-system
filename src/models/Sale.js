const mongoose = require('mongoose');
const { Schema } = mongoose;

const saleSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    brand: { type: String, required: true },
    earning: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
      index: true
    },
    // Idempotency guard: once true, the advance job will never touch this sale again,
    // even if the cron job runs multiple times or runs concurrently.
    advancePaid: { type: Boolean, default: false },
    advanceAmount: { type: Number, default: 0 },
    reconciledAt: { type: Date, default: null }
  },
  { timestamps: true }
);

// Compound index used by the advance-payout job's query
saleSchema.index({ status: 1, advancePaid: 1 });

module.exports = mongoose.model('Sale', saleSchema);
