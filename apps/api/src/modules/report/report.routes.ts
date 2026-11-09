import { Router } from 'express';
import { ReportController } from './report.controller.js';
import { requireStaffAuth } from '../../middlewares/auth.middleware.js';
import { enforceTenantContext } from '../../middlewares/tenantContext.middleware.js';

const router = Router();
const controller = new ReportController();

router.use(requireStaffAuth);
router.use(enforceTenantContext);

router.get('/financial', (req, res, next) => controller.getFinancialSummary(req, res, next));
router.get('/aging-ar', (req, res, next) => controller.getAgingAr(req, res, next));
router.get('/cashier-recap', (req, res, next) => controller.getCashierRecap(req, res, next));
router.get('/billing-efficiency', (req, res, next) => controller.getBillingEfficiency(req, res, next));

export const reportRoutes = router;

