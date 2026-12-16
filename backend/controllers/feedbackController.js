const mongoose = require('mongoose');
const Feedback = require('../models/feedbackModel');
const Notification = require('../models/notificationModel');
const Order = require('../models/orderModel');
const User = require('../models/userModel');
const logger = require('../utils/logger');
const { isNonEmptyString } = require('../utils/validators');

// @desc    The launderers this student has ordered from, with the feedback
//          they have already sent about each
// @route   GET /feedback/mine
// @access  Private (customer)
const getMyFeedback = async (req, resp) => {
  try {
    const studentId = req.user.user_id;
    const [launderers, feedback] = await Promise.all([
      Order.aggregate([
        {
          $match: {
            user: new mongoose.Types.ObjectId(studentId),
          },
        },
        { $group: { _id: '$launderer', orders: { $sum: 1 } } },
        {
          $lookup: {
            from: 'User',
            localField: '_id',
            foreignField: '_id',
            as: 'u',
          },
        },
        { $unwind: '$u' },
        { $project: { _id: 0, username: '$u.username', orders: 1 } },
        { $sort: { username: 1 } },
      ]),
      Feedback.find({ student: studentId })
        .sort({ createdAt: -1 })
        .populate('launderer', 'username -_id')
        .lean(),
    ]);
    return resp.status(200).json({ launderers, feedback });
  } catch (err) {
    logger.error(`getMyFeedback error: ${err.message}`, { stack: err.stack });
    return resp.status(500).json({ message: 'Error loading your feedback' });
  }
};

// @desc    Send feedback about a launderer to the admins
// @route   POST /feedback
// @access  Private (customer who has ordered from that launderer)
const createFeedback = async (req, resp) => {
  try {
    const { launderer, rating, message } = req.body;
    const text = typeof message === 'string' ? message.trim() : '';
    const stars = Number(rating);

    if (!text) {
      return resp.status(400).json({ message: 'Feedback text is required' });
    }
    if (text.length > 1000) {
      return resp.status(400).json({ message: 'Feedback is too long' });
    }
    if (!Number.isInteger(stars) || stars < 1 || stars > 5) {
      return resp
        .status(400)
        .json({ message: 'Rating must be a whole number from 1 to 5' });
    }

    if (!isNonEmptyString(launderer)) {
      return resp.status(400).json({ message: 'A launderer is required' });
    }
    const laundererUser = await User.findOne({
      username: launderer,
      role: 'launderer',
    }).select('_id username');
    // Only a launderer this student has actually used — same rule as
    // notifications, so feedback cannot be aimed at arbitrary accounts.
    const hasOrder =
      laundererUser &&
      (await Order.exists({
        user: req.user.user_id,
        launderer: laundererUser._id,
      }));
    if (!hasOrder) {
      return resp.status(403).json({
        message: 'You can only give feedback on launderers you have used',
      });
    }

    const feedback = await Feedback.create({
      student: req.user.user_id,
      launderer: laundererUser._id,
      rating: stars,
      message: text,
    });
    await Notification.create({
      user: req.user.user_id,
      forAdmin: true,
      feedback: feedback._id,
      message: `${req.user.username} gave ${laundererUser.username} ${stars}/5: ${text.slice(0, 120)}${text.length > 120 ? '…' : ''}`,
    });

    return resp.status(201).json({ feedback });
  } catch (err) {
    logger.error(`createFeedback error: ${err.message}`, { stack: err.stack });
    return resp.status(500).json({ message: 'Error sending the feedback' });
  }
};

// @desc    All feedback, newest first
// @route   GET /admin/feedback
// @access  Private (admin, view only)
const listFeedback = async (req, resp) => {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(
      100,
      Math.max(1, Number.parseInt(req.query.limit, 10) || 25)
    );
    const [feedback, total] = await Promise.all([
      Feedback.find()
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('student', 'username -_id')
        .populate('launderer', 'username -_id')
        .lean(),
      Feedback.countDocuments(),
    ]);
    return resp.status(200).json({
      feedback,
      page,
      limit,
      total,
      pages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (err) {
    logger.error(`listFeedback error: ${err.message}`, { stack: err.stack });
    return resp.status(500).json({ message: 'Error fetching feedback' });
  }
};

module.exports = { getMyFeedback, createFeedback, listFeedback };
