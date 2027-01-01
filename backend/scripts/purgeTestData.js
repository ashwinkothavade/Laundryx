// Removes the accounts created by `npm run verify`, and everything that hangs
// off them.
//
// Why this exists: a delivered order is a financial record, so the API (rightly)
// refuses to delete it, and refuses to delete a user who has orders. A verify
// run that delivers and rates an order therefore cannot clean up through the
// API, and used to leave two accounts behind every time. These are test
// fixtures, not financial records, so they are removed directly, with guards
// so this can never reach a real user's data.
//
// Goes through the driver rather than the models: it must work on whatever is
// actually on disk, and it must not run any model hooks.

// The exact names verify gives its accounts. Anything else is refused.
const TEST_USERNAME = /^vf_(cust|laund|rival)_[a-z0-9]+$/;

const refuse = (message) => {
  const err = new Error(`purgeTestData refused: ${message}`);
  err.refused = true;
  throw err;
};

// Counts what belongs to these accounts, and deletes it when `apply` is true.
// Throws, deleting nothing, if any id is not a verify account or if any order
// connects a verify account to somebody else.
const purgeTestAccounts = async (db, userIds, { apply }) => {
  const users = await db
    .collection('User')
    .find({ _id: { $in: userIds } })
    .project({ username: 1 })
    .toArray();
  const foreign = users.filter((u) => !TEST_USERNAME.test(u.username));
  if (foreign.length) {
    refuse(
      `not a verify account: ${foreign.map((u) => u.username).join(', ')}`
    );
  }
  const ids = users.map((u) => u._id);

  const orders = await db
    .collection('Order')
    .find({ $or: [{ user: { $in: ids } }, { launderer: { $in: ids } }] })
    .project({ user: 1, launderer: 1 })
    .toArray();
  // A real customer could order from a verify launderer while it is approved.
  // Deleting that order would delete a real financial record.
  const idSet = new Set(ids.map(String));
  const shared = orders.filter(
    (o) => !idSet.has(String(o.user)) || !idSet.has(String(o.launderer))
  );
  if (shared.length) {
    refuse(
      `${shared.length} order(s) connect a verify account to someone else`
    );
  }
  const orderIds = orders.map((o) => o._id);

  // Children first, so a failure part-way never leaves an order or review
  // pointing at a user that is already gone.
  const plan = [
    [
      'Review',
      {
        $or: [
          { order: { $in: orderIds } },
          { student: { $in: ids } },
          { launderer: { $in: ids } },
        ],
      },
    ],
    [
      'Notification',
      {
        $or: [
          { user: { $in: ids } },
          { student: { $in: ids } },
          { launderer: { $in: ids } },
        ],
      },
    ],
    [
      'Feedback',
      { $or: [{ student: { $in: ids } }, { launderer: { $in: ids } }] },
    ],
    ['CatalogItem', { launderer: { $in: ids } }],
    ['Order', { _id: { $in: orderIds } }],
    ['User', { _id: { $in: ids } }],
  ];

  const counts = {};
  await plan.reduce(
    (chain, [name, filter]) =>
      chain.then(async () => {
        const collection = db.collection(name);
        counts[name] = await collection.countDocuments(filter);
        if (apply && counts[name] > 0) await collection.deleteMany(filter);
      }),
    Promise.resolve()
  );
  return counts;
};

// Every verify account on this database, for cleaning up after earlier runs.
const findTestAccountIds = async (db) =>
  (
    await db
      .collection('User')
      .find({ username: { $regex: TEST_USERNAME } })
      .project({ _id: 1 })
      .toArray()
  ).map((u) => u._id);

module.exports = { TEST_USERNAME, purgeTestAccounts, findTestAccountIds };
