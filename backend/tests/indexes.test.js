const mongoose = require('mongoose');
const Notification = require('../models/notificationModel');
const Review = require('../models/reviewModel');
const {
  app,
  request,
  makeStudent,
  makeLaunderer,
  seedSettings,
  addCatalogItem,
  orderBody,
  models,
} = require('./helpers');

// Which plan did the server pick? IXSCAN means it used an index; COLLSCAN
// means it read every document in the collection.
const planFor = async (filter, sort) => {
  let q = models.Order.find(filter);
  if (sort) q = q.sort(sort);
  const explained = await q.explain('queryPlanner');
  const plan = JSON.stringify(explained.queryPlanner.winningPlan);
  return {
    scan: plan.includes('"IXSCAN"') ? 'IXSCAN' : 'COLLSCAN',
    index: (plan.match(/"indexName":"([^"]+)"/) || ['', null])[1],
  };
};

describe('The hot order queries use an index', () => {
  let student;

  beforeEach(async () => {
    await models.Order.syncIndexes();
    await seedSettings();
    const launderer = await makeLaunderer();
    student = await makeStudent();
    const item = { clothingType: 'Shirt', washType: 'Wash', price: 20 };
    await addCatalogItem(launderer.cookie, item);
    await request(app)
      .post('/student/createorder')
      .set('Cookie', student.cookie)
      .send(orderBody(launderer.username, item));
  });

  test('GET /student/orders — { user }', async () => {
    const user = await models.User.findOne({ username: student.username });
    const { scan } = await planFor({ user: user._id });
    expect(scan).toBe('IXSCAN');
  });

  test("a student's list, newest first — { user } sorted, no in-memory sort", async () => {
    const user = await models.User.findOne({ username: student.username });
    const { scan, index } = await planFor(
      { user: user._id },
      { createdAt: -1 }
    );
    expect(scan).toBe('IXSCAN');
    expect(index).toBe('user_1_createdAt_-1');
  });

  test("the admin's status filter, newest first — { status } sorted", async () => {
    const { scan, index } = await planFor(
      { status: 'rejected' },
      { createdAt: -1 }
    );
    expect(scan).toBe('IXSCAN');
    expect(index).toBe('status_1_createdAt_-1');
  });

  test('scoped launderer history — { user, launderer }', async () => {
    const user = await models.User.findOne({ username: student.username });
    const laundererId = new mongoose.Types.ObjectId();
    const { scan } = await planFor({ user: user._id, launderer: laundererId });
    expect(scan).toBe('IXSCAN');
  });

  test("a launderer's queue, newest first — { launderer } sorted", async () => {
    const { scan } = await planFor(
      { launderer: new mongoose.Types.ObjectId() },
      { createdAt: -1 }
    );
    expect(scan).toBe('IXSCAN');
  });

  test('payment lookup — { razorpayOrderId }', async () => {
    const { scan } = await planFor({ razorpayOrderId: 'order_x' });
    expect(scan).toBe('IXSCAN');
  });
});

// Index names for a collection, after syncing the schema's indexes.
const indexKeys = async (model) => {
  await model.syncIndexes();
  const indexes = await model.collection.indexes();
  return indexes.map((i) => JSON.stringify(i.key));
};

describe('Indexes for inbox, admin list and per-student lookups', () => {
  test('Notification is indexed by recipient, newest first', async () => {
    const keys = await indexKeys(Notification);
    expect(keys).toContain('{"student":1,"createdAt":-1}');
    expect(keys).toContain('{"launderer":1,"createdAt":-1}');
  });

  test('the admin order list sort { createdAt: -1 } uses an index', async () => {
    await models.Order.syncIndexes();
    const { scan } = await planFor({}, { createdAt: -1 });
    expect(scan).toBe('IXSCAN');
  });

  test('Review is indexed by student', async () => {
    const keys = await indexKeys(Review);
    expect(keys).toContain('{"student":1}');
  });
});
