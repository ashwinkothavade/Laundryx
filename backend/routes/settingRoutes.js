const { Router } = require('express');

const router = Router();
const settingController = require('../controllers/settingController');
const { verifyUser, verifyAdmin } = require('../middlewares/authMiddleware');

// Reject malformed keys before any handler or role-specific check sees them.
router.param('key', settingController.checkKey);

// Reads — any authenticated user (students need locations/time slots to order).
router.get('/settings', verifyUser, settingController.getAllSettings);
router.get('/settings/:key', verifyUser, settingController.getSetting);

// Venues and time slots belong to the launderers: they say where they work and
// when, and those declarations build the lists students choose from. The admin
// can see them (the GET routes above) but not edit them — an admin deleting a
// venue would silently strand every launderer who serves it.
const launderersOwn = (req, resp, next) => {
  if (['locations', 'timeSlots'].includes(req.params.key)) {
    return resp.status(403).json({
      message:
        'Venues and time slots are managed by launderers. Admins have view-only access.',
    });
  }
  return next();
};

// Writes — admin only, for every other list (tax, etc.).
router.put(
  '/settings/:key',
  verifyUser,
  verifyAdmin,
  launderersOwn,
  settingController.upsertSetting
);
router.post(
  '/settings/:key',
  verifyUser,
  verifyAdmin,
  launderersOwn,
  settingController.addSettingValue
);
router.delete(
  '/settings/:key/:value',
  verifyUser,
  verifyAdmin,
  launderersOwn,
  settingController.removeSettingValue
);

module.exports = router;
