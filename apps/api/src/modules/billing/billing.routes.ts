import { Router } from 'express';
import { BillingController } from './billing.controller.js';
import { requireStaffAuth, requireTenantAccess } from '../../middlewares/auth.middleware.js';
import { enforceTenantContext } from '../../middlewares/tenantContext.middleware.js';
import { StaffSubRole } from '@isp/shared';

const router = Router();
const controller = new BillingController();

router.use(requireStaffAuth);
router.use(enforceTenantContext);

// Owner-only billing cycle configuration & invoice generation
router.get('/cycles', requireTenantAccess([]), (req, res, next) => controller.getCycleConfigs(req, res, next));
router.post('/cycles', requireTenantAccess([]), (req, res, next) => controller.saveCycleConfig(req, res, next));
router.post('/generate', requireTenantAccess([]), (req, res, next) => controller.generateInvoices(req, res, next));
router.post('/manual', requireTenantAccess([]), (req, res, next) => controller.createManualInvoice(req, res, next));
router.post('/:id/void', requireTenantAccess([]), (req, res, next) => controller.voidInvoice(req, res, next));

// Owner & Cashier (BILLING_ADMIN) can check generation status
router.get('/generation-status', requireTenantAccess([StaffSubRole.BILLING_ADMIN]), (req, res, next) =>
  controller.getGenerationStatus(req, res, next)
);

// Owner, Cashier, and Technician (controller restricts Technician to unpaid invoices)
router.get('/', requireTenantAccess([StaffSubRole.BILLING_ADMIN, StaffSubRole.TECHNICIAN]), (req, res, next) =>
  controller.getInvoices(req, res, next)
);
router.get('/:id', requireTenantAccess([StaffSubRole.BILLING_ADMIN, StaffSubRole.TECHNICIAN]), (req, res, next) =>
  controller.getInvoiceById(req, res, next)
);

export const billingRoutes = router;

