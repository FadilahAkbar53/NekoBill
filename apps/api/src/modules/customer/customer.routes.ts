import { Router } from 'express';
import { CustomerController } from './customer.controller.js';
import { requireStaffAuth, requireTenantAccess } from '../../middlewares/auth.middleware.js';
import { enforceTenantContext } from '../../middlewares/tenantContext.middleware.js';
import { StaffSubRole } from '@isp/shared';

const router = Router();
const controller = new CustomerController();

router.use(requireStaffAuth);
router.use(enforceTenantContext);

// Duplicate check & registration: OWNER, BILLING_ADMIN, and TECHNICIAN (forced WAITING_CONFIRMATION for TECHNICIAN)
router.post('/check-duplicates', requireTenantAccess([StaffSubRole.BILLING_ADMIN, StaffSubRole.TECHNICIAN]), (req, res, next) =>
  controller.checkDuplicates(req, res, next)
);
router.post('/register', requireTenantAccess([StaffSubRole.BILLING_ADMIN, StaffSubRole.TECHNICIAN]), (req, res, next) =>
  controller.registerCustomer(req, res, next)
);

// Read: all tenant staff
router.get('/', (req, res, next) => controller.getCustomers(req, res, next));
router.get('/:id/pppoe-secret', requireTenantAccess([StaffSubRole.TECHNICIAN]), (req, res, next) =>
  controller.getPppoeSecret(req, res, next)
);
router.get('/:id', (req, res, next) => controller.getCustomerById(req, res, next));

// Update customer details / device / ODP port: OWNER, BILLING_ADMIN, TECHNICIAN
router.put('/:id', requireTenantAccess([StaffSubRole.BILLING_ADMIN, StaffSubRole.TECHNICIAN]), (req, res, next) =>
  controller.updateCustomer(req, res, next)
);

// Status transitions & permanent deletion: OWNER only
router.patch('/:id/status', requireTenantAccess([]), (req, res, next) => controller.updateStatus(req, res, next));
router.delete('/:id', requireTenantAccess([]), (req, res, next) => controller.deleteCustomer(req, res, next));

export const customerRoutes = router;

