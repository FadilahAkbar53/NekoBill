import { Router } from 'express';
import { CustomerController } from './customer.controller.js';
import { requireStaffAuth } from '../../middlewares/auth.middleware.js';
import { enforceTenantContext } from '../../middlewares/tenantContext.middleware.js';

const router = Router();
const controller = new CustomerController();

router.use(requireStaffAuth);
router.use(enforceTenantContext);

router.post('/check-duplicates', (req, res, next) => controller.checkDuplicates(req, res, next));
router.post('/register', (req, res, next) => controller.registerCustomer(req, res, next));
router.get('/', (req, res, next) => controller.getCustomers(req, res, next));
router.get('/:id', (req, res, next) => controller.getCustomerById(req, res, next));
router.put('/:id', (req, res, next) => controller.updateCustomer(req, res, next));
router.patch('/:id/status', (req, res, next) => controller.updateStatus(req, res, next));

export const customerRoutes = router;

