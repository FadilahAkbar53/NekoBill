import { Router } from 'express';
import { BillingController } from './billing.controller.js';
import { requireStaffAuth } from '../../middlewares/auth.middleware.js';
import { enforceTenantContext } from '../../middlewares/tenantContext.middleware.js';

const router = Router();
const controller = new BillingController();

router.use(requireStaffAuth);
router.use(enforceTenantContext);

router.get('/cycles', (req, res, next) => controller.getCycleConfigs(req, res, next));
router.post('/cycles', (req, res, next) => controller.saveCycleConfig(req, res, next));
router.post('/generate', (req, res, next) => controller.generateInvoices(req, res, next));
router.post('/manual', (req, res, next) => controller.createManualInvoice(req, res, next));
router.get('/', (req, res, next) => controller.getInvoices(req, res, next));
router.get('/:id', (req, res, next) => controller.getInvoiceById(req, res, next));

export const billingRoutes = router;

