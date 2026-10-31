import { Router } from 'express';
import { NetworkController } from './network.controller.js';
import { requireStaffAuth } from '../../middlewares/auth.middleware.js';
import { enforceTenantContext } from '../../middlewares/tenantContext.middleware.js';

const router = Router();
const controller = new NetworkController();

router.use(requireStaffAuth);
router.use(enforceTenantContext);

// Regions
router.get('/regions', (req, res, next) => controller.getRegions(req, res, next));
router.post('/regions', (req, res, next) => controller.createRegion(req, res, next));
router.put('/regions/:id', (req, res, next) => controller.updateRegion(req, res, next));
router.delete('/regions/:id', (req, res, next) => controller.deleteRegion(req, res, next));

// ODC
router.get('/odcs', (req, res, next) => controller.getOdcs(req, res, next));
router.post('/odcs', (req, res, next) => controller.createOdc(req, res, next));
router.put('/odcs/:id', (req, res, next) => controller.updateOdc(req, res, next));
router.delete('/odcs/:id', (req, res, next) => controller.deleteOdc(req, res, next));

// ODP
router.get('/odps', (req, res, next) => controller.getOdps(req, res, next));
router.post('/odps', (req, res, next) => controller.createOdp(req, res, next));
router.put('/odps/:id', (req, res, next) => controller.updateOdp(req, res, next));
router.delete('/odps/:id', (req, res, next) => controller.deleteOdp(req, res, next));
router.get('/ports/available', (req, res, next) => controller.getAvailablePorts(req, res, next));

export const networkRoutes = router;

