import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import path from 'path';
import { config } from './config/index.js';
import { errorHandler } from './middlewares/errorHandler.middleware.js';
import { authRoutes } from './modules/auth/auth.routes.js';
import { networkRoutes } from './modules/network/network.routes.js';
import { packageRoutes } from './modules/package/package.routes.js';
import { customerRoutes } from './modules/customer/customer.routes.js';
import { billingRoutes } from './modules/billing/billing.routes.js';
import { paymentRoutes } from './modules/payment/payment.routes.js';
import { dashboardRoutes } from './modules/dashboard/dashboard.routes.js';
import { portalRoutes } from './modules/portal/portal.routes.js';
import { uploadRoutes } from './modules/upload/upload.routes.js';
import { tenantRoutes } from './modules/tenant/tenant.routes.js';
import { staffRoutes } from './modules/staff/staff.routes.js';
import { reportRoutes } from './modules/report/report.routes.js';

export const app = express();

// Security and CORS
app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(
  cors({
    origin: '*', // Allow local frontend or mobile browser
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-tenant-id']
  })
);

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Serve Uploads
app.use('/uploads', express.static(path.resolve(config.uploadDir)));

// Health check
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'Sistem Billing ISP FTTH API', timestamp: new Date().toISOString() });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/network', networkRoutes);
app.use('/api/packages', packageRoutes);
app.use('/api/customers', customerRoutes);
app.use('/api/billing', billingRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/portal', portalRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/tenant', tenantRoutes);
app.use('/api/staff', staffRoutes);
app.use('/api/reports', reportRoutes);

// Central error handler
app.use(errorHandler);

