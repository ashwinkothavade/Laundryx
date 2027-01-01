const mongoose = require('mongoose');
const { backfill } = require('../scripts/backfillOrderStatus');
const {
  app,
  request,
  makeStudent,
  makeLaunderer,
  makeAdmin,
  seedSettings,
  addCatalogItem,
  orderBody,
  models,
} = require('./helpers');
const {
  canTransition,
  resolveOrderStatus,
  isTerminalOrder,
} = require('../utils/orderUtils');

const ITEM = { clothingType: 'Shirt', washType: 'Wash', price: 10 };

const place = async () => {
  await seedSettings();
  const launderer = await makeLaunderer({ approved: true });
  await addCatalogItem(launderer.cookie, ITEM);
  const student = await makeStudent();
  const created = await request(app)
    .post('/student/createorder')
    .set('Cookie', student.cookie)
    .send(orderBody(launderer.username, ITEM, 1));
  return { launderer, student, id: created.body.order._id };
};

const put = (path, cookie, body = {}) =>
  request(app).put(path).set('Cookie', cookie).send(body);

const statusOf = async (id) =>
  (await models.Order.findById(id)).toJSON().status;

describe('transition table', () => {
  test.each([
    ['pending', 'accepted', true],
    ['pending', 'rejected', true],
    ['pending', 'cancelled', true],
    ['pending', 'picked_up', false],
    ['pending', 'delivered', false],
    ['accepted', 'picked_up', true],
    ['accepted', 'rejected', true],
    ['accepted', 'cancelled', true],
    ['accepted', 'delivered', false],
    ['picked_up', 'delivered', true],
    ['picked_up', 'rejected', false],
    ['picked_up', 'cancelled', false],
    ['delivered', 'cancelled', false],
    ['rejected', 'accepted', false],
    ['cancelled', 'accepted', false],
    ['nonsense', 'accepted', false],
  ])('%s -> %s is %s', (from, to, allowed) => {
    expect(canTransition(from, to)).toBe(allowed);
  });

  test('a terminal stored status wins over the booleans; others are derived', () => {
    expect(
      resolveOrderStatus({ status: 'cancelled', acceptedStatus: true })
    ).toBe('cancelled');
    // A stale stored value cannot contradict the booleans.
    expect(resolveOrderStatus({ status: 'pending', pickUpStatus: true })).toBe(
      'picked_up'
    );
    expect(isTerminalOrder({ status: 'rejected' })).toBe(true);
    expect(isTerminalOrder({ acceptedStatus: true })).toBe(false);
  });
});

describe('rejecting an order', () => {
  test('a pending order becomes rejected, not pending again', async () => {
    const { launderer, id } = await place();
    const res = await put(`/rejectorder/${id}`, launderer.cookie);
    expect(res.status).toBe(201);
    expect(res.body.updatedOrder.status).toBe('rejected');
    expect(await statusOf(id)).toBe('rejected');
  });

  test('an accepted order can be rejected and stays rejected', async () => {
    const { launderer, id } = await place();
    await put(`/acceptorder/${id}`, launderer.cookie);
    const res = await put(`/rejectorder/${id}`, launderer.cookie);
    expect(res.status).toBe(201);
    const order = await models.Order.findById(id);
    expect(order.acceptedStatus).toBe(false);
    expect(order.toJSON().status).toBe('rejected');
  });

  test('a rejected order cannot be accepted, rejected again, picked up, or paid for', async () => {
    const { launderer, student, id } = await place();
    await put(`/rejectorder/${id}`, launderer.cookie);

    expect((await put(`/acceptorder/${id}`, launderer.cookie)).status).toBe(
      409
    );
    expect((await put(`/rejectorder/${id}`, launderer.cookie)).status).toBe(
      409
    );
    expect(
      (await put(`/student/updatepickupstatus/${id}`, student.cookie)).status
    ).toBe(409);
    expect(
      (
        await request(app)
          .post('/payment')
          .set('Cookie', student.cookie)
          .send({ orderId: id })
      ).status
    ).toBe(409);
    expect(await statusOf(id)).toBe('rejected');
  });

  test('a picked-up order still cannot be rejected (400)', async () => {
    const { launderer, student, id } = await place();
    await put(`/acceptorder/${id}`, launderer.cookie);
    await put(`/student/updatepickupstatus/${id}`, student.cookie);
    expect((await put(`/rejectorder/${id}`, launderer.cookie)).status).toBe(
      400
    );
  });

  test('a paid order cannot be rejected (409): there is no refund flow', async () => {
    const { launderer, id } = await place();
    await put(`/acceptorder/${id}`, launderer.cookie);
    await models.Order.updateOne({ _id: id }, { paid: true });
    expect((await put(`/rejectorder/${id}`, launderer.cookie)).status).toBe(
      409
    );
    expect(await statusOf(id)).toBe('accepted');
  });

  test("another launderer cannot reject someone else's order", async () => {
    const { id } = await place();
    const rival = await makeLaunderer({ approved: true });
    const res = await put(`/rejectorder/${id}`, rival.cookie);
    expect(res.status).toBeGreaterThanOrEqual(403);
    expect(await statusOf(id)).toBe('pending');
  });
});

describe('cancelling an order', () => {
  test('the order is kept and marked cancelled', async () => {
    const { student, id } = await place();
    const res = await put(`/student/cancelorder/${id}`, student.cookie);
    expect(res.status).toBe(200);
    expect(await models.Order.countDocuments({ _id: id })).toBe(1);
    expect(await statusOf(id)).toBe('cancelled');
  });

  test('an accepted, unpicked order can be cancelled even though acceptedStatus stays true', async () => {
    const { launderer, student, id } = await place();
    await put(`/acceptorder/${id}`, launderer.cookie);
    expect(
      (await put(`/student/cancelorder/${id}`, student.cookie)).status
    ).toBe(200);
    const order = await models.Order.findById(id);
    expect(order.acceptedStatus).toBe(true);
    expect(order.toJSON().status).toBe('cancelled');
  });

  test('a cancelled order cannot be cancelled again, accepted, rescheduled, delivered or tracked', async () => {
    const { launderer, student, id } = await place();
    const itemId = (await models.Order.findById(id)).items[0]._id;
    await put(`/acceptorder/${id}`, launderer.cookie);
    await put(`/student/cancelorder/${id}`, student.cookie);

    expect(
      (await put(`/student/cancelorder/${id}`, student.cookie)).status
    ).toBe(409);
    expect((await put(`/acceptorder/${id}`, launderer.cookie)).status).toBe(
      409
    );
    expect(
      (
        await put(`/student/reschedule/${id}`, student.cookie, {
          pickupDate: 'Tue, 2 Jan 2035',
        })
      ).status
    ).toBe(409);
    expect(
      (await put(`/updatedeliveredstatus/${id}`, launderer.cookie)).status
    ).toBe(409);
    expect(
      (
        await put(
          `/launderer/orders/${id}/items/${itemId}/stage`,
          launderer.cookie,
          { stage: 'washing' }
        )
      ).status
    ).toBe(409);
  });

  test('a picked-up order cannot be cancelled (409)', async () => {
    const { launderer, student, id } = await place();
    await put(`/acceptorder/${id}`, launderer.cookie);
    await put(`/student/updatepickupstatus/${id}`, student.cookie);
    expect(
      (await put(`/student/cancelorder/${id}`, student.cookie)).status
    ).toBe(409);
    expect(await statusOf(id)).toBe('picked_up');
  });

  test("another student cannot cancel someone else's order", async () => {
    const { id } = await place();
    const other = await makeStudent();
    expect((await put(`/student/cancelorder/${id}`, other.cookie)).status).toBe(
      403
    );
    expect(await statusOf(id)).toBe('pending');
  });
});

describe('rejected and cancelled orders in the numbers', () => {
  test('they leave pending/in-progress/outstanding and are counted on their own', async () => {
    const { launderer, student, id } = await place();
    // A second order that is rejected, and a third left pending.
    const mk = () =>
      request(app)
        .post('/student/createorder')
        .set('Cookie', student.cookie)
        .send(orderBody(launderer.username, ITEM, 1));
    const second = (await mk()).body.order._id;
    await mk();
    await put(`/rejectorder/${second}`, launderer.cookie);
    await put(`/acceptorder/${id}`, launderer.cookie);
    await put(`/student/cancelorder/${id}`, student.cookie);

    const res = await request(app)
      .get('/launderer/analytics')
      .set('Cookie', launderer.cookie);
    const a = res.body.analytics;
    expect(a.totalOrders).toBe(3);
    expect(a.pending).toBe(1); // only the untouched third order
    expect(a.inProgress).toBe(0); // the cancelled one was accepted, but is not in progress
    expect(a.rejected).toBe(1);
    expect(a.cancelled).toBe(1);
    expect(a.outstanding).toBe(10); // one live unpaid order of 10
  });

  test('the admin sees the same split and can filter by it', async () => {
    const { launderer, student, id } = await place();
    const second = (
      await request(app)
        .post('/student/createorder')
        .set('Cookie', student.cookie)
        .send(orderBody(launderer.username, ITEM, 1))
    ).body.order._id;
    await put(`/rejectorder/${second}`, launderer.cookie);
    await put(`/student/cancelorder/${id}`, student.cookie);
    const admin = await makeAdmin();

    const stats = await request(app)
      .get('/admin/analytics')
      .set('Cookie', admin.cookie);
    expect(stats.body.analytics.statusCounts).toEqual({
      pending: 0,
      accepted: 0,
      pickedup: 0,
      delivered: 0,
      rejected: 1,
      cancelled: 1,
    });
    expect(stats.body.analytics.outstanding).toBe(0);

    const rejected = await request(app)
      .get('/admin/orders?status=rejected')
      .set('Cookie', admin.cookie);
    expect(rejected.body.orders.map((o) => o._id)).toEqual([second]);
    const cancelled = await request(app)
      .get('/admin/orders?status=cancelled')
      .set('Cookie', admin.cookie);
    expect(cancelled.body.orders.map((o) => o._id)).toEqual([id]);
    const pending = await request(app)
      .get('/admin/orders?status=pending')
      .set('Cookie', admin.cookie);
    expect(pending.body.orders).toHaveLength(0);
  });
});

describe('rows written before status existed', () => {
  test('read their stage from the booleans, and can still move forward', async () => {
    const { launderer, id } = await place();
    // Strip the stored field to mimic a pre-migration row.
    await models.Order.collection.updateOne(
      { _id: new mongoose.Types.ObjectId(id) },
      { $unset: { status: '' }, $set: { acceptedStatus: true } }
    );
    const list = await request(app)
      .get('/allorders')
      .set('Cookie', launderer.cookie);
    expect(list.body.orders[0].status).toBe('accepted');
    expect(await statusOf(id)).toBe('accepted');
  });
});

describe('backfill script', () => {
  const legacy = async (flags) => {
    const { id } = await place();
    await models.Order.collection.updateOne(
      { _id: new mongoose.Types.ObjectId(id) },
      { $unset: { status: '' }, $set: flags }
    );
    return id;
  };
  const stored = (id) =>
    models.Order.collection.findOne({ _id: new mongoose.Types.ObjectId(id) });

  test('a report-only run changes nothing', async () => {
    const id = await legacy({ acceptedStatus: true });
    const counts = await backfill(mongoose.connection.db, { apply: false });
    expect(counts).toEqual({
      delivered: 0,
      picked_up: 0,
      accepted: 1,
      pending: 0,
    });
    expect((await stored(id)).status).toBeUndefined();
  });

  test('applying writes each stage, and leaves rejected and cancelled alone', async () => {
    const pending = await legacy({});
    const accepted = await legacy({ acceptedStatus: true });
    const pickedUp = await legacy({ acceptedStatus: true, pickUpStatus: true });
    const delivered = await legacy({
      acceptedStatus: true,
      pickUpStatus: true,
      deliveredStatus: true,
    });
    const { launderer, id: rejected } = await place();
    await put(`/rejectorder/${rejected}`, launderer.cookie);

    const counts = await backfill(mongoose.connection.db, { apply: true });
    expect(counts).toEqual({
      delivered: 1,
      picked_up: 1,
      accepted: 1,
      pending: 1,
    });
    expect((await stored(pending)).status).toBe('pending');
    expect((await stored(accepted)).status).toBe('accepted');
    expect((await stored(pickedUp)).status).toBe('picked_up');
    expect((await stored(delivered)).status).toBe('delivered');
    expect((await stored(rejected)).status).toBe('rejected');

    // Re-running finds nothing left to do.
    expect(await backfill(mongoose.connection.db, { apply: true })).toEqual({
      delivered: 0,
      picked_up: 0,
      accepted: 0,
      pending: 0,
    });
  });
});
