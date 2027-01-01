const http = require('http');
const supertest = require('supertest');
const app = require('../app');
const User = require('../models/userModel');
const CatalogItem = require('../models/catalogModel');
const Setting = require('../models/settingModel');
const Order = require('../models/orderModel');

const PASSWORD = 'Test@1234';

// supertest starts a server per request on a random port and, given a bare
// app, binds it to the wildcard address. On a machine that also runs other
// local services, that port can already be held by one of them on 127.0.0.1,
// and the OS lets both bind: requests to 127.0.0.1 then reach the OTHER
// program. That was the "random" suite failure (a 404 on /health that never
// reached the app, a login with no cookie, a just-created user that
// "vanished"). It only happened on developer machines, never in CI, and never
// when a suite ran alone. Binding explicitly to 127.0.0.1 makes ours the more
// specific listener, so it always wins.
//
// The bind completes asynchronously, so the server is started in beforeAll
// rather than per request. Node's client pools sockets by default, and a
// server that rejects a request (403) without reading its body resets a pooled
// socket, so pooling is switched off for the test process.
http.globalAgent = new http.Agent({ keepAlive: false });
const server = http.createServer(app);
beforeAll(
  () =>
    new Promise((resolve) => {
      server.listen(0, '127.0.0.1', resolve);
    })
);
afterAll(
  () =>
    new Promise((resolve) => {
      server.close(resolve);
      server.closeAllConnections();
    })
);
const request = (target) => supertest(target === app ? server : target);

let seq = 0;
const uniq = () => {
  seq += 1;
  return seq;
};

// Build a valid, unique signup payload.
const userPayload = (overrides = {}) => {
  const n = uniq();
  return {
    username: `user${n}`,
    email: `user${n}@test.com`,
    password: PASSWORD,
    role: 'customer',
    phone_number: `+91${9000000000 + n}`,
    ...overrides,
  };
};

const signup = (overrides = {}) => {
  const body = userPayload(overrides);
  return request(app)
    .post('/signup')
    .send(body)
    .then((res) => ({ res, body }));
};

const login = (username, password = PASSWORD) =>
  request(app)
    .post('/login')
    .send({ username, password })
    .then((res) => ({ res, cookie: res.headers['set-cookie'] }));

// Create a student, optionally with a hostel set BEFORE login (so the JWT
// carries it — required by verifyStudentDetails for order creation).
const makeStudent = async ({ hostel = 'H1' } = {}) => {
  const { body } = await signup({ role: 'customer' });
  if (hostel) {
    await User.updateOne({ username: body.username }, { hostel });
  }
  const { cookie } = await login(body.username);
  return { username: body.username, cookie };
};

const makeLaunderer = async ({
  approved = true,
  availableTimeSlots,
  expressSurcharge,
} = {}) => {
  const { body } = await signup({ role: 'launderer' });
  const update = { approved };
  if (availableTimeSlots) update.availableTimeSlots = availableTimeSlots;
  if (expressSurcharge !== undefined)
    update.expressSurcharge = expressSurcharge;
  await User.updateOne({ username: body.username }, update);
  const { cookie } = await login(body.username);
  const user = await User.findOne({ username: body.username });
  return { username: body.username, cookie, id: user._id.toString() };
};

const makeAdmin = async () => {
  const payload = userPayload({ role: 'admin' });
  await User.create(payload); // create() runs the password-hashing hook
  const { cookie } = await login(payload.username);
  return { username: payload.username, cookie };
};

// Upsert rather than create: `key` is unique, so a suite that seeds more than
// once — or a test that builds two fixtures through the same helper — would
// otherwise fail on a duplicate key rather than on anything it meant to test.
const seedSettings = async () => {
  await Setting.updateOne(
    { key: 'locations' },
    { $set: { values: ['H1', 'H3', 'H4'] } },
    { upsert: true }
  );
  await Setting.updateOne(
    { key: 'timeSlots' },
    { $set: { values: ['12:00 PM', '04:00 PM'] } },
    { upsert: true }
  );
};

const addCatalogItem = (cookie, item) =>
  request(app).post('/catalog').set('Cookie', cookie).send(item);

// A ready-to-post order body for the given launderer + item.
const orderBody = (launderer, item, quantity = 2) => ({
  launderer,
  items: [{ name: item.clothingType, washType: item.washType, quantity }],
  pickupDate: 'Mon, 1 Jan 2035',
  pickupTime: '12:00 PM',
  deliveryDate: 'Wed, 3 Jan 2035',
  deliveryTime: '04:00 PM',
  pickupAddress: 'H1',
  deliveryAddress: 'H3',
});

module.exports = {
  app,
  request,
  PASSWORD,
  signup,
  login,
  makeStudent,
  makeLaunderer,
  makeAdmin,
  seedSettings,
  addCatalogItem,
  orderBody,
  models: { User, CatalogItem, Setting, Order },
};
