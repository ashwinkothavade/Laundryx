const mongoose = require('mongoose');
const {
  app,
  request,
  makeAdmin,
  makeStudent,
  makeLaunderer,
  models,
  orderBody,
  seedSettings,
  addCatalogItem,
} = require('./helpers');

// An order the model would refuse to cast, as an old record looks on disk.
const insertRaw = (fields) =>
  mongoose.connection.db.collection('Order').insertOne({
    items: [],
    pickupDate: 'x',
    pickupTime: 'x',
    deliveryDate: 'x',
    deliveryTime: 'x',
    pickupAddress: 'H1',
    deliveryAddress: 'H3',
    ...fields,
  });

describe('Order reference integrity', () => {
  test('a clean database reports ok', async () => {
    const admin = await makeAdmin();
    const res = await request(app)
      .get('/admin/integrity')
      .set('Cookie', admin.cookie);
    expect(res.status).toBe(200);
    expect(res.body.integrity.ok).toBe(true);
  });

  test('flags legacy username refs, orphans and non-launderer targets', async () => {
    const admin = await makeAdmin();
    const student = await models.User.findOne({ role: 'admin' });
    const launderer = await makeLaunderer();
    const customer = await makeStudent();
    const customerDoc = await models.User.findOne({
      username: customer.username,
    });

    await insertRaw({ user: student._id, launderer: launderer.username });
    await insertRaw({
      user: student._id,
      launderer: new mongoose.Types.ObjectId(),
    });
    await insertRaw({ user: student._id, launderer: customerDoc._id });

    const res = await request(app)
      .get('/admin/integrity')
      .set('Cookie', admin.cookie);
    const { ok, problems, fix } = res.body.integrity;
    expect(ok).toBe(false);
    expect(problems.legacyLaundererRefs).toBe(1);
    expect(problems.ordersWithMissingLauderer).toBe(1);
    expect(problems.ordersAssignedToNonLauderer).toBe(1);
    expect(fix).toMatch(/migrate:launderer-refs/);
  });

  test('only admins may run the check', async () => {
    const student = await makeStudent();
    const res = await request(app)
      .get('/admin/integrity')
      .set('Cookie', student.cookie);
    expect(res.status).toBe(403);
  });
});

describe('Admin cannot orphan orders', () => {
  const placeOrder = async () => {
    await seedSettings();
    const admin = await makeAdmin();
    const launderer = await makeLaunderer();
    const item = { clothingType: 'Shirt', washType: 'Wash', price: 10 };
    await addCatalogItem(launderer.cookie, item);
    const student = await makeStudent();
    const res = await request(app)
      .post('/student/createorder')
      .set('Cookie', student.cookie)
      .send(orderBody(launderer.username, item));
    expect(res.status).toBe(201);
    const lDoc = await models.User.findOne({ username: launderer.username });
    const sDoc = await models.User.findOne({ username: student.username });
    return { admin, lDoc, sDoc };
  };

  test('deleting a launderer or student with orders is refused (409)', async () => {
    const { admin, lDoc, sDoc } = await placeOrder();
    const del = (u) =>
      request(app).delete(`/admin/users/${u._id}`).set('Cookie', admin.cookie);
    expect((await del(lDoc)).status).toBe(409);
    expect((await del(sDoc)).status).toBe(409);
    expect(await models.User.exists({ _id: lDoc._id })).toBeTruthy();
    expect(await models.Order.countDocuments()).toBe(1);
  });

  test('demoting a launderer with orders is refused (409)', async () => {
    const { admin, lDoc } = await placeOrder();
    const res = await request(app)
      .patch(`/admin/users/${lDoc._id}/role`)
      .set('Cookie', admin.cookie)
      .send({ role: 'customer' });
    expect(res.status).toBe(409);
  });

  test('a launderer with no orders is deleted along with its catalog', async () => {
    const admin = await makeAdmin();
    const launderer = await makeLaunderer();
    await addCatalogItem(launderer.cookie, {
      clothingType: 'Shirt',
      washType: 'Wash',
      price: 10,
    });
    const lDoc = await models.User.findOne({ username: launderer.username });
    const res = await request(app)
      .delete(`/admin/users/${lDoc._id}`)
      .set('Cookie', admin.cookie);
    expect(res.status).toBe(200);
    expect(await models.CatalogItem.countDocuments()).toBe(0);
  });

  test('a malformed id is a 404, not a 500', async () => {
    const admin = await makeAdmin();
    const res = await request(app)
      .delete('/admin/users/not-an-id')
      .set('Cookie', admin.cookie);
    expect(res.status).toBe(404);
  });
});
