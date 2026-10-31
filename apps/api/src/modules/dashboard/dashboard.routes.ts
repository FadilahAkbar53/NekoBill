import { Router } from 'express';
import { DashboardController } from './dashboard.controller.js';
import { requireStaffAuth } from '../../middlewares/auth.middleware.js';
import { enforceTenantContext } from '../../middlewares/tenantContext.middleware.js';

const router = Router();
const controller = new DashboardController();

router.use(requireStaffAuth);
router.use(enforceTenantContext);

router.get('/summary', (req, res, next) => controller.getSummary(req, res, next));

export const dashboardRoutes = router;

