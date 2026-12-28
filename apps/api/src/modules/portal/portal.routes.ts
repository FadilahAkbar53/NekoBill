import { Router } from 'express';
import { PortalController } from './portal.controller.js';
import { TicketController } from '../ticket/ticket.controller.js';
import { requireCustomerAuth } from '../../middlewares/auth.middleware.js';

const router = Router();
const controller = new PortalController();
const ticketController = new TicketController();

router.use(requireCustomerAuth);

router.get('/dashboard', (req, res, next) => controller.getDashboard(req, res, next));
router.get('/packages', (req, res, next) => controller.getPackages(req, res, next));
router.get('/payment-methods', (req, res, next) => controller.getPaymentMethods(req, res, next));
router.get('/invoices', (req, res, next) => controller.getInvoiceHistory(req, res, next));
router.get('/payments', (req, res, next) => controller.getPaymentHistory(req, res, next));
router.post('/report-payment', (req, res, next) => controller.reportPayment(req, res, next));

// Announcements for Customer
router.get('/announcements', (req, res, next) => controller.getAnnouncements(req, res, next));
router.post('/announcements/:id/read', (req, res, next) => controller.markAnnouncementRead(req, res, next));

// Customer Portal Inbox
router.get('/inbox', (req, res, next) => controller.getInbox(req, res, next));
router.post('/inbox/read-all', (req, res, next) => controller.markAllInboxRead(req, res, next));
router.post('/inbox/read', (req, res, next) => controller.markInboxRead(req, res, next));
router.post('/inbox/:id/read', (req, res, next) => controller.markInboxRead(req, res, next));

// Support Tickets for Customer
router.get('/tickets', (req, res, next) => ticketController.getCustomerTickets(req, res, next));
router.post('/tickets', (req, res, next) => ticketController.createCustomerTicket(req, res, next));
router.get('/tickets/:id', (req, res, next) => ticketController.getCustomerTicketById(req, res, next));
router.post('/tickets/:id/messages', (req, res, next) => ticketController.addCustomerTicketMessage(req, res, next));
router.post('/tickets/:id/confirm-resolved', (req, res, next) => ticketController.confirmCustomerTicketResolved(req, res, next));

export const portalRoutes = router;

