import { Router } from 'express';
import { PaymentController } from './payment.controller.js';
import { requireStaffAuth } from '../../middlewares/auth.middleware.js';
import { enforceTenantContext } from '../../middlewares/tenantContext.middleware.js';

const router = Router();
const controller = new PaymentController();

router.use(requireStaffAuth);
router.use(enforceTenantContext);

// Methods
router.get('/methods', (req, res, next) => controller.getPaymentMethods(req, res, next));
router.post('/methods', (req, res, next) => controller.createPaymentMethod(req, res, next));
router.put('/methods/:id', (req, res, next) => controller.updatePaymentMethod(req, res, next));
router.patch('/methods/:id/move', (req, res, next) => controller.movePaymentMethod(req, res, next));
router.patch('/methods/:id/status', (req, res, next) => controller.togglePaymentMethodActive(req, res, next));

// Transactions
router.post('/record', (req, res, next) => controller.recordCashierPayment(req, res, next));
router.post('/:id/verify', (req, res, next) => controller.verifyReportedPayment(req, res, next));
router.post('/:id/void', (req, res, next) => controller.voidPayment(req, res, next));
router.get('/logs', (req, res, next) => controller.getPaymentLogs(req, res, next));
router.get('/:id', (req, res, next) => controller.getPaymentById(req, res, next));

export const paymentRoutes = router;

