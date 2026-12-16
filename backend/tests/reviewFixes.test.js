const {
  app,
  request,
  signup,
  makeStudent,
  makeLaunderer,
  makeAdmin,
  seedSettings,
  addCatalogItem,
  orderBody,
  models,
} = require('./helpers');
const Coupon = require('../models/couponModel');

// forgotPassword would otherwise try to reach Gmail.
jest.mock('nodemailer', () => ({
  createTransport: jest.fn().mockResolvedValue({
    sendMail: jest
      .fn()
      .mockResolvedValue({ messageId: 'msg-1', accepted: ['x@test.com'] }),
  }),
}));

const ITEM = { clothingType: 'Shirt', washType: 'Wash', price: 5 };

const world = async () => {
  await seedSettings();
  const launderer = await makeLaunderer();
  await addCatalogItem(launderer.cookie, ITEM);
  const student = await makeStudent();
  return { launderer, student };
};

const placeOrder = async () => {
  const { launderer, student } = await world();
  const res = await request(app)
    .post('/student/createorder')
    .set('Cookie', student.cookie)
    .send(orderBody(launderer.username, ITEM));
  return { launderer, student, order: res.body.order, res };
};

describe('signup role (finding 1)', () => {
  test('signing up as admin is rejected and creates no user', async () => {
    const { res, body } = await signup({ role: 'admin' });
    expect(res.status).toBe(400);
    expect(res.body.errors.role).toMatch(/valid role/);
    expect(await models.User.countDocuments({ username: body.username })).toBe(
      0
    );
  });

  test('customer and launderer signups still work', async () => {
    expect((await signup({ role: 'customer' })).res.status).toBe(201);
    const { res } = await signup({ role: 'launderer' });
    expect(res.status).toBe(201);
    expect(res.body.role).toBe('launderer');
  });

  test('a non-string role is rejected', async () => {
    const { res } = await signup({ role: { $ne: 'x' } });
    expect(res.status).toBe(400);
  });
});

describe('cancel and delete protect financial records (finding 2)', () => {
  test('a paid order cannot be deleted or cancelled', async () => {
    const { student, order } = await placeOrder();
    await models.Order.updateOne({ _id: order._id }, { paid: true });
    const del = await request(app)
      .delete(`/student/deleteorder/${order._id}`)
      .set('Cookie', student.cookie);
    const cancel = await request(app)
      .put(`/student/cancelorder/${order._id}`)
      .set('Cookie', student.cookie);
    expect(del.status).toBe(409);
    expect(del.body.message).toMatch(/cannot be deleted/);
    expect(cancel.status).toBe(409);
    expect(await models.Order.countDocuments({ _id: order._id })).toBe(1);
  });

  test('a delivered order cannot be deleted', async () => {
    const { student, order } = await placeOrder();
    await models.Order.updateOne(
      { _id: order._id },
      { pickUpStatus: true, deliveredStatus: true }
    );
    const del = await request(app)
      .delete(`/student/deleteorder/${order._id}`)
      .set('Cookie', student.cookie);
    expect(del.status).toBe(409);
    expect(await models.Order.countDocuments({ _id: order._id })).toBe(1);
  });

  test('a fresh unpaid order can still be deleted, another customer cannot', async () => {
    const { student, order } = await placeOrder();
    const other = await makeStudent();
    const blocked = await request(app)
      .delete(`/student/deleteorder/${order._id}`)
      .set('Cookie', other.cookie);
    expect(blocked.status).toBe(403);
    const ok = await request(app)
      .delete(`/student/deleteorder/${order._id}`)
      .set('Cookie', student.cookie);
    expect(ok.status).toBe(200);
    expect(await models.Order.countDocuments({ _id: order._id })).toBe(0);
  });
});

describe('coupon validation (finding 3)', () => {
  const create = async (body) => {
    const admin = await makeAdmin();
    return request(app)
      .post('/admin/coupons')
      .set('Cookie', admin.cookie)
      .send({ code: 'X1', discountType: 'percent', value: 10, ...body });
  };

  test.each([
    ['percent over 100', { value: 150 }],
    ['zero value', { value: 0 }],
    ['negative value', { value: -5 }],
    ['flat zero', { discountType: 'flat', value: 0 }],
    ['negative minOrder', { minOrder: -1 }],
    ['text minOrder', { minOrder: 'abc' }],
    ['negative maxDiscount', { maxDiscount: -5 }],
    ['garbage expiry', { expiresAt: 'not-a-date' }],
    ['object expiry', { expiresAt: { $gt: 1 } }],
  ])('rejects %s with 400', async (_name, body) => {
    const res = await create(body);
    expect(res.status).toBe(400);
    expect(await Coupon.countDocuments()).toBe(0);
  });

  test('accepts exactly 100 percent and a valid expiry', async () => {
    const res = await create({ value: 100, expiresAt: '2099-01-01' });
    expect(res.status).toBe(201);
    expect(res.body.coupon.value).toBe(100);
  });

  test('deleting with a malformed id is 400', async () => {
    const admin = await makeAdmin();
    const res = await request(app)
      .delete('/admin/coupons/not-an-id')
      .set('Cookie', admin.cookie);
    expect(res.status).toBe(400);
  });
});

describe('POST /payment reuses the open Razorpay order (finding 4)', () => {
  test('returns the stored razorpay id instead of creating another', async () => {
    const { student, order } = await placeOrder();
    await models.Order.updateOne(
      { _id: order._id },
      { razorpayOrderId: 'order_open_1' }
    );
    // 2 x 5 = 10 rupees = 1000 paise. No Razorpay keys are set, so reaching
    // the gateway would throw: this proves it was not called.
    const res = await request(app)
      .post('/payment')
      .set('Cookie', student.cookie)
      .send({ orderId: order._id });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      id: 'order_open_1',
      amount: 1000,
      currency: 'INR',
    });
    expect((await models.Order.findById(order._id)).razorpayOrderId).toBe(
      'order_open_1'
    );
  });

  test('another customer still cannot open a payment for it', async () => {
    const { order } = await placeOrder();
    const other = await makeStudent();
    const res = await request(app)
      .post('/payment')
      .set('Cookie', other.cookie)
      .send({ orderId: order._id });
    expect(res.status).toBe(403);
  });

  test('an object orderId is a 400, not a 500', async () => {
    const { student } = await placeOrder();
    const res = await request(app)
      .post('/payment')
      .set('Cookie', student.cookie)
      .send({ orderId: { $ne: '' } });
    expect(res.status).toBe(400);
  });
});

describe('settings validation (finding 5)', () => {
  const put = (cookie, key, values) =>
    request(app).put(`/settings/${key}`).set('Cookie', cookie).send({ values });

  test.each([['150'], ['-1'], ['abc'], ['Infinity'], ['']])(
    'taxPercent %p is rejected',
    async (v) => {
      const admin = await makeAdmin();
      expect((await put(admin.cookie, 'taxPercent', [v])).status).toBe(400);
    }
  );

  test('taxPercent takes exactly one number from 0 to 100', async () => {
    const admin = await makeAdmin();
    expect((await put(admin.cookie, 'taxPercent', ['5', '6'])).status).toBe(
      400
    );
    expect((await put(admin.cookie, 'taxPercent', ['100'])).status).toBe(200);
    expect((await put(admin.cookie, 'taxPercent', ['12.5'])).status).toBe(200);
  });

  test('POST on taxPercent replaces the value and validates it', async () => {
    const admin = await makeAdmin();
    await put(admin.cookie, 'taxPercent', ['5']);
    const bad = await request(app)
      .post('/settings/taxPercent')
      .set('Cookie', admin.cookie)
      .send({ value: '101' });
    expect(bad.status).toBe(400);
    const ok = await request(app)
      .post('/settings/taxPercent')
      .set('Cookie', admin.cookie)
      .send({ value: '8' });
    expect(ok.body.values).toEqual(['8']);
  });

  test('a malformed key is a 400', async () => {
    const admin = await makeAdmin();
    const res = await put(admin.cookie, 'bad key!', ['x']);
    expect(res.status).toBe(400);
  });

  test('a value containing % can be removed (no double decoding)', async () => {
    const admin = await makeAdmin();
    await request(app)
      .post('/settings/offers')
      .set('Cookie', admin.cookie)
      .send({ value: '100%' });
    const res = await request(app)
      .delete('/settings/offers/100%25')
      .set('Cookie', admin.cookie);
    expect(res.status).toBe(200);
    expect(res.body.values).toEqual([]);
  });

  test('a corrupt stored tax setting does not break order creation', async () => {
    const { launderer, student } = await world();
    await models.Setting.create({ key: 'taxPercent', values: ['abc'] });
    const res = await request(app)
      .post('/student/createorder')
      .set('Cookie', student.cookie)
      .send(orderBody(launderer.username, ITEM));
    expect(res.status).toBe(201);
    expect(res.body.order.orderTotal).toBe(10);
  });
});

describe('NoSQL operator injection (finding 6)', () => {
  test('createorder with an object launderer or item name is 400', async () => {
    const { launderer, student } = await world();
    const send = (body) =>
      request(app)
        .post('/student/createorder')
        .set('Cookie', student.cookie)
        .send(body);
    const base = orderBody(launderer.username, ITEM);
    expect((await send({ ...base, launderer: { $ne: '' } })).status).toBe(400);
    expect(
      (
        await send({
          ...base,
          items: [{ name: { $ne: '' }, washType: 'Wash', quantity: 1 }],
        })
      ).status
    ).toBe(400);
    expect(
      (
        await send({
          ...base,
          items: [{ name: 'Shirt', washType: { $ne: '' }, quantity: 1 }],
        })
      ).status
    ).toBe(400);
  });

  test('login with an object username is rejected like a wrong login', async () => {
    const { res } = await signup();
    expect(res.status).toBe(201);
    const login = await request(app)
      .post('/login')
      .send({ username: { $ne: '' }, password: 'Test@1234' });
    expect(login.status).toBe(401);
  });

  test('forgotpassword with an object email is 400', async () => {
    const res = await request(app)
      .post('/forgotpassword')
      .send({ email: { $ne: '' } });
    expect(res.status).toBe(400);
  });

  test('notifications and feedback with an object launderer are 400', async () => {
    const { student } = await placeOrder();
    const notif = await request(app)
      .post('/notifications')
      .set('Cookie', student.cookie)
      .send({ launderer: { $ne: '' }, message: 'hi' });
    expect(notif.status).toBe(400);
    const feedback = await request(app)
      .post('/feedback')
      .set('Cookie', student.cookie)
      .send({ launderer: { $ne: '' }, rating: 5, message: 'great' });
    expect(feedback.status).toBe(400);
  });

  test('a launderer notifying with an object orderId is 400', async () => {
    const { launderer } = await placeOrder();
    const res = await request(app)
      .post('/notifications')
      .set('Cookie', launderer.cookie)
      .send({ orderId: { $ne: '' }, message: 'hi' });
    expect(res.status).toBe(400);
  });
});

describe('launderer guard checks the database (finding 7)', () => {
  test('an unapproved launderer cannot act on orders but can read /me and set up', async () => {
    const pending = await makeLaunderer({ approved: false });
    const orders = await request(app)
      .get('/allorders')
      .set('Cookie', pending.cookie);
    expect(orders.status).toBe(403);
    const me = await request(app).get('/me').set('Cookie', pending.cookie);
    expect(me.status).toBe(200);
    const catalog = await addCatalogItem(pending.cookie, ITEM);
    expect(catalog.status).toBe(201);
    const express = await request(app)
      .put('/launderer/express')
      .set('Cookie', pending.cookie)
      .send({ expressSurcharge: 10 });
    expect(express.status).toBe(200);
  });

  test('revoking approval takes effect on an existing token', async () => {
    const l = await makeLaunderer();
    const before = await request(app).get('/allorders').set('Cookie', l.cookie);
    expect(before.status).toBe(200);
    await models.User.updateOne({ username: l.username }, { approved: false });
    const after = await request(app).get('/allorders').set('Cookie', l.cookie);
    expect(after.status).toBe(403);
  });

  test('a deleted launderer or a demoted one is refused (401)', async () => {
    const gone = await makeLaunderer();
    await models.User.deleteOne({ username: gone.username });
    const a = await request(app).get('/catalog/my').set('Cookie', gone.cookie);
    expect(a.status).toBe(401);

    const demoted = await makeLaunderer();
    await models.User.updateOne(
      { username: demoted.username },
      { role: 'customer' }
    );
    const b = await request(app)
      .get('/catalog/my')
      .set('Cookie', demoted.cookie);
    expect(b.status).toBe(401);
  });

  test('a student is still 403 on launderer routes', async () => {
    const student = await makeStudent();
    const res = await request(app)
      .get('/allorders')
      .set('Cookie', student.cookie);
    expect(res.status).toBe(403);
  });
});

describe('rescheduleOrder validation (finding 8)', () => {
  const reschedule = (cookie, id, body) =>
    request(app)
      .put(`/student/reschedule/${id}`)
      .set('Cookie', cookie)
      .send(body);

  test('a time outside the launderer slots is 400, a listed one is 200', async () => {
    const { student, order } = await placeOrder();
    expect(
      (await reschedule(student.cookie, order._id, { pickupTime: '3 AM' }))
        .status
    ).toBe(400);
    expect(
      (
        await reschedule(student.cookie, order._id, {
          deliveryTime: '12:00 PM',
        })
      ).status
    ).toBe(200);
  });

  test('non-string fields are 400', async () => {
    const { student, order } = await placeOrder();
    const res = await reschedule(student.cookie, order._id, {
      pickupDate: { $ne: '' },
    });
    expect(res.status).toBe(400);
    const num = await reschedule(student.cookie, order._id, {
      deliveryDate: 5,
    });
    expect(num.status).toBe(400);
  });

  test('a paid order cannot be rescheduled', async () => {
    const { student, order } = await placeOrder();
    await models.Order.updateOne({ _id: order._id }, { paid: true });
    const res = await reschedule(student.cookie, order._id, {
      pickupTime: '04:00 PM',
    });
    expect(res.status).toBe(400);
  });

  test('another customer cannot reschedule it (403)', async () => {
    const { order } = await placeOrder();
    const other = await makeStudent();
    const res = await reschedule(other.cookie, order._id, {
      pickupTime: '04:00 PM',
    });
    expect(res.status).toBe(403);
  });
});

describe('numeric caps (finding 9)', () => {
  test.each([[1e308], ['Infinity'], [10001], [-1], [null], [{}]])(
    'express surcharge %p is rejected',
    async (v) => {
      const l = await makeLaunderer();
      const res = await request(app)
        .put('/launderer/express')
        .set('Cookie', l.cookie)
        .send({ expressSurcharge: v });
      expect(res.status).toBe(400);
    }
  );

  test('express surcharge of exactly 10000 is accepted', async () => {
    const l = await makeLaunderer();
    const res = await request(app)
      .put('/launderer/express')
      .set('Cookie', l.cookie)
      .send({ expressSurcharge: 10000 });
    expect(res.status).toBe(200);
    expect(res.body.expressSurcharge).toBe(10000);
  });

  test('catalog price over 100000 or non-finite is 400, 100000 is fine', async () => {
    const l = await makeLaunderer();
    const add = (price) => addCatalogItem(l.cookie, { ...ITEM, price });
    expect((await add(1e308)).status).toBe(400);
    expect((await add('Infinity')).status).toBe(400);
    expect((await add(100001)).status).toBe(400);
    const ok = await add(100000);
    expect(ok.status).toBe(201);
    const upd = await request(app)
      .put(`/catalog/${ok.body.item._id}`)
      .set('Cookie', l.cookie)
      .send({ price: 1e308 });
    expect(upd.status).toBe(400);
  });
});

describe('public launderer list (finding 11)', () => {
  test('GET /launderers exposes only public fields', async () => {
    await makeLaunderer();
    const student = await makeStudent();
    const res = await request(app)
      .get('/launderers')
      .set('Cookie', student.cookie);
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(Object.keys(res.body[0]).sort()).toEqual([
      'availableTimeSlots',
      'expressSurcharge',
      'phone_number',
      'serviceAreas',
      'username',
    ]);
  });
});

describe('status codes (finding 13)', () => {
  test('a server error listing student orders is 500, not 401', async () => {
    const student = await makeStudent();
    const spy = jest.spyOn(models.Order, 'find').mockImplementationOnce(() => {
      throw new Error('boom');
    });
    const res = await request(app)
      .get('/student/orders')
      .set('Cookie', student.cookie);
    spy.mockRestore();
    expect(res.status).toBe(500);
  });

  test('a review comment over 500 characters is 400', async () => {
    const { student, order, launderer } = await placeOrder();
    await models.Order.updateOne(
      { _id: order._id },
      { acceptedStatus: true, pickUpStatus: true, deliveredStatus: true }
    );
    expect(launderer.username).toBeTruthy();
    const res = await request(app)
      .post('/reviews')
      .set('Cookie', student.cookie)
      .send({ orderId: order._id, rating: 5, comment: 'x'.repeat(501) });
    expect(res.status).toBe(400);
  });

  test('malformed ids are 400 on catalog and admin routes', async () => {
    const l = await makeLaunderer();
    const admin = await makeAdmin();
    const cat = await request(app)
      .put('/catalog/nope')
      .set('Cookie', l.cookie)
      .send({ price: 5 });
    expect(cat.status).toBe(400);
    const del = await request(app)
      .delete('/catalog/nope')
      .set('Cookie', l.cookie);
    expect(del.status).toBe(400);
    const role = await request(app)
      .patch('/admin/users/nope/role')
      .set('Cookie', admin.cookie)
      .send({ role: 'customer' });
    expect(role.status).toBe(400);
    const approval = await request(app)
      .patch('/admin/users/nope/approval')
      .set('Cookie', admin.cookie)
      .send({ approved: true });
    expect(approval.status).toBe(400);
  });
});

describe('forgotpassword does not enumerate accounts (finding 14)', () => {
  const MESSAGE = 'If that email has an account, a reset link is on its way';

  test('known and unknown emails get the same generic 200', async () => {
    const { body } = await signup();
    const known = await request(app)
      .post('/forgotpassword')
      .send({ email: body.email });
    const unknown = await request(app)
      .post('/forgotpassword')
      .send({ email: 'nobody@test.com' });
    expect(known.status).toBe(200);
    expect(unknown.status).toBe(200);
    expect(known.body).toEqual({ message: MESSAGE });
    expect(unknown.body).toEqual({ message: MESSAGE });
  });
});

describe('phone and password rules (finding 15)', () => {
  test('a phone number with junk around it is rejected', async () => {
    const a = await signup({ phone_number: 'abc+919000000099' });
    const b = await signup({ phone_number: '+919000000098xyz' });
    expect(a.res.status).toBe(400);
    expect(b.res.status).toBe(400);
  });

  test('+91 and 0 prefixed numbers are accepted', async () => {
    expect((await signup({ phone_number: '09000000097' })).res.status).toBe(
      201
    );
    expect((await signup({ phone_number: '+919000000096' })).res.status).toBe(
      201
    );
  });

  test('signup accepts any special character, as reset does', async () => {
    expect((await signup({ password: 'Test#1234' })).res.status).toBe(201);
    expect((await signup({ password: 'Test1234' })).res.status).toBe(400);
  });
});
