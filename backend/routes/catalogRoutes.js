const { Router } = require('express');

const router = Router();
const catalogController = require('../controllers/catalogController');
const {
  verifyUser,
  verifyLaundererSetup,
} = require('../middlewares/authMiddleware');

// Launderer-managed catalog (owner only for writes). Setup is allowed while
// approval is pending, as the dashboard banner promises; the account must
// still exist and still be a launderer.
router.get(
  '/catalog/my',
  verifyUser,
  verifyLaundererSetup,
  catalogController.getMyCatalog
);
router.post(
  '/catalog',
  verifyUser,
  verifyLaundererSetup,
  catalogController.addCatalogItem
);
router.put(
  '/catalog/:id',
  verifyUser,
  verifyLaundererSetup,
  catalogController.updateCatalogItem
);
router.delete(
  '/catalog/:id',
  verifyUser,
  verifyLaundererSetup,
  catalogController.deleteCatalogItem
);

// Any authenticated user can read a launderer's catalog to order from it.
router.get(
  '/catalog/launderer/:username',
  verifyUser,
  catalogController.getLaundererCatalog
);

module.exports = router;
