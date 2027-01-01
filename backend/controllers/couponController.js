const Coupon = require('../models/couponModel');
const logger = require('../utils/logger');
const { isObjectId } = require('../utils/validators');
const { toPaise, toRupees, percentOfPaise } = require('../utils/money');

// Pure helper: the discount a coupon yields on a given subtotal.
const computeDiscount = (coupon, subtotal) => {
  const subtotalPaise = toPaise(subtotal);
  if (coupon.discountType === 'flat') {
    return toRupees(Math.min(toPaise(coupon.value), subtotalPaise));
  }
  let discount = percentOfPaise(subtotalPaise, coupon.value);
  if (coupon.maxDiscount > 0) {
    discount = Math.min(discount, toPaise(coupon.maxDiscount));
  }
  return toRupees(discount);
};

// Shared validation used by both the preview endpoint and order creation.
const validateCouponFor = async (code, subtotal) => {
  if (!code) return { valid: false, discount: 0, message: 'No coupon' };
  const coupon = await Coupon.findOne({ code: String(code).toUpperCase() });
  if (!coupon || !coupon.active) {
    return { valid: false, discount: 0, message: 'Invalid coupon' };
  }
  if (coupon.expiresAt && coupon.expiresAt.getTime() < Date.now()) {
    return { valid: false, discount: 0, message: 'Coupon expired' };
  }
  if (subtotal < coupon.minOrder) {
    return {
      valid: false,
      discount: 0,
      message: `Minimum order of ₹${coupon.minOrder} required`,
    };
  }
  return {
    valid: true,
    discount: computeDiscount(coupon, subtotal),
    code: coupon.code,
    message: 'Coupon applied',
  };
};

// @desc    Preview a coupon against a subtotal
// @route   GET /coupons/:code?subtotal=NN
// @access  Private
const previewCoupon = async (req, resp) => {
  try {
    const subtotal = Number(req.query.subtotal) || 0;
    const result = await validateCouponFor(req.params.code, subtotal);
    return resp.status(200).json(result);
  } catch (err) {
    logger.error(`previewCoupon error: ${err.message}`, { stack: err.stack });
    return resp.status(500).json({ message: 'Error checking coupon' });
  }
};

// @desc    Create a coupon
// @route   POST /admin/coupons
// @access  Private (admin)
const createCoupon = async (req, resp) => {
  try {
    const { code, discountType, value, minOrder, maxDiscount, expiresAt } =
      req.body;
    if (
      typeof code !== 'string' ||
      !code.trim() ||
      !['percent', 'flat'].includes(discountType)
    ) {
      return resp
        .status(400)
        .json({ message: 'code and a valid discountType are required' });
    }
    // A zero coupon does nothing, and a percent coupon above 100 would drive
    // order totals to 0 (an unpayable order, see POST /payment).
    if (!Number.isFinite(value) || value <= 0) {
      return resp.status(400).json({ message: 'Invalid discount value' });
    }
    if (discountType === 'percent' && value > 100) {
      return resp
        .status(400)
        .json({ message: 'A percent discount cannot exceed 100' });
    }
    const isAmount = (n) =>
      n === undefined || n === null || (Number.isFinite(n) && n >= 0);
    if (!isAmount(minOrder) || !isAmount(maxDiscount)) {
      return resp.status(400).json({
        message: 'minOrder and maxDiscount must be non-negative numbers',
      });
    }
    let expiry;
    if (expiresAt !== undefined && expiresAt !== null && expiresAt !== '') {
      expiry = typeof expiresAt === 'string' ? new Date(expiresAt) : null;
      if (!expiry || Number.isNaN(expiry.getTime())) {
        return resp.status(400).json({ message: 'Invalid expiry date' });
      }
    }
    const coupon = await Coupon.create({
      code: code.trim(),
      discountType,
      value,
      minOrder: minOrder || 0,
      maxDiscount: maxDiscount || 0,
      expiresAt: expiry,
    });
    return resp.status(201).json({ coupon });
  } catch (err) {
    if (err.code === 11000) {
      return resp.status(409).json({ message: 'That code already exists' });
    }
    logger.error(`createCoupon error: ${err.message}`, { stack: err.stack });
    return resp.status(500).json({ message: 'Error creating coupon' });
  }
};

// @desc    List all coupons
// @route   GET /admin/coupons
// @access  Private (admin)
const listCoupons = async (req, resp) => {
  try {
    const coupons = await Coupon.find().sort({ createdAt: -1 });
    return resp.status(200).json({ coupons });
  } catch (err) {
    logger.error(`listCoupons error: ${err.message}`, { stack: err.stack });
    return resp.status(500).json({ message: 'Error fetching coupons' });
  }
};

// @desc    Delete a coupon
// @route   DELETE /admin/coupons/:id
// @access  Private (admin)
const deleteCoupon = async (req, resp) => {
  try {
    if (!isObjectId(req.params.id)) {
      return resp.status(400).json({ message: 'Invalid id' });
    }
    const coupon = await Coupon.findByIdAndDelete(req.params.id);
    if (!coupon) return resp.status(404).json({ message: 'Coupon not found' });
    return resp
      .status(200)
      .json({ message: 'Coupon deleted', id: req.params.id });
  } catch (err) {
    logger.error(`deleteCoupon error: ${err.message}`, { stack: err.stack });
    return resp.status(500).json({ message: 'Error deleting coupon' });
  }
};

module.exports = {
  validateCouponFor,
  computeDiscount,
  previewCoupon,
  createCoupon,
  listCoupons,
  deleteCoupon,
};
