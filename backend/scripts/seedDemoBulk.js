// Bulk demo data: many launderers with distinct catalogs, a few hundred
// students, ~two months of orders in every lifecycle state, reviews, private
// feedback, coupons and notifications — enough that every dashboard (student,
// launderer, admin) and its charts look like a live product.
//
// Safety:
//  - Dry run by default. Nothing is written without --yes.
//  - It owns only what it creates: accounts on the @demo.laundrix.in domain and
//    the coupon codes below. A re-run removes and recreates exactly those, and
//    never touches real users, the admin, or settings that already exist.
//  - Orders are deterministic for a given --seed, so two runs look the same.
//
//   npm run seed:demo              # dry run: shows the target and the counts
//   npm run seed:demo -- --yes     # writes
//   npm run seed:demo -- --yes --seed=7
require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/userModel');
const CatalogItem = require('../models/catalogModel');
const Order = require('../models/orderModel');
const Review = require('../models/reviewModel');
const Coupon = require('../models/couponModel');
const Setting = require('../models/settingModel');
const Feedback = require('../models/feedbackModel');
const Notification = require('../models/notificationModel');
const logger = require('../utils/logger');

const DOMAIN = '@demo.laundrix.in';
// Satisfies the model rule (upper, lower, digit, special, 8+).
const PASSWORD = 'Password@123';
const DAYS = 60;
const STUDENT_COUNT = 90;

const args = process.argv.slice(2);
const WRITE = args.includes('--yes');
const seedArg = args.find((a) => a.startsWith('--seed='));
let rngState =
  Math.abs(seedArg ? Math.floor(Number(seedArg.split('=')[1])) || 1 : 1) %
    2147483646 || 1;

// Park-Miller LCG: a tiny seeded generator so the data is reproducible.
const rand = () => {
  rngState = (rngState * 16807) % 2147483647;
  return (rngState - 1) / 2147483646;
};
const int = (min, max) => min + Math.floor(rand() * (max - min + 1));
const pick = (list) => list[Math.floor(rand() * list.length)];
const chance = (p) => rand() < p;
const weighted = (pairs) => {
  const total = pairs.reduce((sum, [, w]) => sum + w, 0);
  const r = rand() * total;
  let acc = 0;
  const hit = pairs.find(([, w]) => {
    acc += w;
    return r <= acc;
  });
  return (hit || pairs[pairs.length - 1])[0];
};

const DEFAULT_LOCATIONS = [
  'H1',
  'H3',
  'H4',
  'Panini',
  'Nagarjuna',
  'Maa Saraswati',
];
const DEFAULT_SLOTS = ['12:00 PM', '04:00 PM', '07:00 PM'];

// Garment -> [wash type, price] options. Prices vary by launderer below.
const GARMENTS = {
  Shirt: [
    ['Wash & Iron', 30],
    ['Dry Clean', 60],
    ['Iron Only', 12],
  ],
  'T-Shirt': [
    ['Wash & Fold', 20],
    ['Wash & Iron', 28],
  ],
  Trouser: [
    ['Wash & Iron', 40],
    ['Iron Only', 15],
    ['Dry Clean', 70],
  ],
  Jeans: [
    ['Wash & Fold', 45],
    ['Wash & Iron', 55],
  ],
  Kurta: [
    ['Wash & Iron', 35],
    ['Dry Clean', 80],
  ],
  Bedsheet: [
    ['Wash & Fold', 70],
    ['Wash & Iron', 85],
  ],
  Towel: [['Wash & Fold', 25]],
  Hoodie: [
    ['Wash & Fold', 60],
    ['Dry Clean', 110],
  ],
  Jacket: [['Dry Clean', 180]],
  Blanket: [['Dry Clean', 150]],
  Suit: [['Dry Clean', 220]],
  Saree: [['Dry Clean', 130]],
  'Track Pant': [['Wash & Fold', 30]],
  Shorts: [['Wash & Fold', 22]],
};
// How often students send each garment: shirts and tees dominate real orders.
const GARMENT_WEIGHT = {
  Shirt: 10,
  'T-Shirt': 12,
  Trouser: 7,
  Jeans: 6,
  Kurta: 4,
  Bedsheet: 3,
  Towel: 4,
  Hoodie: 3,
  Jacket: 1,
  Blanket: 1,
  Suit: 1,
  Saree: 1,
  'Track Pant': 4,
  Shorts: 4,
};

// username, shop-style display is the username; quality drives ratings.
const LAUNDERERS = [
  ['sparklewash_hub', 'Sparkle Wash Hub', 0.9, 30, 'busy'],
  ['freshfold_laundry', 'Fresh Fold Laundry', 0.86, 20, 'busy'],
  ['campus_dhobi', 'Campus Dhobi', 0.8, 15, 'busy'],
  ['crisp_and_clean', 'Crisp & Clean', 0.93, 40, 'normal'],
  ['urbanpress_co', 'Urban Press Co', 0.74, 25, 'normal'],
  ['bubblebox_wash', 'Bubblebox Wash', 0.7, 0, 'normal'],
  ['mehta_dry_cleaners', 'Mehta Dry Cleaners', 0.88, 50, 'normal'],
  ['lotus_laundromat', 'Lotus Laundromat', 0.66, 20, 'quiet'],
  ['quickpress_express', 'QuickPress Express', 0.6, 60, 'quiet'],
  ['gharwapsi_wash', 'Ghar Wapsi Wash', 0.78, 0, 'quiet'],
  ['whitecollar_care', 'White Collar Care', 0.82, 35, 'quiet'],
  ['sunrise_steam', 'Sunrise Steam Press', 0.72, 25, 'quiet'],
];
// Two stay unapproved so the admin approval queue has something to do.
const PENDING_LAUNDERERS = [
  ['tidytown_wash', 'Tidy Town Wash'],
  ['pureplay_laundry', 'Pureplay Laundry'],
];

const FIRST = [
  'Aarav',
  'Vivaan',
  'Aditya',
  'Rohan',
  'Karthik',
  'Arjun',
  'Siddharth',
  'Nikhil',
  'Rahul',
  'Amit',
  'Varun',
  'Harsh',
  'Manish',
  'Pranav',
  'Tejas',
  'Yash',
  'Ishaan',
  'Kunal',
  'Dev',
  'Sahil',
  'Ananya',
  'Priya',
  'Sneha',
  'Kavya',
  'Meera',
  'Ishita',
  'Riya',
  'Pooja',
  'Neha',
  'Divya',
  'Aditi',
  'Shruti',
  'Tanvi',
  'Nandini',
  'Aishwarya',
  'Sanjana',
  'Radhika',
  'Pallavi',
  'Mansi',
  'Kritika',
];
const LAST = [
  'Sharma',
  'Verma',
  'Iyer',
  'Reddy',
  'Nair',
  'Patel',
  'Gupta',
  'Singh',
  'Rao',
  'Kulkarni',
  'Joshi',
  'Mehta',
  'Menon',
  'Banerjee',
  'Chatterjee',
  'Desai',
  'Pillai',
  'Bhat',
  'Agarwal',
  'Kapoor',
  'Mishra',
  'Naidu',
  'Shetty',
  'Jain',
  'Thakur',
];
const BRANCHES = ['CS', 'EC', 'ME', 'CE', 'EE', 'CH', 'BT', 'MA'];

const REVIEW_COMMENTS = {
  5: [
    'Crisp ironing and back before the slot I picked.',
    'Clothes smelled fresh and nothing was missing. Will order again.',
    'Pickup was on time and the shirts came back spotless.',
    'Best laundry I have used on campus, tracking each item is great.',
    'Quick, careful and polite. Dry cleaning came out perfectly.',
    'Packed neatly, no shrinkage, fair price.',
  ],
  4: [
    'Good wash, delivery was a little late but they informed me.',
    'Clean clothes and good ironing. Pricing is fair.',
    'Everything came back fine, one shirt needed a re-iron.',
    'Solid service. Would like more pickup slots.',
  ],
  3: [
    'Average. Clothes were clean but delivery slipped by a day.',
    'Okay for the price, creases were not fully gone.',
    'Fine overall, communication could be better.',
  ],
  2: [
    'A stain stayed on my white shirt even after the wash.',
    'Late by two days and no update.',
  ],
  1: ['Missing a sock and the order came back damp.'],
};
// Keyed by rating so a two-star entry never reads like a compliment.
const FEEDBACK_MESSAGES = {
  5: [
    'Great service overall. Item tracking helped me know when to be in my room.',
    'Prices on the list were exactly what I paid, which I appreciate.',
    'The express service is worth it when you are in a hurry.',
  ],
  4: [
    'Very helpful when one shirt had a stain, they re-washed it for free.',
    'Pickup slots fill up very early, could they add an evening slot?',
    'Would love an option to pay on delivery.',
  ],
  3: [
    'Delivery was a day late during exam week. Otherwise fine.',
    'Clothes were clean but I had to ask twice for an update.',
  ],
  2: [
    'My jacket came back with a loose button. Reported to the launderer too.',
    'Delivery slipped by two days and there was no message about it.',
  ],
  1: ['A shirt was missing from the bag and nobody replied for a day.'],
};

const COUPONS = [
  {
    code: 'FIRSTWASH',
    discountType: 'percent',
    value: 15,
    minOrder: 100,
    maxDiscount: 60,
  },
  { code: 'HOSTEL40', discountType: 'flat', value: 40, minOrder: 250 },
  {
    code: 'MONSOON20',
    discountType: 'percent',
    value: 20,
    minOrder: 200,
    maxDiscount: 120,
  },
  {
    code: 'EXAMWEEK',
    discountType: 'flat',
    value: 25,
    minOrder: 150,
    active: false,
  },
];

const COUNTERS_NOTE = 'coupons and notifications';

const redactTarget = (uri) => {
  try {
    const u = new URL(uri);
    return `${u.protocol}//${u.host}${u.pathname}`;
  } catch (e) {
    return '(unparseable URI)';
  }
};
const slug = (s) => s.toLowerCase().replace(/[^a-z]/g, '');
const money = (n) => Math.round(n * 100) / 100;
const dayStr = (d) => d.toISOString().slice(0, 10);
const razorId = (prefix) => {
  const chars =
    'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let s = '';
  for (let i = 0; i < 14; i += 1) s += chars[Math.floor(rand() * chars.length)];
  return `${prefix}_${s}`;
};

// Phones are unique and must match ^(\+91|0)\d{10}$. A range far from the
// small seed script's +9190000001xx / 2xx keeps both usable together.
let phoneSeq = 0;
const nextPhone = () => {
  phoneSeq += 1;
  return `+9170${String(10000000 + phoneSeq).padStart(8, '0')}`;
};

const buildCatalog = (quality) => {
  const items = [];
  Object.entries(GARMENTS).forEach(([clothingType, options]) => {
    // Every launderer does the staples; specialists skip some of the rest.
    const staple = ['Shirt', 'T-Shirt', 'Trouser', 'Jeans'].includes(
      clothingType
    );
    if (!staple && chance(0.4)) return;
    options.forEach(([washType, base]) => {
      if (!staple && chance(0.25)) return;
      // Premium launderers charge a little more.
      const factor = 0.85 + quality * 0.3 + (rand() - 0.5) * 0.12;
      items.push({
        clothingType,
        washType,
        price: Math.max(8, Math.round((base * factor) / 5) * 5 || 10),
      });
    });
  });
  return items;
};

const priceCoupon = (coupon, subtotal) => {
  if (!coupon || subtotal < coupon.minOrder) return 0;
  let d =
    coupon.discountType === 'flat'
      ? coupon.value
      : (subtotal * coupon.value) / 100;
  if (coupon.maxDiscount && d > coupon.maxDiscount) d = coupon.maxDiscount;
  return money(Math.min(d, subtotal));
};

// Where an order is, given how long ago it was placed. Older orders are
// overwhelmingly finished; only the last few days hold open work.
const lifecycleFor = (ageDays) => {
  if (ageDays > 6) {
    return weighted([
      ['delivered', 94],
      ['cancelledAway', 0],
      ['picked', 3],
      ['accepted', 3],
    ]);
  }
  if (ageDays > 3) {
    return weighted([
      ['delivered', 70],
      ['picked', 18],
      ['accepted', 10],
      ['pending', 2],
    ]);
  }
  if (ageDays > 1) {
    return weighted([
      ['delivered', 35],
      ['picked', 30],
      ['accepted', 25],
      ['pending', 10],
    ]);
  }
  return weighted([
    ['delivered', 5],
    ['picked', 20],
    ['accepted', 35],
    ['pending', 40],
  ]);
};

const run = async () => {
  const { MONGO_URI } = process.env;
  if (!MONGO_URI) {
    logger.error('MONGO_URI is required to seed demo data.');
    process.exit(1);
  }
  logger.info(`Target database: ${redactTarget(MONGO_URI)}`);
  if (!WRITE) {
    logger.info(
      'Dry run. Would create ' +
        `${LAUNDERERS.length} approved + ${PENDING_LAUNDERERS.length} pending launderers, ` +
        `${STUDENT_COUNT} students, ~${DAYS} days of orders, reviews, feedback, ` +
        `${COUNTERS_NOTE}. Re-run with --yes to write.`
    );
    process.exit(0);
  }
  await mongoose.connect(MONGO_URI);

  // ---- Remove only what a previous run of this script created -------------
  const prior = await User.find(
    { email: { $regex: `${DOMAIN.replace('.', '\\.')}$` } },
    '_id'
  );
  const priorIds = prior.map((u) => u._id);
  if (priorIds.length) {
    const priorOrders = await Order.find(
      {
        $or: [{ user: { $in: priorIds } }, { launderer: { $in: priorIds } }],
      },
      '_id'
    );
    await Promise.all([
      CatalogItem.deleteMany({ launderer: { $in: priorIds } }),
      Review.deleteMany({ order: { $in: priorOrders.map((o) => o._id) } }),
      Feedback.deleteMany({
        $or: [{ student: { $in: priorIds } }, { launderer: { $in: priorIds } }],
      }),
      Notification.deleteMany({
        $or: [
          { user: { $in: priorIds } },
          { student: { $in: priorIds } },
          { launderer: { $in: priorIds } },
        ],
      }),
    ]);
    await Order.deleteMany({ _id: { $in: priorOrders.map((o) => o._id) } });
    await User.deleteMany({ _id: { $in: priorIds } });
  }
  await Coupon.deleteMany({ code: { $in: COUPONS.map((c) => c.code) } });

  // ---- Settings the app reads: keep any the admin already customised ------
  const settingValues = async (key, fallback) => {
    await Setting.updateOne(
      { key },
      { $setOnInsert: { key, values: fallback } },
      { upsert: true }
    );
    const s = await Setting.findOne({ key });
    return s.values.length ? s.values : fallback;
  };
  const locations = await settingValues('locations', DEFAULT_LOCATIONS);
  const globalSlots = await settingValues('timeSlots', DEFAULT_SLOTS);
  const taxValues = await settingValues('taxPercent', ['5']);
  const taxPercent = Number(taxValues[0]) || 0;

  // ---- Launderers + catalogs ----------------------------------------------
  // Random choices are drawn up front, synchronously, so the data stays
  // deterministic even though the inserts below run concurrently.
  const laundererPlans = LAUNDERERS.map(
    ([username, , quality, express, volume]) => {
      const slots =
        chance(0.5) || !globalSlots.length
          ? []
          : globalSlots.slice(0, int(2, globalSlots.length));
      const areas = chance(0.4)
        ? []
        : locations.filter(() => chance(0.75)).slice(0, 6);
      return {
        username,
        quality,
        express,
        volume,
        slots,
        areas,
        phone: nextPhone(),
        catalog: buildCatalog(quality),
      };
    }
  );
  const laundererDocs = await Promise.all(
    laundererPlans.map(async (plan) => {
      const doc = await User.create({
        username: plan.username,
        email: `${plan.username}${DOMAIN}`,
        password: PASSWORD,
        phone_number: plan.phone,
        role: 'launderer',
        approved: true,
        expressSurcharge: plan.express,
        availableTimeSlots: plan.slots,
        serviceAreas: plan.areas,
      });
      const catalog = await CatalogItem.insertMany(
        plan.catalog.map((c) => ({ ...c, launderer: doc._id }))
      );
      return { doc, quality: plan.quality, volume: plan.volume, catalog };
    })
  );
  await Promise.all(
    PENDING_LAUNDERERS.map(([username]) =>
      User.create({
        username,
        email: `${username}${DOMAIN}`,
        password: PASSWORD,
        phone_number: nextPhone(),
        role: 'launderer',
        approved: false,
      })
    )
  );

  // ---- Students ------------------------------------------------------------
  const usedNames = new Set();
  const students = [];
  while (students.length < STUDENT_COUNT) {
    const first = pick(FIRST);
    const last = pick(LAST);
    const handle = `${slug(first)}_${slug(last)}${int(1, 99)}`;
    if (!usedNames.has(handle)) {
      usedNames.add(handle);
      const year = int(20, 24);
      students.push({
        username: handle,
        email: `${handle}${DOMAIN}`,
        phone_number: nextPhone(),
        role: 'customer',
        hostel: pick(locations),
        room_number: String(int(1, 4) * 100 + int(1, 40)).padStart(3, '0'),
        roll_number: `${pick(BRANCHES)}${year}B${String(int(1, 180)).padStart(3, '0')}`,
        password: PASSWORD,
      });
    }
  }
  // create() (not insertMany) so each password goes through the hash hook.
  const studentDocs = await Promise.all(students.map((s) => User.create(s)));
  // Students are loyal: each has a couple of favourite launderers.
  const favourites = new Map(
    studentDocs.map((s) => [
      String(s._id),
      [pick(laundererDocs), pick(laundererDocs)],
    ])
  );

  // ---- Coupons -------------------------------------------------------------
  const couponDocs = await Coupon.insertMany(COUPONS);
  const liveCoupons = couponDocs.filter((c) => c.active);

  // ---- Orders --------------------------------------------------------------
  const now = Date.now();
  const orders = [];
  const meta = [];
  const volumeWeight = { busy: 3, normal: 2, quiet: 1 };
  const choices = laundererDocs.map((l) => [l, volumeWeight[l.volume]]);

  for (let day = DAYS; day >= 0; day -= 1) {
    // Busier mid-week and a visible growth trend toward today.
    const date = new Date(now - day * 86400000);
    const weekend = [0, 6].includes(date.getDay());
    const trend = 0.55 + ((DAYS - day) / DAYS) * 0.9;
    const count = Math.max(
      1,
      Math.round((weekend ? 6 : 11) * trend + (rand() - 0.5) * 4)
    );
    for (let n = 0; n < count; n += 1) {
      const student = pick(studentDocs);
      const fav = favourites.get(String(student._id));
      const chosen = chance(0.65) ? pick(fav) : weighted(choices);
      const { doc: laundererUser, catalog } = chosen;
      const home = chance(0.85);

      // 1-4 distinct catalog lines, quantities that match real bags.
      const lines = new Map();
      const lineCount = weighted([
        [1, 25],
        [2, 40],
        [3, 25],
        [4, 10],
      ]);
      for (let i = 0; i < lineCount; i += 1) {
        const garment = weighted(
          Object.keys(GARMENT_WEIGHT)
            .filter((g) => catalog.some((c) => c.clothingType === g))
            .map((g) => [g, GARMENT_WEIGHT[g]])
        );
        const options = catalog.filter((c) => c.clothingType === garment);
        const item = pick(options);
        const qty = ['Bedsheet', 'Blanket', 'Suit', 'Jacket', 'Saree'].includes(
          garment
        )
          ? int(1, 2)
          : int(2, 8);
        if (!lines.has(item._id.toString()))
          lines.set(item._id.toString(), [item, qty]);
      }
      const items = [...lines.values()].map(([c, qty]) => ({
        name: c.clothingType,
        washType: c.washType,
        quantity: qty,
        pricePerItem: c.price,
      }));
      const subtotal = items.reduce(
        (s, it) => s + it.pricePerItem * it.quantity,
        0
      );
      const express = laundererUser.expressSurcharge > 0 && chance(0.18);
      const expressCharge = express ? laundererUser.expressSurcharge : 0;
      const coupon = chance(0.22) ? pick(liveCoupons) : null;
      const discount = priceCoupon(coupon, subtotal);
      const couponApplied = discount > 0 ? coupon.code : '';
      const taxable = Math.max(0, subtotal + expressCharge - discount);
      const tax = money((taxable * taxPercent) / 100);
      const orderTotal = money(taxable + tax);

      // Time of day the order was placed: evenings are busiest.
      const placed = new Date(date);
      placed.setHours(
        weighted([
          [9, 2],
          [12, 2],
          [15, 2],
          [18, 4],
          [20, 5],
          [22, 2],
        ]),
        int(0, 59),
        int(0, 59),
        0
      );
      if (placed.getTime() > now) placed.setTime(now - int(5, 90) * 60000);
      const ageDays = (now - placed.getTime()) / 86400000;
      const state = lifecycleFor(ageDays);
      const delivered = state === 'delivered';
      const picked = delivered || state === 'picked';
      const accepted = picked || state === 'accepted';

      const slots = laundererUser.availableTimeSlots.length
        ? laundererUser.availableTimeSlots
        : globalSlots;
      const pickupDay = new Date(placed.getTime() + 86400000);
      const address = `${student.hostel}, Room ${student.room_number}`;
      // Delivered orders are almost always paid; a few were left unpaid, and
      // in-flight orders are normally not paid yet.
      const paid = delivered ? chance(0.9) : picked && chance(0.15);

      // Item stages follow the order: nothing starts before pickup, and
      // delivered orders have every line returned.
      const stageFor = () => {
        if (delivered) return 'returned';
        if (!picked) return 'pending';
        return weighted([
          ['pending', 20],
          ['washing', 45],
          ['ready', 35],
        ]);
      };

      const created = new Date(placed);
      const order = {
        user: student._id,
        launderer: laundererUser._id,
        items: items.map((it) => ({ ...it, stage: stageFor() })),
        fulfilmentMode: home ? 'home_pickup' : 'self_dropoff',
        pickupDate: dayStr(pickupDay),
        pickupTime: pick(slots),
        deliveryDate: dayStr(new Date(pickupDay.getTime() + 2 * 86400000)),
        deliveryTime: pick(slots),
        pickupAddress: home ? address : 'Self drop-off',
        deliveryAddress: address,
        subtotal,
        express,
        expressCharge,
        couponCode: couponApplied,
        discount,
        tax,
        orderTotal,
        acceptedStatus: accepted,
        pickUpStatus: picked,
        deliveredStatus: delivered,
        paid,
        razorpayOrderId: paid ? razorId('order') : '',
        paymentId: paid ? razorId('pay') : '',
        createdAt: created,
        updatedAt: new Date(
          Math.min(
            now,
            created.getTime() +
              int(1, Math.max(2, Math.floor(ageDays * 20))) * 3600000
          )
        ),
      };
      orders.push(order);
      meta.push({
        student,
        laundererUser,
        state,
        delivered,
        quality: chosen.quality,
      });
    }
  }

  // timestamps:false keeps the backdated createdAt/updatedAt exactly as built.
  const inserted = await Order.insertMany(orders, { timestamps: false });

  // ---- Reviews, order notifications ---------------------------------------
  const reviews = [];
  const notifications = [];
  inserted.forEach((order, i) => {
    const { student, laundererUser, state, delivered, quality } = meta[i];
    const code = String(order._id).slice(-6).toUpperCase();
    const base = new Date(order.createdAt);
    const note = (target, message, hoursLater) => {
      notifications.push({
        user: target,
        student: student._id,
        launderer: laundererUser._id,
        message,
        read:
          (now - base.getTime()) / 86400000 > 2 ? chance(0.85) : chance(0.3),
        createdAt: new Date(base.getTime() + hoursLater * 3600000),
        updatedAt: new Date(base.getTime() + hoursLater * 3600000),
      });
    };
    if (state !== 'pending') {
      note(student._id, `Your order #${code} has been accepted.`, int(1, 5));
    }
    if (delivered) {
      note(
        student._id,
        `Your order #${code} has been delivered. Do not forget to rate it.`,
        48
      );
    }

    if (delivered && chance(0.62)) {
      const rating = weighted([
        [5, quality * 60 + 10],
        [4, 30],
        [3, (1 - quality) * 25 + 4],
        [2, (1 - quality) * 12 + 1],
        [1, (1 - quality) * 6],
      ]);
      const when = new Date(base.getTime() + int(50, 120) * 3600000);
      reviews.push({
        launderer: laundererUser._id,
        student: student._id,
        order: order._id,
        rating,
        comment: chance(0.8) ? pick(REVIEW_COMMENTS[rating]) : '',
        createdAt: when < new Date() ? when : new Date(),
        updatedAt: when < new Date() ? when : new Date(),
      });
    }
  });
  await Review.insertMany(reviews, { timestamps: false });
  await Notification.insertMany(notifications, { timestamps: false });

  // ---- Private feedback to the admins --------------------------------------
  const admin = await User.findOne({ role: 'admin' }, '_id');
  const feedbacks = [];
  for (let i = 0; i < 28; i += 1) {
    const student = pick(studentDocs);
    const l = pick(laundererDocs);
    const rating = weighted([
      [5, 40],
      [4, 35],
      [3, 15],
      [2, 7],
      [1, 3],
    ]);
    const at = new Date(now - int(0, DAYS) * 86400000 - int(0, 20) * 3600000);
    feedbacks.push({
      student: student._id,
      launderer: l.doc._id,
      rating,
      message: pick(FEEDBACK_MESSAGES[rating]),
      createdAt: at,
      updatedAt: at,
    });
  }
  const feedbackDocs = await Feedback.insertMany(feedbacks, {
    timestamps: false,
  });
  if (admin) {
    await Notification.insertMany(
      feedbackDocs.slice(0, 12).map((f) => ({
        user: admin._id,
        forAdmin: true,
        feedback: f._id,
        student: f.student,
        launderer: f.launderer,
        message: `New feedback: ${f.rating}/5 - ${f.message.slice(0, 100)}`,
        read: chance(0.5),
        createdAt: f.createdAt,
        updatedAt: f.createdAt,
      })),
      { timestamps: false }
    );
  }

  logger.info(
    `Created ${laundererDocs.length} approved and ${PENDING_LAUNDERERS.length} pending launderers, ` +
      `${studentDocs.length} students, ${inserted.length} orders, ${reviews.length} reviews, ` +
      `${feedbackDocs.length} feedback entries, ${notifications.length} notifications, ` +
      `${couponDocs.length} coupons.`
  );
  logger.info(`Every demo account uses the password: ${PASSWORD}`);
  await mongoose.disconnect();
  process.exit(0);
};

run().catch((err) => {
  logger.error(`Demo seeding failed: ${err.message}`, { stack: err.stack });
  process.exit(1);
});
