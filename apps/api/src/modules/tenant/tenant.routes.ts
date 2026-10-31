import { Router } from 'express';
import { TenantController } from './tenant.controller.js';
import { requireStaffAuth } from '../../middlewares/auth.middleware.js';
import { enforceTenantContext } from '../../middlewares/tenantContext.middleware.js';

const router = Router();
const controller = new TenantController();

router.use(requireStaffAuth);
router.use(enforceTenantContext);

router.get('/profile', (req, res, next) => controller.getProfile(req, res, next));
router.put('/profile', (req, res, next) => controller.updateProfile(req, res, next));

export const tenantRoutes = router;

