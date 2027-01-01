// One-off backfill: orders written before `status` existed have no stored
// value. They already read correctly (the model derives their stage from the
// lifecycle booleans), but without a stored value they cannot be queried by
// status. This writes the value the model would already report.
//
//   node scripts/backfillOrderStatus.js              (report only, changes nothing)
//   node scripts/backfillOrderStatus.js --yes        (apply)
//
// Report-only by default. Safe to re-run: only documents with no stored status
// are touched, and rejected/cancelled orders (which only exist with one) are
// never overwritten.
require('dotenv').config();
const mongoose = require('mongoose');
const logger = require('../utils/logger');

// Furthest stage wins, the same precedence as deriveOrderStatus. Each filter
// excludes the stages beyond it, so the groups are disjoint.
const GROUPS = [
  ['delivered', { deliveredStatus: true }],
  ['picked_up', { pickUpStatus: true, deliveredStatus: { $ne: true } }],
  [
    'accepted',
    {
      acceptedStatus: true,
      pickUpStatus: { $ne: true },
      deliveredStatus: { $ne: true },
    },
  ],
  [
    'pending',
    {
      acceptedStatus: { $ne: true },
      pickUpStatus: { $ne: true },
      deliveredStatus: { $ne: true },
    },
  ],
];

// Goes through the driver: the model's getter would report a value for rows
// that have none stored, hiding exactly the rows this looks for.
const backfill = async (db, { apply }) => {
  const orders = db.collection('Order');
  const result = {};
  // One group at a time, in order, so the counts stay disjoint and a partial
  // failure leaves whole groups done rather than an interleaved mix.
  await GROUPS.reduce(
    (chain, [status, filter]) =>
      chain.then(async () => {
        const missing = { ...filter, status: { $exists: false } };
        result[status] = await orders.countDocuments(missing);
        if (apply && result[status] > 0) {
          await orders.updateMany(missing, { $set: { status } });
        }
      }),
    Promise.resolve()
  );
  return result;
};

const main = async () => {
  const apply = process.argv.includes('--yes');
  await mongoose.connect(process.env.MONGO_URI);
  const counts = await backfill(mongoose.connection.db, { apply });
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  logger.info(
    `${apply ? 'Set' : 'Would set'} status on ${total} order(s): ${JSON.stringify(counts)}`
  );
  if (!apply) logger.info('Report only. Re-run with --yes to apply.');
  await mongoose.disconnect();
};

if (require.main === module) {
  main().catch((err) => {
    logger.error(`backfillOrderStatus failed: ${err.message}`);
    process.exit(1);
  });
}

module.exports = { backfill };
