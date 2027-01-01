const Order = require('../models/orderModel');
const User = require('../models/userModel');
const CatalogItem = require('../models/catalogModel');
const Setting = require('../models/settingModel');
const Review = require('../models/reviewModel');
const logger = require('../utils/logger');
const { validateCouponFor } = require('./couponController');
const { isNonEmptyString } = require('../utils/validators');
const { toPaise, toRupees, percentOfPaise } = require('../utils/money');
const { isTerminalOrder, resolveOrderStatus } = require('../utils/orderUtils');

// A paid, picked-up or delivered order is a financial/fulfilment record
// (rule 15): it may no longer be deleted, cancelled or rescheduled.
const isLockedOrder = (order) =>
  Boolean(order.paid || order.pickUpStatus || order.deliveredStatus);

// The launderer's own slots win; the global admin list is the fallback.
const slotsFor = (laundererUser, timeSetting) =>
  laundererUser.availableTimeSlots && laundererUser.availableTimeSlots.length
    ? laundererUser.availableTimeSlots
    : (timeSetting && timeSetting.values) || [];

// Tax is read from an admin-edited setting. A corrupt value must not turn
// every order total into NaN (and every order into a 500), so fall back to 0.
const readTaxPercent = (taxSetting) => {
  if (!taxSetting || !taxSetting.values.length) return 0;
  const percent = Number(taxSetting.values[0]);
  if (!Number.isFinite(percent) || percent < 0 || percent > 100) {
    logger.error(
      `Ignoring invalid taxPercent setting: ${taxSetting.values[0]}`
    );
    return 0;
  }
  return percent;
};
// @desc    Get all orders of a student
// @route   GET /student/orders
// @access  Private
const getStudentOrders = async (req, resp) => {
  try {
    const decodedToken = req.user;
    const studentId = decodedToken.user_id; // avoiding database call by storing the user_id in the token
    // Newest first: without a sort, Mongo returns natural order, so a student
    // with a few dozen orders saw them in no order a person could rely on.
    const result = await Order.find({ user: studentId })
      .sort({ createdAt: -1 })
      .populate('launderer', 'username phone_number')
      .lean();
    // The client used to learn which orders were rated only from the ones it
    // rated in the current session, so every already-rated order offered a
    // "Rate" button that could only end in a 409.
    const reviews = await Review.find(
      { student: studentId, order: { $in: result.map((o) => o._id) } },
      'order'
    ).lean();
    const reviewed = new Set(reviews.map((r) => String(r.order)));
    resp.status(200).json({
      orders: result.map((o) => ({
        ...o,
        // lean() skips the model's getter, so resolve it here.
        status: resolveOrderStatus(o),
        reviewed: reviewed.has(String(o._id)),
      })),
    });
  } catch (err) {
    logger.error(err.message, { stack: err.stack });
    resp.status(500).json({
      message: 'Error fetching the orders',
    });
  }
};

// @desc    Create a new order
// @route   POST /student/createorder
// @access  Private
const createStudentOrder = async (req, resp) => {
  try {
    const decodedToken = req.user;
    const studentId = decodedToken.user_id; // avoiding database call by storing the user_id in the token
    if (decodedToken.role !== 'customer') {
      return resp.status(401).json({
        message: 'User does not have access rights',
      });
    }
    const {
      items,
      deliveryDate,
      deliveryTime,
      pickupAddress,
      deliveryAddress,
      pickupDate,
      pickupTime,
      launderer,
      fulfilmentMode = 'home_pickup',
      express = false,
      couponCode = '',
    } = req.body;
    // Backend validation — never trust the client. The frontend also validates,
    // but that is bypassable, so the required fields are re-checked here.
    if (!Array.isArray(items) || items.length === 0) {
      return resp.status(400).json({
        message: 'Order must contain at least one item',
      });
    }
    if (!['home_pickup', 'self_dropoff'].includes(fulfilmentMode)) {
      return resp.status(400).json({ message: 'Invalid fulfilment mode' });
    }
    const isHomePickup = fulfilmentMode === 'home_pickup';
    const requiredFields = {
      deliveryDate,
      deliveryTime,
      pickupDate,
      pickupTime,
      launderer,
      // Home pickup/delivery needs real addresses; self drop-off does not.
      ...(isHomePickup ? { pickupAddress, deliveryAddress } : {}),
    };
    const missingField = Object.keys(requiredFields).find(
      (key) => !requiredFields[key]
    );
    if (missingField) {
      return resp.status(400).json({
        message: `Missing required field: ${missingField}`,
      });
    }
    // Strings only: these reach Mongo filters and string fields, where an
    // object such as {"$ne": ""} would be read as an operator.
    const textFields = [
      deliveryDate,
      deliveryTime,
      pickupDate,
      pickupTime,
      launderer,
      ...(isHomePickup ? [pickupAddress, deliveryAddress] : []),
    ];
    if (!textFields.every(isNonEmptyString)) {
      return resp.status(400).json({
        message: 'Dates, times, addresses and launderer must be text',
      });
    }
    const laundererUser = await User.findOne({
      username: launderer,
      role: 'launderer',
      approved: true,
    });
    if (!laundererUser) {
      return resp.status(404).json({
        message: 'Launderer not found or not accepting orders',
      });
    }

    // Validate addresses and time slots against the dynamic, admin-managed
    // settings (nothing is hardcoded, and the client can't invent values).
    const [locationSetting, timeSetting, taxSetting] = await Promise.all([
      Setting.findOne({ key: 'locations' }),
      Setting.findOne({ key: 'timeSlots' }),
      Setting.findOne({ key: 'taxPercent' }),
    ]);
    const taxPercent = readTaxPercent(taxSetting);
    const locations = locationSetting ? locationSetting.values : [];
    // Prefer the launderer's own available slots; fall back to the global ones.
    const timeSlots = slotsFor(laundererUser, timeSetting);
    // For self drop-off the student handles the hand-off at the launderer, so
    // no home addresses are validated or stored.
    const resolvedPickupAddress = isHomePickup
      ? pickupAddress
      : 'At launderer (self drop-off)';
    const resolvedDeliveryAddress = isHomePickup
      ? deliveryAddress
      : 'At launderer (self collect)';
    if (
      isHomePickup &&
      ![pickupAddress, deliveryAddress].every((a) => locations.includes(a))
    ) {
      return resp
        .status(400)
        .json({ message: 'Invalid pickup/delivery location' });
    }
    // A launderer who states the areas they cover only receives orders from
    // those areas. An empty list is "no stated restriction", not "nowhere".
    const areas = laundererUser.serviceAreas || [];
    if (isHomePickup && areas.length && !areas.includes(pickupAddress)) {
      return resp.status(400).json({
        message: `${launderer} does not collect from ${pickupAddress}`,
      });
    }
    if (![pickupTime, deliveryTime].every((t) => timeSlots.includes(t))) {
      return resp.status(400).json({ message: 'Invalid pickup/delivery time' });
    }

    // Price every item from the chosen launderer's catalog server-side, so the
    // client cannot tamper with prices or the order total.
    const catalog = await CatalogItem.find({ launderer: laundererUser._id });
    const priceOf = new Map(
      catalog.map((c) => [`${c.clothingType}||${c.washType}`, c.price])
    );
    let subtotalPaise = 0;
    const pricedItems = [];
    for (let i = 0; i < items.length; i += 1) {
      const { name, washType, quantity } = items[i];
      const qty = Number(quantity);
      if (
        !isNonEmptyString(name) ||
        !isNonEmptyString(washType) ||
        !Number.isInteger(qty) ||
        qty <= 0
      ) {
        return resp
          .status(400)
          .json({ message: 'Each item needs a name, wash type and quantity' });
      }
      const price = priceOf.get(`${name}||${washType}`);
      if (price === undefined) {
        return resp.status(400).json({
          message: `"${name} (${washType})" is not offered by this launderer`,
        });
      }
      subtotalPaise += toPaise(price) * qty;
      pricedItems.push({ name, washType, quantity: qty, pricePerItem: price });
    }

    // Express surcharge (only if the launderer offers it) and coupon discount
    // are both resolved server-side; the client can't set the price.
    const wantsExpress = express === true && laundererUser.expressSurcharge > 0;
    const expressPaise = wantsExpress
      ? toPaise(laundererUser.expressSurcharge)
      : 0;
    const subtotal = toRupees(subtotalPaise);
    const couponResult = await validateCouponFor(couponCode, subtotal);
    const discountPaise = couponResult.valid
      ? toPaise(couponResult.discount)
      : 0;
    const taxablePaise = Math.max(
      0,
      subtotalPaise + expressPaise - discountPaise
    );
    const taxPaise = percentOfPaise(taxablePaise, taxPercent);

    const expressCharge = toRupees(expressPaise);
    const discount = toRupees(discountPaise);
    const tax = toRupees(taxPaise);
    const orderTotal = toRupees(taxablePaise + taxPaise);

    const order = new Order({
      user: studentId,
      items: pricedItems,
      fulfilmentMode,
      deliveryDate,
      deliveryTime,
      pickupAddress: resolvedPickupAddress,
      deliveryAddress: resolvedDeliveryAddress,
      status: 'pending',
      subtotal,
      express: wantsExpress,
      expressCharge,
      couponCode: couponResult.valid ? couponResult.code : '',
      discount,
      tax,
      orderTotal,
      pickupDate,
      pickupTime,
      // The reference, not the username the client sent.
      launderer: laundererUser._id,
    });
    await order.save();
    // Hand back the launderer's name rather than a bare id, matching what the
    // order lists return.
    await order.populate('launderer', 'username phone_number');
    resp.status(201).json({
      order: order,
    });
  } catch (err) {
    logger.error(err.message, { stack: err.stack });
    resp.status(500).json({
      message: 'Error creating the order',
    });
  }
};

// @desc    Update the pickup status of an order
// @route   PUT /student/updatepickupstatus/:order_id
// @access  Private
const updatePickupStatus = async (req, resp) => {
  try {
    const { order } = req;
    if (isTerminalOrder(order)) {
      return resp.status(409).json({
        message: `A ${resolveOrderStatus(order)} order cannot be picked up`,
      });
    }
    if (order.acceptedStatus === false) {
      return resp.status(400).json({
        message: 'Order not accepted yet',
      });
    }
    if (order.pickUpStatus === true) {
      return resp.status(400).json({
        message: 'Order already picked up',
      });
    }
    order.pickUpStatus = true;
    await order.save();
    // req.order comes from loadOrder, which deliberately does NOT populate —
    // the authorization check compares ids and a populated document would not
    // compare. The client replaces its copy of the order with what we return,
    // so the name has to be resolved here instead.
    await order.populate('launderer', 'username phone_number');
    resp.status(200).json({
      message: 'Pickup status updated successfully',
      updatedOrder: order,
    });
  } catch (err) {
    logger.error(err.message, { stack: err.stack });
    resp.status(500).json({
      message: 'Error updating the pickup status',
    });
  }
};

// @desc    Delete an order
// @route   DELETE /student/deleteorder/:order_id
// @access  Private
const deleteOrder = async (req, resp) => {
  try {
    const { order } = req;
    if (isLockedOrder(order)) {
      return resp.status(409).json({
        message: 'A paid, picked-up or delivered order cannot be deleted',
      });
    }

    await Order.findByIdAndDelete(order._id);

    resp.status(200).json({
      message: 'Order deleted successfully',
      order,
    });
  } catch (err) {
    logger.error(err.message, { stack: err.stack });
    resp.status(500).json({
      message: 'Error deleting the order',
    });
  }
};

// @desc    Update the delivery status of an order
// @route   PUT /student/updatedeliverystatus/:order_id
// @access  Private
const updateDeliveryStatus = async (req, resp) => {
  try {
    const { order } = req;
    if (isTerminalOrder(order)) {
      return resp.status(409).json({
        message: `A ${resolveOrderStatus(order)} order cannot be delivered`,
      });
    }
    if (order.pickUpStatus === false) {
      return resp.status(400).json({
        message: 'Order not picked up yet',
      });
    }
    if (order.acceptedStatus === false) {
      return resp.status(400).json({
        message: 'Order not accepted yet',
      });
    }
    if (order.deliveredStatus === true) {
      return resp.status(400).json({
        message: 'Order already delivered',
      });
    }
    order.deliveredStatus = true;
    await order.save();
    await order.populate('launderer', 'username phone_number');
    resp.status(200).json({
      message: 'Delivery status updated successfully',
      updatedOrder: order,
    });
  } catch (err) {
    logger.error(err.message, { stack: err.stack });
    resp.status(500).json({
      message: 'Error updating the delivery status',
    });
  }
};

// @desc    Reschedule an order (before pickup)
// @route   PUT /student/reschedule/:order_id
// @access  Private (student, owner)
const rescheduleOrder = async (req, resp) => {
  try {
    const { order } = req;
    if (isTerminalOrder(order)) {
      return resp.status(409).json({
        message: `A ${resolveOrderStatus(order)} order cannot be rescheduled`,
      });
    }
    if (isLockedOrder(order)) {
      // 400 (not 409 like cancel/delete) keeps the status this route already
      // returned for a picked-up order.
      return resp.status(400).json({
        message: 'A paid, picked-up or delivered order cannot be rescheduled',
      });
    }
    const { pickupDate, pickupTime, deliveryDate, deliveryTime } = req.body;
    const given = { pickupDate, pickupTime, deliveryDate, deliveryTime };
    if (
      Object.values(given).some((v) => v !== undefined && !isNonEmptyString(v))
    ) {
      return resp
        .status(400)
        .json({ message: 'Dates and times must be non-empty text' });
    }
    // The same slot rule as order creation: the client cannot invent a time
    // the launderer does not offer.
    const [laundererUser, timeSetting] = await Promise.all([
      User.findById(order.launderer).select('availableTimeSlots').lean(),
      Setting.findOne({ key: 'timeSlots' }),
    ]);
    const timeSlots = slotsFor(laundererUser || {}, timeSetting);
    if (
      [pickupTime, deliveryTime].some(
        (t) => t !== undefined && !timeSlots.includes(t)
      )
    ) {
      return resp.status(400).json({ message: 'Invalid pickup/delivery time' });
    }
    if (pickupDate) order.pickupDate = pickupDate;
    if (pickupTime) order.pickupTime = pickupTime;
    if (deliveryDate) order.deliveryDate = deliveryDate;
    if (deliveryTime) order.deliveryTime = deliveryTime;
    await order.save();
    await order.populate('launderer', 'username phone_number');
    return resp
      .status(200)
      .json({ message: 'Order rescheduled', updatedOrder: order });
  } catch (err) {
    logger.error(`rescheduleOrder error: ${err.message}`, { stack: err.stack });
    return resp.status(500).json({ message: 'Error rescheduling the order' });
  }
};

// @desc    Cancel an order (before pickup)
// @route   PUT /student/cancelorder/:order_id
// @access  Private (student, owner)
const cancelOrder = async (req, resp) => {
  try {
    const { order } = req;
    if (isTerminalOrder(order)) {
      return resp.status(409).json({
        message: `Order is already ${resolveOrderStatus(order)}`,
      });
    }
    if (isLockedOrder(order)) {
      return resp.status(409).json({
        message: 'A paid, picked-up or delivered order cannot be cancelled',
      });
    }
    // Cancelling used to delete the order, so the launderer and the student's
    // own history simply lost it. It is kept and marked instead; deleting is a
    // separate, explicit action (deleteOrder).
    order.status = 'cancelled';
    await order.save();
    await order.populate('launderer', 'username phone_number');
    return resp.status(200).json({ message: 'Order cancelled', order });
  } catch (err) {
    logger.error(`cancelOrder error: ${err.message}`, { stack: err.stack });
    return resp.status(500).json({ message: 'Error cancelling the order' });
  }
};

// @desc    Get the launderers
// @route   GET /student/launderers
// @access  Private
const getAllLaunderers = async (req, resp) => {
  try {
    // Unapproved launderers were listed here, so a student could pick one and
    // only then be told the order could not be placed — createStudentOrder
    // has always required approved: true. The list now matches what can
    // actually be ordered from.
    const launderers = await User.find({
      role: 'launderer',
      approved: true,
    })
      .select(
        'username phone_number serviceAreas availableTimeSlots expressSurcharge'
      )
      .lean();

    // Read the student's hostel from the record rather than the token: the
    // token carries whatever hostel was set at sign-in, so a student who just
    // filled their profile in would otherwise be filtered against a stale one.
    const student = await User.findById(req.user.user_id)
      .select('hostel')
      .lean();
    const hostel = student?.hostel || '';

    const serves = (launderer) => {
      const areas = launderer.serviceAreas || [];
      if (!areas.length) return true; // no stated restriction
      if (!hostel) return true; // nothing to filter against yet
      return areas.includes(hostel);
    };

    const laundererDetails = launderers.filter(serves).map((launderer) => ({
      username: launderer.username,
      phone_number: launderer.phone_number,
      serviceAreas: launderer.serviceAreas || [],
      availableTimeSlots: launderer.availableTimeSlots || [],
      expressSurcharge: launderer.expressSurcharge || 0,
    }));

    return resp.status(200).json({
      launderers: laundererDetails,
      hostel,
    });
  } catch (err) {
    logger.error(`getAllLaunderers error: ${err.message}`, {
      stack: err.stack,
    });
    return resp.status(500).json({
      message: 'Error fetching the launderers',
    });
  }
};

module.exports = {
  getStudentOrders,
  createStudentOrder,
  updatePickupStatus,
  deleteOrder,
  updateDeliveryStatus,
  rescheduleOrder,
  cancelOrder,
  getAllLaunderers,
};
