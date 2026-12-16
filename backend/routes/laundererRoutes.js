const { Router } = require('express');

const router = Router();
const laundererOrderController = require('../controllers/laundererOrderController');
const {
  verifyUser,
  verifyLaunderer,
  verifyLaundererSetup,
} = require('../middlewares/authMiddleware');
const { loadOrder } = require('../middlewares/orderAccess');

// Profile setup (slots, areas, express fee) is open to a launderer whose
// approval is still pending; everything else below needs approval.
router.use(
  ['/launderer/availability', '/launderer/areas', '/launderer/express'],
  verifyUser,
  verifyLaundererSetup
);

// Every other launderer route needs an authenticated, approved launderer...
router.use(
  [
    '/launderer/analytics',
    '/launderer/orders',
    '/allorders',
    '/orders',
    '/acceptorder',
    '/rejectorder',
    '/updatedeliverydate',
    '/updatedeliveredstatus',
  ],
  verifyUser,
  verifyLaunderer
);

// ...and every route that acts on one order additionally requires that the
// order was placed with *this* launderer.
const ownOrder = loadOrder({ as: 'launderer' });

router.get(
  '/launderer/analytics',
  laundererOrderController.getLaundererAnalytics
);
router.put('/launderer/availability', laundererOrderController.setAvailability);
router.put('/launderer/areas', laundererOrderController.setServiceAreas);
router.put('/launderer/express', laundererOrderController.setExpress);

// Per-item tracking. ownOrder means a launderer can only move items on an
// order that was placed with them.
router.put(
  '/launderer/orders/:order_id/items/:item_id/stage',
  ownOrder,
  laundererOrderController.updateItemStage
);

router.get('/allorders', laundererOrderController.getAllOrders);
router.get('/orders/:username', laundererOrderController.getOrdersByStudent);

router.put(
  '/acceptorder/:order_id',
  ownOrder,
  laundererOrderController.updateOrderAccept
);
router.put(
  '/rejectorder/:order_id',
  ownOrder,
  laundererOrderController.updateOrderReject
);
router.put(
  '/updatedeliverydate/:order_id',
  ownOrder,
  laundererOrderController.updateOrderDeliveryDate
);
router.put(
  '/updatedeliveredstatus/:order_id',
  ownOrder,
  laundererOrderController.updateDeliveredStatus
);

module.exports = router;
