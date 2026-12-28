import { Router } from 'express';
import { PaymentController } from './payment.controller.js';
import { requireStaffAuth, requireTenantAccess } from '../../middlewares/auth.middleware.js';
import { enforceTenantContext } from '../../middlewares/tenantContext.middleware.js';
import { StaffSubRole } from '@isp/shared';

const router = Router();
const controller = new PaymentController();

router.use(requireStaffAuth);
router.use(enforceTenantContext);

// Payment Methods: Owner manages CUD; Owner & Cashier can read
router.get('/methods', requireTenantAccess([StaffSubRole.BILLING_ADMIN]), (req, res, next) =>
  controller.getPaymentMethods(req, res, next)
);
router.post('/methods', requireTenantAccess([]), (req, res, next) => controller.createPaymentMethod(req, res, next));
router.put('/methods/:id', requireTenantAccess([]), (req, res, next) => controller.updatePaymentMethod(req, res, next));
router.patch('/methods/:id/move', requireTenantAccess([]), (req, res, next) => controller.movePaymentMethod(req, res, next));
router.patch('/methods/:id/status', requireTenantAccess([]), (req, res, next) =>
  controller.togglePaymentMethodActive(req, res, next)
);
router.delete('/methods/:id', requireTenantAccess([]), (req, res, next) =>
  controller.deletePaymentMethod(req, res, next)
);

// Transactions:
// - record: Owner/Cashier (direct CONFIRMED), Technician (forced CASH PENDING_VERIFICATION)
// - verify: Owner/Cashier
// - void: Owner only
// - logs / detail: Owner/Cashier (all), Technician (own collections only)
router.post('/record', requireTenantAccess([StaffSubRole.BILLING_ADMIN, StaffSubRole.TECHNICIAN]), (req, res, next) =>
  controller.recordCashierPayment(req, res, next)
);
router.post('/:id/verify', requireTenantAccess([StaffSubRole.BILLING_ADMIN]), (req, res, next) =>
  controller.verifyReportedPayment(req, res, next)
);
router.post('/:id/void', requireTenantAccess([]), (req, res, next) => controller.voidPayment(req, res, next));
router.get('/logs', requireTenantAccess([StaffSubRole.BILLING_ADMIN, StaffSubRole.TECHNICIAN]), (req, res, next) =>
  controller.getPaymentLogs(req, res, next)
);
router.get('/:id', requireTenantAccess([StaffSubRole.BILLING_ADMIN, StaffSubRole.TECHNICIAN]), (req, res, next) =>
  controller.getPaymentById(req, res, next)
);

export const paymentRoutes = router;

