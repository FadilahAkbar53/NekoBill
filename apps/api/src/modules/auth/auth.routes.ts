import { Router } from 'express';
import { AuthController } from './auth.controller.js';
import { requireStaffAuth } from '../../middlewares/auth.middleware.js';
import { loginRateLimiter, registerRateLimiter } from '../../middlewares/rateLimit.middleware.js';

const router = Router();
const controller = new AuthController();

// Public auth endpoints (with brute-force rate limiting)
router.post('/login/superadmin', loginRateLimiter, (req, res, next) =>
  controller.superAdminLogin(req, res, next)
);
router.post('/login/staff', loginRateLimiter, (req, res, next) =>
  controller.staffLogin(req, res, next)
);
router.post('/login/customer', loginRateLimiter, (req, res, next) =>
  controller.customerLogin(req, res, next)
);
router.post('/register/tenant', registerRateLimiter, (req, res, next) =>
  controller.registerTenant(req, res, next)
);

// Authenticated me endpoint
router.get('/me', requireStaffAuth, (req, res, next) => controller.getMe(req, res, next));

export const authRoutes = router;

