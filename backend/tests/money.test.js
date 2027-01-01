const { toPaise, toRupees, percentOfPaise } = require('../utils/money');
const { computeDiscount } = require('../controllers/couponController');

describe('money helpers', () => {
  test('toPaise rounds a price that floating point misrepresents', () => {
    // 1.005 * 100 is 100.49999999999999 in IEEE-754.
    expect(toPaise(1.005)).toBe(101);
    expect(toPaise(0.1 + 0.2)).toBe(30);
    expect(toPaise(499.99)).toBe(49999);
    expect(toPaise(0)).toBe(0);
  });

  test('toRupees converts whole paise back', () => {
    expect(toRupees(49999)).toBe(499.99);
    expect(toRupees(0)).toBe(0);
  });

  test('percentOfPaise rounds to a whole paisa, half up', () => {
    expect(percentOfPaise(10000, 18)).toBe(1800);
    expect(percentOfPaise(10050, 5)).toBe(503); // 502.5
    expect(percentOfPaise(999, 2.5)).toBe(25); // 24.975
    expect(percentOfPaise(0, 18)).toBe(0);
  });
});

describe('coupon discount in paise', () => {
  test('percent discount is capped by maxDiscount', () => {
    const coupon = { discountType: 'percent', value: 10, maxDiscount: 30 };
    expect(computeDiscount(coupon, 500)).toBe(30);
  });

  test('percent discount rounds to a whole paisa', () => {
    const coupon = { discountType: 'percent', value: 15, maxDiscount: 0 };
    expect(computeDiscount(coupon, 33.33)).toBe(5); // 4.9995 -> 5.00
  });

  test('flat discount never exceeds the subtotal', () => {
    const coupon = { discountType: 'flat', value: 200, maxDiscount: 0 };
    expect(computeDiscount(coupon, 150)).toBe(150);
  });
});
