import { Router } from 'express';
import { PackageController } from './package.controller.js';
import { requireStaffAuth } from '../../middlewares/auth.middleware.js';
import { enforceTenantContext } from '../../middlewares/tenantContext.middleware.js';

const router = Router();
const controller = new PackageController();

router.use(requireStaffAuth);
router.use(enforceTenantContext);

router.get('/', (req, res, next) => controller.getPackages(req, res, next));
router.post('/', (req, res, next) => controller.createPackage(req, res, next));
router.put('/:id', (req, res, next) => controller.updatePackage(req, res, next));
router.patch('/:id/status', (req, res, next) => controller.toggleActive(req, res, next));

export const packageRoutes = router;

