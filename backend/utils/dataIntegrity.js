const mongoose = require('mongoose');

// Read-only audit of the references that every order list depends on.
//
// Order.launderer / Order.user are ObjectIds, and every list is a query on
// them. An order still holding the old username string (written before the
// launderer-by-id change) or pointing at a deleted user matches no query, so
// it silently vanishes from the launderer's queue while still being counted
// elsewhere. This surfaces that instead of leaving it to be noticed as
// "my page shows fewer orders than it should".
//
// Goes through the driver, not the models: the models cast, and the whole
// point is to see what is actually stored.
const countOrphans = async (db, field) => {
  const [row] = await db
    .collection('Order')
    .aggregate([
      { $match: { [field]: { $type: 'objectId' } } },
      {
        $lookup: {
          from: 'User',
          localField: field,
          foreignField: '_id',
          as: 'found',
        },
      },
      { $match: { found: { $size: 0 } } },
      { $count: 'n' },
    ])
    .toArray();
  return row ? row.n : 0;
};

const checkOrderRefs = async () => {
  const { db } = mongoose.connection;
  const orders = db.collection('Order');
  const [
    total,
    legacyLauderer,
    legacyUser,
    orphanLauderer,
    orphanUser,
    wrongRoleAgg,
  ] = await Promise.all([
    orders.countDocuments(),
    orders.countDocuments({ launderer: { $type: 'string' } }),
    orders.countDocuments({ user: { $type: 'string' } }),
    countOrphans(db, 'launderer'),
    countOrphans(db, 'user'),
    orders
      .aggregate([
        { $match: { launderer: { $type: 'objectId' } } },
        {
          $lookup: {
            from: 'User',
            localField: 'launderer',
            foreignField: '_id',
            as: 'u',
          },
        },
        {
          $match: { 'u.0': { $exists: true }, 'u.role': { $ne: 'launderer' } },
        },
        { $count: 'n' },
      ])
      .toArray(),
  ]);
  const notALauderer = wrongRoleAgg[0] ? wrongRoleAgg[0].n : 0;

  const problems = {
    legacyLaundererRefs: legacyLauderer,
    legacyUserRefs: legacyUser,
    ordersWithMissingLauderer: orphanLauderer,
    ordersWithMissingUser: orphanUser,
    ordersAssignedToNonLauderer: notALauderer,
  };
  const ok = Object.values(problems).every((n) => n === 0);
  return {
    ok,
    totalOrders: total,
    problems,
    fix: ok
      ? null
      : 'Run `npm run migrate:launderer-refs -- --dry-run`, then without ' +
        '--dry-run, from the backend directory.',
  };
};

module.exports = { checkOrderRefs };
