import { Router } from 'express';
import { NetworkController } from './network.controller.js';
import { requireStaffAuth, requireTenantAccess } from '../../middlewares/auth.middleware.js';
import { enforceTenantContext } from '../../middlewares/tenantContext.middleware.js';
import { StaffSubRole } from '@isp/shared';

const router = Router();
const controller = new NetworkController();

router.use(requireStaffAuth);
router.use(enforceTenantContext);

// Regions: all staff can read (for filters/dropdowns); OWNER & TECHNICIAN manage C/U; OWNER deletes
router.get('/regions', (req, res, next) => controller.getRegions(req, res, next));
router.post('/regions', requireTenantAccess([StaffSubRole.TECHNICIAN]), (req, res, next) =>
  controller.createRegion(req, res, next)
);
router.put('/regions/:id', requireTenantAccess([StaffSubRole.TECHNICIAN]), (req, res, next) =>
  controller.updateRegion(req, res, next)
);
router.delete('/regions/:id', requireTenantAccess([]), (req, res, next) => controller.deleteRegion(req, res, next));

// ODC
router.get('/odcs', (req, res, next) => controller.getOdcs(req, res, next));
router.post('/odcs', requireTenantAccess([StaffSubRole.TECHNICIAN]), (req, res, next) =>
  controller.createOdc(req, res, next)
);
router.put('/odcs/:id', requireTenantAccess([StaffSubRole.TECHNICIAN]), (req, res, next) =>
  controller.updateOdc(req, res, next)
);
router.delete('/odcs/:id', requireTenantAccess([]), (req, res, next) => controller.deleteOdc(req, res, next));

// ODP
router.get('/odps', (req, res, next) => controller.getOdps(req, res, next));
router.post('/odps', requireTenantAccess([StaffSubRole.TECHNICIAN]), (req, res, next) =>
  controller.createOdp(req, res, next)
);
router.put('/odps/:id', requireTenantAccess([StaffSubRole.TECHNICIAN]), (req, res, next) =>
  controller.updateOdp(req, res, next)
);
router.delete('/odps/:id', requireTenantAccess([]), (req, res, next) => controller.deleteOdp(req, res, next));
router.get('/ports/available', (req, res, next) => controller.getAvailablePorts(req, res, next));
router.get('/map', (req, res, next) => controller.getMapTopology(req, res, next));
router.post('/resolve-map-link', (req, res, next) => controller.resolveMapLink(req, res, next));

export const networkRoutes = router;

