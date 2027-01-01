const jwt = require('jsonwebtoken');
const logger = require('../utils/logger');
const User = require('../models/userModel');

const verifyUser = (req, resp, next) => {
  try {
    const token = req.cookies.jwt;
    if (token) {
      jwt.verify(
        token,
        process.env.ACCESS_TOKEN_SECRET,
        async (err, decodedToken) => {
          if (err) {
            logger.warn(`Token verification failed: ${err.message}`);
            resp.status(401).json({ message: 'Unauthorized' });
          } else {
            // Expose the verified payload so controllers don't re-verify.
            req.user = decodedToken;
            next();
          }
        }
      );
    } else {
      resp.status(401).json({ message: 'Unauthorized' }); // Return an unauthorized response
    }
  } catch (err) {
    logger.error(`verifyUser error: ${err.message}`, { stack: err.stack });
    resp.status(500).json({ message: 'Internal Server Error' });
  }
};
const verifyStudentDetails = (req, resp, next) => {
  try {
    const token = req.cookies.jwt;
    const decodedToken = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);
    if (decodedToken.role === 'customer' && decodedToken.hostel === '') {
      resp.status(401).json({ message: 'Please update your hostel details' });
    } else {
      next();
    }
  } catch (err) {
    logger.error(`verifyStudentDetails error: ${err.message}`, {
      stack: err.stack,
    });
    resp.status(500).json({ message: 'Internal Server Error' });
  }
};

// Role guards — must run AFTER verifyUser (which populates req.user).
const requireRole = (role) => (req, resp, next) => {
  if (!req.user || req.user.role !== role) {
    return resp
      .status(403)
      .json({ message: 'You do not have access to this resource' });
  }
  return next();
};

// A launderer's JWT lives 24 hours, so the token alone cannot say whether the
// account was since deleted, demoted or had its approval revoked. One lean,
// single-field query confirms against the database.
//   requireApproved: true  - acts on orders; must be an approved launderer.
//   requireApproved: false - catalog/profile setup, which the dashboard
//                            deliberately allows while approval is pending.
const launderer =
  ({ requireApproved }) =>
  async (req, resp, next) => {
    if (!req.user || req.user.role !== 'launderer') {
      return resp
        .status(403)
        .json({ message: 'You do not have access to this resource' });
    }
    try {
      const account = await User.findById(req.user.user_id)
        .select('role approved')
        .lean();
      if (!account || account.role !== 'launderer') {
        return resp.status(401).json({ message: 'Unauthorized' });
      }
      if (requireApproved && !account.approved) {
        return resp
          .status(403)
          .json({ message: 'Your launderer account is not approved' });
      }
      return next();
    } catch (err) {
      logger.error(`verifyLaunderer error: ${err.message}`, {
        stack: err.stack,
      });
      return resp.status(500).json({ message: 'Internal Server Error' });
    }
  };

const verifyLaunderer = launderer({ requireApproved: true });
const verifyLaundererSetup = launderer({ requireApproved: false });
const verifyAdmin = requireRole('admin');
const verifyCustomer = requireRole('customer');

module.exports = {
  verifyUser,
  verifyStudentDetails,
  verifyLaunderer,
  verifyLaundererSetup,
  verifyAdmin,
  verifyCustomer,
};
