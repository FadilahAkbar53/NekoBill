import { Router } from 'express';
import { PackageController } from './package.controller.js';
import { requireStaffAuth, requireTenantAccess } from '../../middlewares/auth.middleware.js';
import { enforceTenantContext } from '../../middlewares/tenantContext.middleware.js';

const router = Router();
const controller = new PackageController();

router.use(requireStaffAuth);
router.use(enforceTenantContext);

// All tenant staff may read packages; only OWNER may create, modify, toggle, or delete
router.get('/', (req, res, next) => controller.getPackages(req, res, next));
router.post('/', requireTenantAccess([]), (req, res, next) => controller.createPackage(req, res, next));
router.put('/:id', requireTenantAccess([]), (req, res, next) => controller.updatePackage(req, res, next));
router.patch('/:id/status', requireTenantAccess([]), (req, res, next) => controller.toggleActive(req, res, next));
router.delete('/:id', requireTenantAccess([]), (req, res, next) => controller.deletePackage(req, res, next));

export const packageRoutes = router;

