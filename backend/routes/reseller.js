const router = require('express').Router();
const resellerController = require('../controllers/reseller');
const auth = require('../middlewares/auth');
const { limiters } = require('../middlewares/security');

router.post('/join', limiters.signup, auth, resellerController.join);
// Public: commission % shown on the /reseller page before signing up
router.get('/commission', resellerController.publicCommission);
router.get('/me', auth, resellerController.getMyDashboard);
router.get('/admin/all', auth, resellerController.adminListResellers);
router.put('/admin/orders/:orderId/paid', auth, resellerController.adminMarkPaid);
router.put('/admin/commission', auth, resellerController.adminSetCommission);

module.exports = router;
