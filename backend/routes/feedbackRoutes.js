const { Router } = require('express');

const router = Router();
const feedbackController = require('../controllers/feedbackController');
const {
  verifyUser,
  verifyCustomer,
  verifyAdmin,
} = require('../middlewares/authMiddleware');

// Students send it and see what they sent; admins can only read it.
router.get(
  '/feedback/mine',
  verifyUser,
  verifyCustomer,
  feedbackController.getMyFeedback
);
router.post(
  '/feedback',
  verifyUser,
  verifyCustomer,
  feedbackController.createFeedback
);
router.get(
  '/admin/feedback',
  verifyUser,
  verifyAdmin,
  feedbackController.listFeedback
);

module.exports = router;
