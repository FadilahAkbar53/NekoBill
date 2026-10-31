import { Router } from 'express';
import { PortalController } from './portal.controller.js';
import { requireCustomerAuth } from '../../middlewares/auth.middleware.js';

const router = Router();
const controller = new PortalController();

router.use(requireCustomerAuth);

router.get('/dashboard', (req, res, next) => controller.getDashboard(req, res, next));
router.get('/packages', (req, res, next) => controller.getPackages(req, res, next));
router.get('/payment-methods', (req, res, next) => controller.getPaymentMethods(req, res, next));
router.get('/invoices', (req, res, next) => controller.getInvoiceHistory(req, res, next));
router.get('/payments', (req, res, next) => controller.getPaymentHistory(req, res, next));
router.post('/report-payment', (req, res, next) => controller.reportPayment(req, res, next));

export const portalRoutes = router;

