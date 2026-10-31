import { Router } from 'express';
import { StaffController } from './staff.controller.js';
import { requireStaffAuth, requireRole } from '../../middlewares/auth.middleware.js';
import { enforceTenantContext } from '../../middlewares/tenantContext.middleware.js';
import { UserRoleType } from '@isp/shared';

const router = Router();
const controller = new StaffController();

// All staff management routes require Staff Auth + Tenant Context + Owner/Super Admin role
router.use(requireStaffAuth);
router.use(enforceTenantContext);
router.use(requireRole([UserRoleType.OWNER, UserRoleType.SUPER_ADMIN]));

router.get('/', (req, res, next) => controller.getStaffAndQuota(req, res, next));
router.post('/', (req, res, next) => controller.createStaff(req, res, next));
router.put('/:id', (req, res, next) => controller.updateStaff(req, res, next));
router.patch('/:id/toggle', (req, res, next) => controller.toggleStaffStatus(req, res, next));
router.delete('/:id', (req, res, next) => controller.deleteStaff(req, res, next));

export const staffRoutes = router;

