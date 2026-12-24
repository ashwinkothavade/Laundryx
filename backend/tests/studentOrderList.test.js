const mongoose = require('mongoose');
const {
  app,
  request,
  makeLaunderer,
  makeStudent,
  seedSettings,
  addCatalogItem,
  orderBody,
  models,
} = require('./helpers');

const ITEM = { clothingType: 'Shirt', washType: 'Simple Wash', price: 5 };

const place = (student, launderer) =>
  request(app)
    .post('/student/createorder')
    .set('Cookie', student.cookie)
    .send(orderBody(launderer.username, ITEM))
    .then((r) => r.body.order);

const deliver = async (order, student, launderer) => {
  await request(app)
    .put(`/acceptorder/${order._id}`)
    .set('Cookie', launderer.cookie);
  await request(app)
    .put(`/student/updatepickupstatus/${order._id}`)
    .set('Cookie', student.cookie);
  await request(app)
    .put(`/updatedeliveredstatus/${order._id}`)
    .set('Cookie', launderer.cookie);
};

const list = (student) =>
  request(app).get('/student/orders').set('Cookie', student.cookie);

describe('GET /student/orders', () => {
  test('returns the newest order first, whatever order they were stored in', async () => {
    await seedSettings();
    const launderer = await makeLaunderer({ approved: true });
    await addCatalogItem(launderer.cookie, ITEM);
    const student = await makeStudent({ hostel: 'H1' });
    const oldest = await place(student, launderer);
    const middle = await place(student, launderer);
    const newest = await place(student, launderer);
    // Backdate by hand so the result cannot pass by insertion order alone.
    await models.Order.collection.updateOne(
      { _id: new mongoose.Types.ObjectId(middle._id) },
      { $set: { createdAt: new Date('2030-01-02T00:00:00Z') } }
    );
    await models.Order.collection.updateOne(
      { _id: new mongoose.Types.ObjectId(oldest._id) },
      { $set: { createdAt: new Date('2030-01-01T00:00:00Z') } }
    );
    await models.Order.collection.updateOne(
      { _id: new mongoose.Types.ObjectId(newest._id) },
      { $set: { createdAt: new Date('2030-01-03T00:00:00Z') } }
    );

    const res = await list(student);
    expect(res.status).toBe(200);
    expect(res.body.orders.map((o) => o._id)).toEqual([
      newest._id,
      middle._id,
      oldest._id,
    ]);
  });

  test('flags the orders this student has already reviewed', async () => {
    await seedSettings();
    const launderer = await makeLaunderer({ approved: true });
    await addCatalogItem(launderer.cookie, ITEM);
    const student = await makeStudent({ hostel: 'H1' });
    const rated = await place(student, launderer);
    const unrated = await place(student, launderer);
    await deliver(rated, student, launderer);
    await deliver(unrated, student, launderer);
    await request(app)
      .post('/reviews')
      .set('Cookie', student.cookie)
      .send({ orderId: rated._id, rating: 5 });

    const res = await list(student);
    const byId = Object.fromEntries(res.body.orders.map((o) => [o._id, o]));
    expect(byId[rated._id].reviewed).toBe(true);
    expect(byId[unrated._id].reviewed).toBe(false);
  });

  test('never shows another student a review flag from someone else', async () => {
    await seedSettings();
    const launderer = await makeLaunderer({ approved: true });
    await addCatalogItem(launderer.cookie, ITEM);
    const a = await makeStudent({ hostel: 'H1' });
    const b = await makeStudent({ hostel: 'H1' });
    const orderA = await place(a, launderer);
    await place(b, launderer);
    await deliver(orderA, a, launderer);
    await request(app)
      .post('/reviews')
      .set('Cookie', a.cookie)
      .send({ orderId: orderA._id, rating: 4 });

    const res = await list(b);
    expect(res.body.orders).toHaveLength(1);
    expect(res.body.orders[0].reviewed).toBe(false);
  });
});
