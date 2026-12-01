const {
  app,
  request,
  makeAdmin,
  makeStudent,
  makeLaunderer,
  seedSettings,
} = require('./helpers');

describe('Dynamic settings', () => {
  test('admin can still replace, append to and remove from other lists', async () => {
    const admin = await makeAdmin();

    const put = await request(app)
      .put('/settings/taxPercent')
      .set('Cookie', admin.cookie)
      .send({ values: ['5'] });
    expect(put.status).toBe(200);
    expect(put.body.values).toEqual(['5']);

    const add = await request(app)
      .post('/settings/hostels')
      .set('Cookie', admin.cookie)
      .send({ value: 'H3' });
    expect(add.body.values).toContain('H3');

    const remove = await request(app)
      .delete('/settings/hostels/H3')
      .set('Cookie', admin.cookie);
    expect(remove.body.values).not.toContain('H3');
  });

  test('admin can read but not change venues or time slots (403)', async () => {
    await seedSettings();
    const admin = await makeAdmin();

    const read = await request(app)
      .get('/settings')
      .set('Cookie', admin.cookie);
    expect(read.status).toBe(200);
    expect(read.body.settings.locations).toContain('H1');

    const calls = [
      request(app)
        .put('/settings/locations')
        .send({ values: ['X'] }),
      request(app).post('/settings/timeSlots').send({ value: '9 AM' }),
      request(app).delete('/settings/locations/H1'),
    ];
    const results = await Promise.all(
      calls.map((c) => c.set('Cookie', admin.cookie))
    );
    results.forEach((r) => expect(r.status).toBe(403));

    const after = await request(app)
      .get('/settings/locations')
      .set('Cookie', admin.cookie);
    expect(after.body.values).toEqual(['H1', 'H3', 'H4']);
  });

  test('a launderer’s hours join the shared time slots', async () => {
    await seedSettings();
    const launderer = await makeLaunderer();
    const student = await makeStudent();

    const res = await request(app)
      .put('/launderer/availability')
      .set('Cookie', launderer.cookie)
      .send({ timeSlots: ['12:00 PM', '08:00 AM'] });
    expect(res.status).toBe(200);

    const list = await request(app)
      .get('/settings/timeSlots')
      .set('Cookie', student.cookie);
    expect(list.body.values).toEqual(['12:00 PM', '04:00 PM', '08:00 AM']);
  });

  test('a non-admin cannot modify settings (403) but can read them', async () => {
    await seedSettings();
    const student = await makeStudent();

    const write = await request(app)
      .put('/settings/taxPercent')
      .set('Cookie', student.cookie)
      .send({ values: ['0'] });
    expect(write.status).toBe(403);

    const read = await request(app)
      .get('/settings')
      .set('Cookie', student.cookie);
    expect(read.status).toBe(200);
    expect(read.body.settings.timeSlots).toEqual(['12:00 PM', '04:00 PM']);
  });

  test('PUT rejects a non-array value (400)', async () => {
    const admin = await makeAdmin();
    const res = await request(app)
      .put('/settings/taxPercent')
      .set('Cookie', admin.cookie)
      .send({ values: 'not-an-array' });
    expect(res.status).toBe(400);
  });
});
