import { Router } from 'express';
import { TenantController } from './tenant.controller.js';
import { requireStaffAuth, requireTenantAccess } from '../../middlewares/auth.middleware.js';
import { enforceTenantContext } from '../../middlewares/tenantContext.middleware.js';
import { StaffSubRole } from '@isp/shared';

const router = Router();
const controller = new TenantController();

router.use(requireStaffAuth);
router.use(enforceTenantContext);

// Profile: all tenant staff may read branding/name; only OWNER may edit
router.get('/profile', (req, res, next) => controller.getProfile(req, res, next));
router.put('/profile', requireTenantAccess([]), (req, res, next) => controller.updateProfile(req, res, next));

// SaaS Billing & Payment Proof: strictly OWNER only
router.get('/saas-billing', requireTenantAccess([]), (req, res, next) => controller.getSaasBilling(req, res, next));
router.post('/saas-billing/invoices/:id/payment-proof', requireTenantAccess([]), (req, res, next) =>
  controller.submitSaasPaymentProof(req, res, next)
);

// Platform Broadcasts (ISP views announcements from Super Admin): OWNER only
router.get('/broadcasts/platform', requireTenantAccess([]), (req, res, next) =>
  controller.getPlatformBroadcasts(req, res, next)
);
router.post('/broadcasts/platform/read-all', requireTenantAccess([]), (req, res, next) =>
  controller.markAllPlatformBroadcastsRead(req, res, next)
);
router.post('/broadcasts/platform/:id/read', requireTenantAccess([]), (req, res, next) =>
  controller.markPlatformBroadcastRead(req, res, next)
);

// Tenant Unified Notification Center
router.get('/notifications', (req, res, next) => controller.getNotifications(req, res, next));
router.post('/notifications/read-all', (req, res, next) => controller.markAllNotificationsRead(req, res, next));
router.post('/notifications/read', (req, res, next) => controller.markNotificationRead(req, res, next));
router.post('/notifications/:id/read', (req, res, next) => controller.markNotificationRead(req, res, next));

// Tenant Activity / Audit Logs: strictly OWNER only
router.get('/audit-logs', requireTenantAccess([]), (req, res, next) =>
  controller.getAuditLogs(req, res, next)
);

// Tenant to Customer Broadcasts: OWNER & BILLING_ADMIN only
router.get('/broadcasts/customers', requireTenantAccess([StaffSubRole.BILLING_ADMIN]), (req, res, next) =>
  controller.getCustomerBroadcasts(req, res, next)
);
router.post('/broadcasts/customers', requireTenantAccess([StaffSubRole.BILLING_ADMIN]), (req, res, next) =>
  controller.createCustomerBroadcast(req, res, next)
);
router.put('/broadcasts/customers/:id', requireTenantAccess([StaffSubRole.BILLING_ADMIN]), (req, res, next) =>
  controller.updateCustomerBroadcast(req, res, next)
);
router.delete('/broadcasts/customers/:id', requireTenantAccess([StaffSubRole.BILLING_ADMIN]), (req, res, next) =>
  controller.deleteCustomerBroadcast(req, res, next)
);

export const tenantRoutes = router;

