const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const nodemailer = require('nodemailer');
const User = require('../models/userModel');
const authUtils = require('../utils/authUtils');
const logger = require('../utils/logger');
const {
  PASSWORD_PATTERN,
  PASSWORD_MESSAGE,
  isNonEmptyString,
} = require('../utils/validators');

// Roles a visitor may pick for themselves. Admins come only from seed:admin.
const SIGNUP_ROLES = ['customer', 'launderer'];

const maxAge = 86400; // 24 hours in seconds

// @desc    Get all launderers
// @route   GET /launderers
// Public fields only: this is open to every signed-in user, so emails and
// internal ids must not leak.
// @access  Private
const getAllLaunderers = async (req, resp) => {
  try {
    // Students only ever see approved launderers.
    const launderers = await User.find({
      role: 'launderer',
      approved: true,
    }).select(
      'username phone_number serviceAreas availableTimeSlots expressSurcharge -_id'
    );
    resp.status(200).json(launderers);
  } catch (err) {
    logger.error(`getAllLaunderers error: ${err.message}`, {
      stack: err.stack,
    });
    resp.status(500).json({ message: 'Error fetching launderers' });
  }
};
// @desc    Directory of approved launderers with rating + price range + items
// @route   GET /launderers/directory
// @access  Private
const getLaundererDirectory = async (req, resp) => {
  try {
    // This is the list students actually choose from, so service-area
    // filtering belongs here. The hostel is read from the record rather than
    // the token, which carries whatever was set at sign-in.
    const stages = [{ $match: { role: 'launderer', approved: true } }];

    if (req.user.role === 'customer') {
      const student = await User.findById(req.user.user_id)
        .select('hostel')
        .lean();
      const hostel = student?.hostel || '';
      if (hostel) {
        stages.push({
          $match: {
            $or: [
              // Launderers who state no areas are unrestricted — including
              // those created before the field existed.
              { serviceAreas: { $exists: false } },
              { serviceAreas: { $size: 0 } },
              { serviceAreas: hostel },
            ],
          },
        });
      }
    }

    const directory = await User.aggregate([
      ...stages,
      {
        $lookup: {
          from: 'CatalogItem',
          localField: '_id',
          foreignField: 'launderer',
          as: 'catalog',
        },
      },
      {
        $lookup: {
          from: 'Review',
          localField: '_id',
          foreignField: 'launderer',
          as: 'reviews',
        },
      },
      {
        $project: {
          _id: 0,
          username: 1,
          phone_number: 1,
          serviceAreas: 1,
          availableTimeSlots: 1,
          expressSurcharge: 1,
          itemCount: { $size: '$catalog' },
          minPrice: { $min: '$catalog.price' },
          maxPrice: { $max: '$catalog.price' },
          avgRating: { $round: [{ $avg: '$reviews.rating' }, 1] },
          reviewCount: { $size: '$reviews' },
        },
      },
      { $sort: { username: 1 } },
    ]);
    return resp.status(200).json({ launderers: directory });
  } catch (err) {
    logger.error(`getLaundererDirectory error: ${err.message}`, {
      stack: err.stack,
    });
    return resp.status(500).json({ message: 'Error fetching launderers' });
  }
};

// @desc    Get the currently authenticated user (validates the auth cookie)
// @route   GET /me
// @access  Private
const getMe = async (req, resp) => {
  try {
    const user = await User.findById(req.user.user_id).select('-password -__v');
    if (!user) {
      return resp.status(404).json({ message: 'User not found' });
    }
    return resp.status(200).json(user);
  } catch (err) {
    logger.error(`getMe error: ${err.message}`, { stack: err.stack });
    return resp.status(500).json({ message: 'Internal Server Error' });
  }
};

// @desc    Create a new user
// @route   POST /signup
// @access  Public
const createUser = async (req, resp) => {
  try {
    const { username, email, password, role, phone_number } = req.body;

    // The schema enum includes 'admin' for seeded accounts, so the role must
    // be restricted here or anyone could sign up as an admin.
    if (!SIGNUP_ROLES.includes(role)) {
      return resp.status(400).json({
        errors: { role: 'Please enter a valid role: student or launderer' },
      });
    }

    const user = new User({
      username,
      email,
      password,
      role,
      phone_number,
    });

    await user.save();
    const token = authUtils.createToken(
      user.username,
      user.role,
      user._id,
      user.hostel
    );
    // Always set the headers before sending the response
    resp.cookie('jwt', token, {
      httpOnly: true,
      maxAge: maxAge * 1000,
      secure: process.env.NODE_ENV === 'production', // set to true if your using https
      sameSite: process.env.NODE_ENV === 'production' ? 'None' : 'Lax', // if backend and frontend are on different domains
    }); // Set the cookie

    // Never echo the document: it carries the bcrypt hash.
    resp.status(201).json({
      username: user.username,
      role: user.role,
      email: user.email,
      phone_number: user.phone_number,
    });
  } catch (err) {
    const errors = authUtils.handleSignUpError(err);
    // A rejected signup is the client's input being wrong, not a server
    // fault. 500 told the caller to retry something that will never succeed,
    // and polluted error monitoring with ordinary validation failures.
    const status = authUtils.isDuplicateError(err) ? 409 : 400;
    resp.status(status).json({ errors });
  }
};

// Fields a user may change about their own account.
//
// This MUST stay an explicit allow-list. Passing req.body straight into
// findByIdAndUpdate let any account send `role: "admin"` and escalate itself,
// let a launderer send `approved: true` to bypass the admin approval gate, and
// wrote `password` in cleartext — findByIdAndUpdate issues a query rather than
// saving a document, so the bcrypt pre-save hook never ran.
//
// Password changes go through the reset flow; role and approval are admin-only
// operations with their own endpoints.
const SELF_EDITABLE_FIELDS = [
  'username',
  'email',
  'phone_number',
  'hostel',
  'room_number',
  'roll_number',
];

// @desc    Update the authenticated user's own profile
// @route   PATCH /user
// @access  Private
const updateUser = async (req, resp) => {
  try {
    const updates = {};
    SELF_EDITABLE_FIELDS.forEach((field) => {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    });

    if (Object.keys(updates).length === 0) {
      return resp
        .status(400)
        .json({ message: 'No updatable profile fields were provided' });
    }

    const before = await User.findById(req.user.user_id).select(
      'username role hostel'
    );
    if (!before) {
      return resp.status(404).json({ message: 'User not found' });
    }

    const user = await User.findByIdAndUpdate(req.user.user_id, updates, {
      new: true,
      runValidators: true,
    }).select('-password -__v');

    if (!user) {
      return resp.status(404).json({ message: 'User not found' });
    }

    const renamed = before.username !== user.username;

    // username and hostel are both baked into the JWT, so changing either
    // leaves the session carrying stale claims — a renamed launderer's own
    // requests would stop matching their records, and a student who had just
    // set their hostel was still told to go and set it. Re-mint the cookie so
    // the session reflects what was saved.
    if (renamed || before.hostel !== user.hostel) {
      const token = authUtils.createToken(
        user.username,
        user.role,
        user._id,
        user.hostel
      );
      resp.cookie('jwt', token, {
        httpOnly: true,
        maxAge: maxAge * 1000,
        secure: process.env.NODE_ENV === 'production',
        sameSite: process.env.NODE_ENV === 'production' ? 'None' : 'Lax',
      });
    }

    return resp.status(200).json(user);
  } catch (err) {
    // A rejected update is the client's problem, not a server fault. A name
    // someone else holds is a conflict, matching what signup returns.
    const status = authUtils.isDuplicateError(err) ? 409 : 400;
    const errors = authUtils.handleSignUpError(err);
    return resp.status(status).json({ errors });
  }
};

// @desc    Log in a user
// @route   POST /login
// @access  Public
const loginUser = async (req, resp) => {
  const { username, password } = req.body;
  try {
    // Strings only: an object here would be read as a query operator.
    if (!isNonEmptyString(username) || typeof password !== 'string') {
      throw new Error('User not found');
    }
    const user = await User.findOne({ username });

    if (user) {
      const auth = await bcrypt.compare(password, user.password);
      if (auth) {
        const token = authUtils.createToken(
          user.username,
          user.role,
          user._id,
          user.hostel
        );

        resp.cookie('jwt', token, {
          httpOnly: true,
          maxAge: maxAge * 1000,
          secure: process.env.NODE_ENV === 'production', // set to true if your using https
          sameSite: process.env.NODE_ENV === 'production' ? 'None' : 'Lax', // if backend and frontend are on different domains
        }); // Set the cookie

        resp.status(200).json({
          username: user.username,
          role: user.role,
          email: user.email,
          phone_number: user.phone_number,
          hostel: user.hostel,
          room_number: user.room_number,
          roll_number: user.roll_number,
        });
      } else {
        throw new Error('Incorrect password!!');
      }
    } else {
      throw new Error('User not found');
    }
  } catch (err) {
    const errors = authUtils.handleLogInError(err);
    resp.status(401).json({ errors });
  }
};

// @desc    Log out a user
// @route   GET /logout
// @access  Public
const logoutUser = async (req, resp) => {
  resp.cookie('jwt', '', {
    httpOnly: true,
    maxAge: -1,
    secure: process.env.NODE_ENV === 'production', // set to true if your using https
    sameSite: process.env.NODE_ENV === 'production' ? 'None' : 'Lax', // if backend and frontend are on different domains
  }); // negative maxAge so that the cookie expires immediately

  resp.status(200).json({
    message: 'User logged out successfully',
  });
};

// @desc    Accepts the user email and sends a reset password link
// @route   POST /forgotpassword
// @access  Public
const forgotPassword = async (req, resp) => {
  const { email } = req.body;
  // Same answer whether or not the address has an account, so this endpoint
  // cannot be used to discover who is registered.
  const generic = {
    message: 'If that email has an account, a reset link is on its way',
  };
  if (!isNonEmptyString(email)) {
    return resp.status(400).json({ message: 'A valid email is required' });
  }
  try {
    const user = await User.findOne({ email });
    if (!user) {
      return resp.status(200).json(generic);
    }
    const secret = process.env.JWT_SECRET + user.password;
    const token = jwt.sign(
      {
        email: user.email,
        username: user.username,
        user_id: user._id,
        role: user.role,
        hostel: user.hostel,
      },
      secret,
      { expiresIn: '5m' }
    );
    const backendUrl = process.env.BACKEND_URL || 'http://localhost:4000';
    const url = `${backendUrl}/resetpassword/${user._id}/${token}`;

    const transporter = await nodemailer.createTransport({
      service: 'gmail',
      host: 'smtp.gmail.com',
      auth: {
        user: process.env.GMAIL_ADDRESS,
        pass: process.env.GMAIL_PASSWORD,
      },
    });

    const info = await transporter.sendMail({
      from: `"LaundriX" <${process.env.GMAIL_ADDRESS}>`,
      to: email,
      subject: 'Reset Password link from LaundriX',
      text: `Click on this link to reset your password: ${url}`,
      html: `<b>Click on this link to reset your password: <a href="${url}">Reset Password</a></b>`,
    });
    logger.info(`Password reset email sent: ${info.messageId}`);
    return resp.status(200).json(generic);
  } catch (err) {
    logger.error(`forgotPassword error: ${err.message}`, { stack: err.stack });
    return resp
      .status(502)
      .json({ message: 'Could not send the reset email right now' });
  }
};

// @desc    Reset the user password (Gets the password from input)
// @route   GET /resetpassword/:id/:token
// @access  Public
const getResetPassword = async (req, resp) => {
  const { id, token } = req.params;
  try {
    const user = await User.findById(id);
    if (!user) {
      return resp.status(404).send('User not found');
    }
    const secret = process.env.JWT_SECRET + user.password;
    // eslint-disable-next-line no-unused-vars
    const verify = jwt.verify(token, secret);
    return resp.render('index', {
      status: 'not verified',
      error: '',
    });
  } catch (err) {
    return resp.status(401).send(err.message);
  }
};

// @desc    Reset the user password
// @route   POST /forgotpassword
// @access  Public
const postResetPassword = async (req, resp) => {
  const { id, token } = req.params;
  const { password } = req.body;
  try {
    const user = await User.findById(id);
    if (!user) {
      return resp.status(404).render('index', {
        status: 'not verified',
        error: 'User not found',
      });
    }
    if (!password) {
      return resp.status(401).render('index', {
        status: 'not verified',
        error: 'Password cannot be empty',
      });
    }
    if (typeof password !== 'string' || !PASSWORD_PATTERN.test(password)) {
      return resp.status(401).render('index', {
        status: 'not verified',
        error: PASSWORD_MESSAGE,
      });
    }

    const secret = process.env.JWT_SECRET + user.password;
    // eslint-disable-next-line no-unused-vars
    const verify = jwt.verify(token, secret);
    user.password = password;
    await user.save();
    return resp.status(200).render('index', { status: 'verified', error: '' });
  } catch (err) {
    logger.error(`postResetPassword error: ${err.message}`, {
      stack: err.stack,
    });
    return resp.status(401).send(err.message);
  }
};
module.exports = {
  getAllLaunderers,
  getLaundererDirectory,
  getMe,
  createUser,
  updateUser,
  loginUser,
  logoutUser,
  forgotPassword,
  getResetPassword,
  postResetPassword,
};
