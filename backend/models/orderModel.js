const mongoose = require('mongoose');
const {
  ORDER_STATUSES,
  deriveOrderStatus,
  resolveOrderStatus,
} = require('../utils/orderUtils');

// Ordered: an item moves forward through these, and the UI reads progress
// from the index rather than from a pile of booleans.
const ITEM_STAGES = ['pending', 'washing', 'ready', 'returned'];

// Clothing and wash types are no longer a fixed list — they come from each
// launderer's catalog, so these are free-form strings rather than enums.
const itemSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
  },
  quantity: {
    type: Number,
    required: true,
  },
  washType: {
    type: String,
    required: true,
  },
  pricePerItem: {
    type: Number,
    required: true,
  },
  // Where this line of the order has got to inside the laundry. The order's
  // own booleans say where the *order* is (accepted, picked up, delivered);
  // they cannot say that the shirts are done while the bedsheets are still
  // in the wash, which is the thing students actually ask about.
  //
  // One stage covers the whole line, so "Shirt x 5" moves together. Tracking
  // part of a line would mean a count per stage rather than a single value.
  stage: {
    type: String,
    enum: ITEM_STAGES,
    default: 'pending',
  },
});

const orderSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      ref: 'User',
    },
    items: [itemSchema],
    // How the order reaches the launderer:
    //  - home_pickup: the launderer collects it from the student's address
    //  - self_dropoff: the student drops it at the launderer themselves
    fulfilmentMode: {
      type: String,
      enum: ['home_pickup', 'self_dropoff'],
      default: 'home_pickup',
    },
    pickupDate: {
      type: String,
      required: true,
    },
    pickupTime: {
      type: String,
      required: true,
    },
    deliveryDate: {
      type: String,
      required: true,
    },
    deliveryTime: {
      type: String,
      required: true,
    },
    pickupAddress: {
      type: String,
      required: true,
    },
    deliveryAddress: {
      type: String,
      required: true,
    },
    // Pricing breakdown. orderTotal is the final payable amount:
    //   orderTotal = subtotal + expressCharge - discount
    subtotal: Number,
    express: {
      type: Boolean,
      default: false,
    },
    expressCharge: {
      type: Number,
      default: 0,
    },
    couponCode: {
      type: String,
      default: '',
    },
    discount: {
      type: Number,
      default: 0,
    },
    tax: {
      type: Number,
      default: 0,
    },
    orderTotal: Number,
    // accept -> pickup -> delivered -> pay (for security concerns, we can add a payment gateway to the app to make sure the payment is done before the delivery is made)
    acceptedStatus: {
      type: Boolean,
      default: false,
    },
    deliveredStatus: {
      type: Boolean,
      default: false,
    },
    pickUpStatus: {
      type: Boolean,
      default: false,
    },
    paid: {
      type: Boolean,
      default: false,
    },
    // No schema default, on purpose: a default is applied when an old row with
    // no `status` is read, which would report every existing accepted order as
    // pending. New orders get theirs in the pre-validate hook below.
    //
    // The getter is what makes the booleans and this field impossible to
    // disagree: only rejected/cancelled are read from storage.
    status: {
      type: String,
      enum: ORDER_STATUSES,
      get(stored) {
        return resolveOrderStatus({ ...this.toObject(), status: stored });
      },
    },
    // The Razorpay order this order's payment was initiated against. Payment
    // confirmation looks our order up by THIS value rather than trusting an
    // order id supplied by the client, so a signature obtained for one payment
    // cannot be replayed against a different order.
    razorpayOrderId: {
      type: String,
      default: '',
      index: true,
    },
    paymentId: {
      type: String,
      default: '',
    },
    // A reference, not the launderer's username. The username is editable, so
    // storing it here made a mutable value into a foreign key: renaming
    // yourself detached every order you had ever taken. CatalogItem and Review
    // already referenced the launderer by _id; this brings Order in line.
    launderer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
    collection: 'Order',
    // Expose the derived `status` in API responses. `id` is switched off so
    // turning virtuals on does not also add a duplicate of `_id` to every order.
    id: false,
    toJSON: { getters: true },
  }
);

// A new order starts from whatever its booleans say (normally pending; a
// seeded or imported order may already be further along). Existing orders are
// filled in by scripts/backfillOrderStatus.js.
orderSchema.pre('validate', function setInitialStatus(next) {
  if (this.isNew && !this.get('status', null, { getters: false })) {
    this.status = deriveOrderStatus(this);
  }
  next();
});

// Keep the stored copy in step with the booleans whenever they are saved, so
// it can be queried. Terminal states are never overwritten.
orderSchema.pre('save', function syncStatus(next) {
  const stored = this.get('status', null, { getters: false });
  if (
    !this.isNew &&
    (this.isModified('acceptedStatus') ||
      this.isModified('pickUpStatus') ||
      this.isModified('deliveredStatus')) &&
    !this.isModified('status') &&
    stored !== 'rejected' &&
    stored !== 'cancelled'
  ) {
    this.status = deriveOrderStatus(this);
  }
  next();
});

// The two access patterns that carry all the traffic, neither of which was
// indexed — every student opening their orders and every launderer opening
// their queue was a full collection scan.
//
//   { user }                      -> a student's own orders
//   { user, launderer }           -> the scoped history a launderer may see
// A compound index serves both, because a query on a prefix of the key uses it.
orderSchema.index({ user: 1, launderer: 1 });

// A student's own list, newest first, so that sort is served by the index too.
orderSchema.index({ user: 1, createdAt: -1 });

// A launderer's own queue, newest first — the sort is part of the index so
// the server does not have to collect and sort the whole result set.
orderSchema.index({ launderer: 1, createdAt: -1 });

// The admin console lists every order newest first, with no filter to narrow
// it; without this that sort reads the whole collection.
orderSchema.index({ createdAt: -1 });

// The admin console filters orders by status, newest first.
orderSchema.index({ status: 1, createdAt: -1 });

const Order = mongoose.model('Order', orderSchema);

module.exports = Order;
module.exports.ITEM_STAGES = ITEM_STAGES;
