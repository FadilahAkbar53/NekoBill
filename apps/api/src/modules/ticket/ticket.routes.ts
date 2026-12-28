import { Router } from 'express';
import { TicketController } from './ticket.controller.js';
import { requireStaffAuth, requireTenantAccess } from '../../middlewares/auth.middleware.js';
import { enforceTenantContext } from '../../middlewares/tenantContext.middleware.js';

const router = Router();
const controller = new TicketController();

router.use(requireStaffAuth);
router.use(enforceTenantContext);

// Platform Support Tickets (Khusus Role OWNER / impersonating SUPER_ADMIN -> Super Admin Platform SaaS)
router.get('/platform', requireTenantAccess([]), (req, res, next) => controller.getTenantPlatformTickets(req, res, next));
router.post('/platform', requireTenantAccess([]), (req, res, next) => controller.createTenantPlatformTicket(req, res, next));
router.get('/platform/:id', requireTenantAccess([]), (req, res, next) => controller.getTenantPlatformTicketDetail(req, res, next));
router.post('/platform/:id/messages', requireTenantAccess([]), (req, res, next) => controller.addTenantPlatformTicketMessage(req, res, next));
router.patch('/platform/:id/status', requireTenantAccess([]), (req, res, next) => controller.updateTenantPlatformTicketStatus(req, res, next));

// Customer Support Tickets (Handled strictly by ISP)
router.get('/metrics', (req, res, next) => controller.getTicketMetrics(req, res, next));
router.get('/technicians', (req, res, next) => controller.getTechnicians(req, res, next));
router.get('/', (req, res, next) => controller.getTickets(req, res, next));
router.post('/', (req, res, next) => controller.createTicket(req, res, next));
router.get('/:id', (req, res, next) => controller.getTicketById(req, res, next));
router.patch('/:id/status', (req, res, next) => controller.updateTicketStatus(req, res, next));
router.patch('/:id/assign', (req, res, next) => controller.assignTicket(req, res, next));
router.post('/:id/messages', (req, res, next) => controller.addTicketMessage(req, res, next));
router.delete('/:id', requireTenantAccess([]), (req, res, next) => controller.deleteTicket(req, res, next));

export const ticketRoutes = router;
