import { Router } from 'express';
import { AuthController } from './auth.controller.js';
import { requireStaffAuth } from '../../middlewares/auth.middleware.js';

const router = Router();
const controller = new AuthController();

// Public auth endpoints
router.post('/login/staff', (req, res, next) => controller.staffLogin(req, res, next));
router.post('/login/customer', (req, res, next) => controller.customerLogin(req, res, next));
router.post('/register/tenant', (req, res, next) => controller.registerTenant(req, res, next));

// Authenticated me endpoint
router.get('/me', requireStaffAuth, (req, res, next) => controller.getMe(req, res, next));

export const authRoutes = router;

