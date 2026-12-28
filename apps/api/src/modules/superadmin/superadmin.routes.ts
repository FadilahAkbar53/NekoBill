import { Router } from 'express';
import { SuperAdminController } from './superadmin.controller.js';
import { requireStaffAuth, requireRole } from '../../middlewares/auth.middleware.js';
import { UserRoleType } from '@isp/shared';

const router = Router();
const controller = new SuperAdminController();

// All superadmin routes require authenticated user with SUPER_ADMIN role
router.use(requireStaffAuth);
router.use(requireRole([UserRoleType.SUPER_ADMIN]));

router.get('/dashboard', (req, res, next) => controller.getDashboard(req, res, next));
router.get('/tenants', (req, res, next) => controller.getTenants(req, res, next));
router.get('/tenants/:id/detail', (req, res, next) => controller.getTenantDetail(req, res, next));
router.post('/tenants', (req, res, next) => controller.createTenant(req, res, next));
router.put('/tenants/:id', (req, res, next) => controller.updateTenant(req, res, next));
router.patch('/tenants/:id/status', (req, res, next) => controller.updateTenantStatus(req, res, next));
router.post('/tenants/:id/impersonate', (req, res, next) => controller.impersonateTenant(req, res, next));
router.delete('/tenants/:id', (req, res, next) => controller.deleteTenant(req, res, next));
router.get('/audit-logs', (req, res, next) => controller.getAuditLogs(req, res, next));

// SaaS Plans CRUD endpoints
router.get('/plans', (req, res, next) => controller.getPlans(req, res, next));
router.post('/plans', (req, res, next) => controller.createPlan(req, res, next));
router.put('/plans/:id', (req, res, next) => controller.updatePlan(req, res, next));
router.delete('/plans/:id', (req, res, next) => controller.deletePlan(req, res, next));

// SaaS Payment Methods CRUD endpoints (Super Admin Official Accounts)
router.get('/payment-methods', (req, res, next) => controller.getSaasPaymentMethods(req, res, next));
router.post('/payment-methods', (req, res, next) => controller.createSaasPaymentMethod(req, res, next));
router.put('/payment-methods/:id', (req, res, next) => controller.updateSaasPaymentMethod(req, res, next));
router.delete('/payment-methods/:id', (req, res, next) => controller.deleteSaasPaymentMethod(req, res, next));

// SaaS Invoices & Auto-Suspension endpoints
router.get('/invoices', (req, res, next) => controller.getSaasInvoices(req, res, next));
router.post('/invoices', (req, res, next) => controller.createSaasInvoice(req, res, next));
router.post('/invoices/generate-monthly', (req, res, next) => controller.generateMonthlySaasInvoices(req, res, next));
router.post('/invoices/auto-suspend-check', (req, res, next) => controller.runAutoSuspensionCheck(req, res, next));
router.get('/tenants/:id/per-subscriber-preview', (req, res, next) => controller.previewTenantPerSubscriberBill(req, res, next));
router.get('/tenant-recap', (req, res, next) => controller.getTenantMonthlyRecap(req, res, next));
router.post('/invoices/:id/confirm', (req, res, next) => controller.confirmSaasPayment(req, res, next));
router.patch('/invoices/:id/status', (req, res, next) => controller.updateSaasInvoiceStatus(req, res, next));
router.delete('/invoices/:id', (req, res, next) => controller.deleteSaasInvoice(req, res, next));

// Platform Broadcasts & Announcements endpoints (Super Admin)
router.get('/broadcasts', (req, res, next) => controller.getPlatformBroadcasts(req, res, next));
router.post('/broadcasts', (req, res, next) => controller.createPlatformBroadcast(req, res, next));
router.put('/broadcasts/:id', (req, res, next) => controller.updatePlatformBroadcast(req, res, next));
router.delete('/broadcasts/:id', (req, res, next) => controller.deletePlatformBroadcast(req, res, next));

// Platform Support Tickets (SaaS Help Desk from ISPs to Super Admin)
router.get('/platform-tickets', (req, res, next) => controller.getPlatformTickets(req, res, next));
router.get('/platform-tickets/:id', (req, res, next) => controller.getPlatformTicketDetail(req, res, next));
router.patch('/platform-tickets/:id/status', (req, res, next) => controller.updatePlatformTicketStatus(req, res, next));
router.post('/platform-tickets/:id/messages', (req, res, next) => controller.addPlatformTicketMessage(req, res, next));

// SuperAdmin Unified Notification Center
router.get('/notifications', (req, res, next) => controller.getNotifications(req, res, next));
router.post('/notifications/read-all', (req, res, next) => controller.markAllNotificationsRead(req, res, next));
router.post('/notifications/read', (req, res, next) => controller.markNotificationRead(req, res, next));
router.post('/notifications/:id/read', (req, res, next) => controller.markNotificationRead(req, res, next));

// SuperAdmin Profile & Password Management
router.get('/profile', (req, res, next) => controller.getMyProfile(req, res, next));
router.put('/profile', (req, res, next) => controller.updateMyProfile(req, res, next));
router.put('/profile/password', (req, res, next) => controller.updateMyPassword(req, res, next));

export const superAdminRoutes = router;
