const cron = require('node-cron');
const PayoutService = require('../services/PayoutService');

// Runs every hour. Safe to run repeatedly/concurrently — PayoutService.processAdvancePayouts()
// is idempotent (see the advancePaid guard + atomic findOneAndUpdate in Sale.js).
function startAdvancePayoutJob() {
  cron.schedule('0 * * * *', async () => {
    try {
      const results = await PayoutService.processAdvancePayouts();
      console.log(`[advance-payout-job] processed ${results.length} sale(s)`);
    } catch (err) {
      console.error('[advance-payout-job] error:', err.message);
    }
  });
}

module.exports = startAdvancePayoutJob;
