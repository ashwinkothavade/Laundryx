// Money is calculated in integer paise and only converted to rupees at the
// edges (stored fields and API responses stay in rupees). Adding rupee floats
// directly drifts (0.1 + 0.2), and the drift reaches the amount we charge.

// toPrecision first: 1.005 * 100 is 100.49999999999999 in floating point, so
// rounding it directly would silently charge 1 paise less than the price shown.
const roundHalfUp = (n) => Math.round(Number(n.toPrecision(12)));

const toPaise = (rupees) => roundHalfUp(Number(rupees) * 100);

const toRupees = (paise) => paise / 100;

// `percent` may be fractional (e.g. 2.5). The result is rounded to a whole
// paisa, the smallest unit that can actually be charged.
const percentOfPaise = (paise, percent) =>
  roundHalfUp((paise * Number(percent)) / 100);

module.exports = { toPaise, toRupees, percentOfPaise };
