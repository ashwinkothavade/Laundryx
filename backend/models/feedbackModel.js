const mongoose = require('mongoose');

// What a student tells the platform about a launderer they have used. Distinct
// from a Review: a review rates one order and is shown publicly on the
// launderer's profile; feedback is private, goes to the admins, and is about
// the launderer as a whole.
const feedbackSchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    launderer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    rating: {
      type: Number,
      min: 1,
      max: 5,
      required: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },
  },
  { timestamps: true, collection: 'Feedback' }
);

feedbackSchema.index({ createdAt: -1 });
feedbackSchema.index({ student: 1, launderer: 1 });

module.exports = mongoose.model('Feedback', feedbackSchema);
