// Where an order is in its life, in one place. The four lifecycle booleans
// were each interpreted separately by the frontend (format.js) and by the
// admin filters, so "picked up" meant slightly different things in each. They
// remain the stored truth; this is the single reading of them, and the furthest
// stage reached wins so an inconsistent row still lands somewhere sensible.
const ORDER_STATUSES = ['pending', 'accepted', 'picked_up', 'delivered'];

const deriveOrderStatus = (order) => {
  if (order.deliveredStatus) return 'delivered';
  if (order.pickUpStatus) return 'picked_up';
  if (order.acceptedStatus) return 'accepted';
  return 'pending';
};

module.exports = { ORDER_STATUSES, deriveOrderStatus };
