// Where an order is in its life, in one place.
//
// The four lifecycle booleans (acceptedStatus, pickUpStatus, deliveredStatus)
// are still written and read by existing code and the UI, so they stay. The
// stored `status` is the single reading of them plus the two states they
// cannot express: rejected and cancelled. Those two are terminal and only
// `status` knows about them; every other state is always derived from the
// booleans, so the two can never disagree about how far an order got.
const ORDER_STATUSES = [
  'pending',
  'accepted',
  'picked_up',
  'delivered',
  'rejected',
  'cancelled',
];

// Nothing moves on from these. Both mean the work will not happen.
const TERMINAL_STATUSES = ['rejected', 'cancelled'];

// Which states an order may move to from each state. `delivered` and the two
// terminal states have no way out.
const TRANSITIONS = {
  pending: ['accepted', 'rejected', 'cancelled'],
  accepted: ['picked_up', 'rejected', 'cancelled'],
  picked_up: ['delivered'],
  delivered: [],
  rejected: [],
  cancelled: [],
};

// Furthest stage reached wins, so an inconsistent row still lands somewhere
// sensible. Ignores rejected/cancelled: the booleans cannot say those.
const deriveOrderStatus = (order) => {
  if (order.deliveredStatus) return 'delivered';
  if (order.pickUpStatus) return 'picked_up';
  if (order.acceptedStatus) return 'accepted';
  return 'pending';
};

// A terminal stored status is authoritative; anything else is read from the
// booleans. Also correct for rows written before `status` existed, which have
// no stored value at all.
const resolveOrderStatus = (order) =>
  TERMINAL_STATUSES.includes(order.status)
    ? order.status
    : deriveOrderStatus(order);

const isTerminalOrder = (order) =>
  TERMINAL_STATUSES.includes(resolveOrderStatus(order));

const canTransition = (from, to) =>
  Boolean(TRANSITIONS[from] && TRANSITIONS[from].includes(to));

module.exports = {
  ORDER_STATUSES,
  TERMINAL_STATUSES,
  TRANSITIONS,
  deriveOrderStatus,
  resolveOrderStatus,
  isTerminalOrder,
  canTransition,
};
