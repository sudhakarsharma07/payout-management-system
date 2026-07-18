const Sale = require('../models/Sale');
const User = require('../models/User');
const Transaction = require('../models/Transaction');
const Withdrawal = require('../models/Withdrawal');

const ADVANCE_PERCENT = 0.10;
const WITHDRAWAL_COOLDOWN_HOURS = 24;

class PayoutService {
  /**
   * Advance Payout Job
   * Finds all pending sales that have NOT yet received an advance and pays 10%.
   * Idempotent: uses an atomic findOneAndUpdate so re-running this job (cron retry,
   * duplicate trigger, concurrent workers) can never double-pay the same sale.
   */
  async processAdvancePayouts() {
    const eligibleSales = await Sale.find({ status: 'pending', advancePaid: false });
    const results = [];

    for (const sale of eligibleSales) {
      const advance = round2(sale.earning * ADVANCE_PERCENT);

      // Atomic guard: only succeeds if advancePaid is still false at write time.
      const locked = await Sale.findOneAndUpdate(
        { _id: sale._id, advancePaid: false },
        { $set: { advancePaid: true, advanceAmount: advance } },
        { new: true }
      );
      if (!locked) continue; // another process already paid this sale

      await Transaction.create({
        userId: sale.userId,
        saleId: sale._id,
        type: 'ADVANCE_PAYOUT',
        amount: advance,
        note: `10% advance on earning ₹${sale.earning}`
      });

      await User.findByIdAndUpdate(sale.userId, {
        $inc: { withdrawableBalance: advance, pendingBalance: sale.earning }
      });

      results.push({ saleId: sale._id, advance });
    }

    return results;
  }

  /**
   * Reconciliation
   * Moves a sale from 'pending' to 'approved'/'rejected' and settles the difference
   * between full earning and whatever advance was already paid.
   */
  async reconcileSale(saleId, newStatus) {
    if (!['approved', 'rejected'].includes(newStatus)) {
      throw new Error("newStatus must be 'approved' or 'rejected'");
    }

    const sale = await Sale.findById(saleId);
    if (!sale) throw new Error('Sale not found');
    if (sale.status !== 'pending') throw new Error('Sale already reconciled');

    let finalAdjustment;
    if (newStatus === 'approved') {
      // Full earning minus whatever was already advanced
      finalAdjustment = round2(sale.earning - sale.advanceAmount);
    } else {
      // Rejected: claw back whatever advance was paid (0 if none was paid)
      finalAdjustment = round2(-sale.advanceAmount);
    }

    sale.status = newStatus;
    sale.reconciledAt = new Date();
    await sale.save();

    await Transaction.create({
      userId: sale.userId,
      saleId: sale._id,
      type: 'FINAL_SETTLEMENT',
      amount: finalAdjustment,
      note: `Sale ${newStatus}: earning ₹${sale.earning}, advance ₹${sale.advanceAmount}`
    });

    await User.findByIdAndUpdate(sale.userId, {
      $inc: {
        withdrawableBalance: finalAdjustment,
        pendingBalance: -sale.earning
      }
    });

    return { saleId: sale._id, status: newStatus, finalAdjustment };
  }

  /**
   * Withdrawal request
   * Enforces the 24-hour cooldown and sufficient-balance checks.
   */
  async requestWithdrawal(userId, amount) {
    if (amount <= 0) throw new Error('Amount must be positive');

    const user = await User.findById(userId);
    if (!user) throw new Error('User not found');

    if (user.lastWithdrawalAt) {
      const hoursSince = (Date.now() - user.lastWithdrawalAt.getTime()) / 3600000;
      if (hoursSince < WITHDRAWAL_COOLDOWN_HOURS) {
        const hoursLeft = (WITHDRAWAL_COOLDOWN_HOURS - hoursSince).toFixed(1);
        throw new Error(`Withdrawal allowed once per 24 hours. Try again in ${hoursLeft}h`);
      }
    }

    if (amount > user.withdrawableBalance) {
      throw new Error('Insufficient withdrawable balance');
    }

    const withdrawal = await Withdrawal.create({ userId, amount, status: 'initiated' });

    await User.findByIdAndUpdate(userId, {
      $inc: { withdrawableBalance: -amount },
      $set: { lastWithdrawalAt: new Date() }
    });

    await Transaction.create({
      userId,
      withdrawalId: withdrawal._id,
      type: 'WITHDRAWAL',
      amount: -amount,
      note: 'Withdrawal initiated'
    });

    // In a real system: call payment gateway here (async) and later
    // call markWithdrawalCompleted() or handleWithdrawalFailure() via webhook.
    return withdrawal;
  }

  async markWithdrawalCompleted(withdrawalId) {
    const withdrawal = await Withdrawal.findById(withdrawalId);
    if (!withdrawal) throw new Error('Withdrawal not found');
    withdrawal.status = 'completed';
    await withdrawal.save();
    return withdrawal;
  }

  /**
   * Question 2: Failed Payout Recovery
   * If a withdrawal that was already deducted from the balance later fails/cancels/
   * gets rejected (e.g. bank transfer bounced), credit the amount back so the user
   * can attempt withdrawal again.
   */
  async handleWithdrawalFailure(withdrawalId, reason = 'failed') {
    if (!['failed', 'cancelled', 'rejected'].includes(reason)) {
      throw new Error("reason must be 'failed', 'cancelled', or 'rejected'");
    }

    const withdrawal = await Withdrawal.findById(withdrawalId);
    if (!withdrawal) throw new Error('Withdrawal not found');
    if (withdrawal.status !== 'initiated') {
      throw new Error('Only an initiated withdrawal can be marked as failed');
    }

    withdrawal.status = reason;
    withdrawal.failureReason = reason;
    await withdrawal.save();

    await User.findByIdAndUpdate(withdrawal.userId, {
      $inc: { withdrawableBalance: withdrawal.amount }
      // Note: we deliberately do NOT reset lastWithdrawalAt here — that's a separate
      // design decision (see README) — the 24h cooldown still applies from the
      // original attempt to prevent retry-spam abuse.
    });

    await Transaction.create({
      userId: withdrawal.userId,
      withdrawalId: withdrawal._id,
      type: 'WITHDRAWAL_REVERSAL',
      amount: withdrawal.amount,
      note: `Withdrawal ${reason}, amount credited back`
    });

    return withdrawal;
  }
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

module.exports = new PayoutService();
