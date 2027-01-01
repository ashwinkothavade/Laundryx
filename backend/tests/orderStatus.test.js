const { deriveOrderStatus } = require('../utils/orderUtils');
const {
  app,
  request,
  makeStudent,
  makeLaunderer,
  seedSettings,
  addCatalogItem,
  orderBody,
} = require('./helpers');

describe('deriveOrderStatus', () => {
  test.each([
    [{}, 'pending'],
    [{ acceptedStatus: true }, 'accepted'],
    [{ acceptedStatus: true, pickUpStatus: true }, 'picked_up'],
    [
      { acceptedStatus: true, pickUpStatus: true, deliveredStatus: true },
      'delivered',
    ],
    // Payment is separate from the lifecycle.
    [{ acceptedStatus: true, paid: true }, 'accepted'],
    // An inconsistent row resolves to the furthest stage, not to pending.
    [{ deliveredStatus: true }, 'delivered'],
    [{ pickUpStatus: true }, 'picked_up'],
  ])('%j is %s', (flags, expected) => {
    expect(deriveOrderStatus(flags)).toBe(expected);
  });
});

describe('status in API responses', () => {
  const ITEM = { clothingType: 'Shirt', washType: 'Wash', price: 10 };

  test('a new order is pending and follows the launderer accepting it', async () => {
    await seedSettings();
    const launderer = await makeLaunderer({ approved: true });
    await addCatalogItem(launderer.cookie, ITEM);
    const student = await makeStudent();

    const created = await request(app)
      .post('/student/createorder')
      .set('Cookie', student.cookie)
      .send(orderBody(launderer.username, ITEM, 1));
    expect(created.status).toBe(201);
    const id = created.body.order._id;
    expect(created.body.order.status).toBe('pending');
    // `id` is not added alongside `_id`.
    expect(created.body.order.id).toBeUndefined();

    const accept = await request(app)
      .put(`/acceptorder/${id}`)
      .set('Cookie', launderer.cookie);
    expect(accept.status).toBeLessThan(300);

    const mine = await request(app)
      .get('/student/orders')
      .set('Cookie', student.cookie);
    expect(mine.body.orders[0].status).toBe('accepted');

    const theirs = await request(app)
      .get('/allorders')
      .set('Cookie', launderer.cookie);
    expect(theirs.body.orders[0].status).toBe('accepted');
  });
});
