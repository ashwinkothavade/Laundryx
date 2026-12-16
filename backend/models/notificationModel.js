const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      ref: 'User',
    },
    // Both parties are references. A username can change, and a notification
    // pointing at a name nobody holds is unreachable by its own recipient.
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    launderer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    // Addressed to the admins rather than to one user. Student feedback about
    // a launderer lands here; `feedback` points back at the full record.
    forAdmin: {
      type: Boolean,
      default: false,
      index: true,
    },
    feedback: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Feedback',
    },
    message: {
      type: String,
      required: true,
    },
    read: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    collection: 'Notification',
  }
);
// Inbox lookups filter by recipient; index the newest-first order so the sort
// does not scan every notification a user has ever received.
notificationSchema.index({ student: 1, createdAt: -1 });
notificationSchema.index({ launderer: 1, createdAt: -1 });

module.exports = mongoose.model('Notification', notificationSchema);
