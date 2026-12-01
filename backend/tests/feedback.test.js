const {
  app,
  request,
  makeAdmin,
  makeStudent,
  makeLaunderer,
  seedSettings,
  addCatalogItem,
  orderBody,
} = require('./helpers');

const ITEM = { clothingType: 'Shirt', washType: 'Wash', price: 10 };

const orderFrom = async (student, launderer) => {
  const res = await request(app)
    .post('/student/createorder')
    .set('Cookie', student.cookie)
    .send(orderBody(launderer.username, ITEM));
  expect(res.status).toBe(201);
};

const send = (cookie, body) =>
  request(app).post('/feedback').set('Cookie', cookie).send(body);

describe('Student feedback to admins', () => {
  let student;
  let launderer;
  let admin;

  beforeEach(async () => {
    await seedSettings();
    admin = await makeAdmin();
    launderer = await makeLaunderer();
    await addCatalogItem(launderer.cookie, ITEM);
    student = await makeStudent();
  });

  test('a student lists the launderers they have used', async () => {
    await orderFrom(student, launderer);
    const res = await request(app)
      .get('/feedback/mine')
      .set('Cookie', student.cookie);
    expect(res.status).toBe(200);
    expect(res.body.launderers).toEqual([
      { username: launderer.username, orders: 1 },
    ]);
  });

  test('feedback reaches the admin as a notification and in the list', async () => {
    await orderFrom(student, launderer);
    const res = await send(student.cookie, {
      launderer: launderer.username,
      rating: 4,
      message: 'Clothes came back late',
    });
    expect(res.status).toBe(201);

    const notifs = await request(app)
      .get('/notifications')
      .set('Cookie', admin.cookie);
    expect(notifs.body.notifications).toHaveLength(1);
    expect(notifs.body.notifications[0].message).toMatch(/Clothes came back/);
    expect(notifs.body.unreadCount).toBe(1);

    const list = await request(app)
      .get('/admin/feedback')
      .set('Cookie', admin.cookie);
    expect(list.body.feedback[0]).toMatchObject({
      rating: 4,
      student: { username: student.username },
      launderer: { username: launderer.username },
    });

    const mine = await request(app)
      .get('/feedback/mine')
      .set('Cookie', student.cookie);
    expect(mine.body.feedback).toHaveLength(1);
  });

  test('the admin can dismiss a feedback notification', async () => {
    await orderFrom(student, launderer);
    await send(student.cookie, {
      launderer: launderer.username,
      rating: 5,
      message: 'Great',
    });
    const [n] = (
      await request(app).get('/notifications').set('Cookie', admin.cookie)
    ).body.notifications;
    const del = await request(app)
      .delete(`/notifications/${n._id}`)
      .set('Cookie', admin.cookie);
    expect(del.status).toBe(200);
  });

  test('a launderer never sees feedback addressed to the admins', async () => {
    await orderFrom(student, launderer);
    await send(student.cookie, {
      launderer: launderer.username,
      rating: 1,
      message: 'Bad',
    });
    const res = await request(app)
      .get('/notifications')
      .set('Cookie', launderer.cookie);
    expect(res.body.notifications).toHaveLength(0);
  });

  test('cannot give feedback on a launderer never used (403)', async () => {
    const res = await send(student.cookie, {
      launderer: launderer.username,
      rating: 3,
      message: 'hi',
    });
    expect(res.status).toBe(403);
  });

  test('validates rating and message (400)', async () => {
    await orderFrom(student, launderer);
    const base = { launderer: launderer.username };
    expect(
      (await send(student.cookie, { ...base, rating: 9, message: 'x' })).status
    ).toBe(400);
    expect(
      (await send(student.cookie, { ...base, rating: 3, message: '  ' })).status
    ).toBe(400);
  });

  test('only students may send; only admins may read the full list', async () => {
    expect(
      (
        await send(launderer.cookie, {
          launderer: 'x',
          rating: 3,
          message: 'x',
        })
      ).status
    ).toBe(403);
    expect(
      (await request(app).get('/admin/feedback').set('Cookie', student.cookie))
        .status
    ).toBe(403);
    expect((await request(app).get('/admin/feedback')).status).toBe(401);
  });
});
