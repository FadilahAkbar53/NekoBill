import { Router } from 'express';
import { ReportController } from './report.controller.js';
import { requireStaffAuth, requireTenantAccess } from '../../middlewares/auth.middleware.js';
import { enforceTenantContext } from '../../middlewares/tenantContext.middleware.js';

const router = Router();
const controller = new ReportController();

router.use(requireStaffAuth);
router.use(enforceTenantContext);

// Financial reports are restricted strictly to OWNER (and impersonating SUPER_ADMIN)
router.use(requireTenantAccess([]));

router.get('/financial', (req, res, next) => controller.getFinancialSummary(req, res, next));
router.get('/regional-billing', (req, res, next) => controller.getRegionalBilling(req, res, next));
router.get('/aging-ar', (req, res, next) => controller.getAgingAr(req, res, next));
router.get('/cashier-recap', (req, res, next) => controller.getCashierRecap(req, res, next));
router.get('/billing-efficiency', (req, res, next) => controller.getBillingEfficiency(req, res, next));

export const reportRoutes = router;

