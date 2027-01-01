const mongoose = require('mongoose');
const {
  purgeTestAccounts,
  findTestAccountIds,
} = require('../scripts/purgeTestData');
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

const ITEM = { clothingType: 'Shirt', washType: 'Wash', price: 10 };
const db = () => mongoose.connection.db;
const count = (name, filter = {}) =>
  db().collection(name).countDocuments(filter);

const rename = (username, to) =>
  models.User.updateOne({ username }, { username: to });

// A launderer and a customer that look like verify's, with a delivered order,
// a review, a notification and a catalog item between them.
const verifyPair = async () => {
  await seedSettings();
  const launderer = await makeLaunderer({ approved: true });
  await addCatalogItem(launderer.cookie, ITEM);
  const student = await makeStudent();
  const created = await request(app)
    .post('/student/createorder')
    .set('Cookie', student.cookie)
    .send(orderBody(launderer.username, ITEM, 1));
  const orderId = created.body.order._id;
  await models.Order.updateOne(
    { _id: orderId },
    { acceptedStatus: true, pickUpStatus: true, deliveredStatus: true }
  );
  const lUser = await models.User.findOne({ username: launderer.username });
  const sUser = await models.User.findOne({ username: student.username });
  await db()
    .collection('Review')
    .insertOne({
      launderer: lUser._id,
      student: sUser._id,
      order: new mongoose.Types.ObjectId(orderId),
      rating: 5,
    });
  await db()
    .collection('Notification')
    .insertOne({ user: lUser._id, student: sUser._id, launderer: lUser._id });
  await rename(launderer.username, `vf_laund_${launderer.username}`);
  await rename(student.username, `vf_cust_${student.username}`);
  return { lUser, sUser, orderId };
};

describe('purgeTestAccounts', () => {
  test('a report-only run counts everything and deletes nothing', async () => {
    const { lUser, sUser } = await verifyPair();
    const counts = await purgeTestAccounts(db(), [lUser._id, sUser._id], {
      apply: false,
    });
    expect(counts).toEqual({
      Review: 1,
      Notification: 1,
      Feedback: 0,
      CatalogItem: 1,
      Order: 1,
      User: 2,
    });
    expect(await count('User')).toBe(2);
    expect(await count('Order')).toBe(1);
  });

  test('applying removes the delivered order, its review and both accounts', async () => {
    const { lUser, sUser } = await verifyPair();
    await purgeTestAccounts(db(), [lUser._id, sUser._id], { apply: true });
    expect(await count('User')).toBe(0);
    expect(await count('Order')).toBe(0);
    expect(await count('Review')).toBe(0);
    expect(await count('Notification')).toBe(0);
    expect(await count('CatalogItem')).toBe(0);
  });

  test('leaves other users and their orders alone', async () => {
    const { lUser, sUser } = await verifyPair();
    const bystander = await makeStudent();
    const other = await makeLaunderer({ approved: true });
    await purgeTestAccounts(db(), [lUser._id, sUser._id], { apply: true });
    expect(await count('User')).toBe(2);
    expect(
      await count('User', {
        username: { $in: [bystander.username, other.username] },
      })
    ).toBe(2);
  });

  test('refuses an account that is not a verify account, deleting nothing', async () => {
    const { lUser } = await verifyPair();
    const real = await makeStudent();
    const realUser = await models.User.findOne({ username: real.username });
    await expect(
      purgeTestAccounts(db(), [lUser._id, realUser._id], { apply: true })
    ).rejects.toThrow(/not a verify account/);
    expect(await count('User')).toBe(3);
    expect(await count('Order')).toBe(1);
  });

  test('refuses when a real customer ordered from a verify launderer', async () => {
    const { lUser, sUser } = await verifyPair();
    const real = await makeStudent();
    const realUser = await models.User.findOne({ username: real.username });
    await db().collection('Order').insertOne({
      user: realUser._id,
      launderer: lUser._id,
      orderTotal: 99,
      paid: true,
    });
    await expect(
      purgeTestAccounts(db(), [lUser._id, sUser._id], { apply: true })
    ).rejects.toThrow(/connect a verify account to someone else/);
    expect(await count('Order')).toBe(2);
    expect(await count('User')).toBe(3);
  });
});

describe('findTestAccountIds', () => {
  test('matches verify names exactly, not lookalikes', async () => {
    await verifyPair();
    const real = await makeStudent();
    await rename(real.username, 'vf_customer_lookalike');
    const ids = await findTestAccountIds(db());
    expect(ids).toHaveLength(2);
  });
});
