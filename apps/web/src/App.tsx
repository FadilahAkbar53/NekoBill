import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { AppLayout } from './components/layout/AppLayout';
import { SessionIdleGuard } from './components/auth/SessionIdleGuard';

// Lazy-loaded Pages (route-based code splitting)
const LoginPage = lazy(() =>
  import('./pages/auth/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const AdminLoginPage = lazy(() =>
  import('./pages/auth/AdminLoginPage').then((m) => ({ default: m.AdminLoginPage }))
);
const RegisterTenantPage = lazy(() =>
  import('./pages/auth/RegisterTenantPage').then((m) => ({ default: m.RegisterTenantPage }))
);
const DashboardPage = lazy(() =>
  import('./pages/dashboard/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const CustomerListPage = lazy(() =>
  import('./pages/customers/CustomerListPage').then((m) => ({ default: m.CustomerListPage }))
);
const CustomerRegisterPage = lazy(() =>
  import('./pages/customers/CustomerRegisterPage').then((m) => ({ default: m.CustomerRegisterPage }))
);
const NetworkPage = lazy(() =>
  import('./pages/network/NetworkPage').then((m) => ({ default: m.NetworkPage }))
);
const PackagesPage = lazy(() =>
  import('./pages/packages/PackagesPage').then((m) => ({ default: m.PackagesPage }))
);
const BillingPage = lazy(() =>
  import('./pages/billing/BillingPage').then((m) => ({ default: m.BillingPage }))
);
const PaymentsPage = lazy(() =>
  import('./pages/payments/PaymentsPage').then((m) => ({ default: m.PaymentsPage }))
);
const ReportsPage = lazy(() =>
  import('./pages/reports/ReportsPage').then((m) => ({ default: m.ReportsPage }))
);
const BillingCyclePage = lazy(() =>
  import('./pages/billing/BillingCyclePage').then((m) => ({ default: m.BillingCyclePage }))
);
const CustomerPortalPage = lazy(() =>
  import('./pages/portal/CustomerPortalPage').then((m) => ({ default: m.CustomerPortalPage }))
);
const ProfileISPPage = lazy(() =>
  import('./pages/settings/ProfileISPPage').then((m) => ({ default: m.ProfileISPPage }))
);
const StaffManagementPage = lazy(() =>
  import('./pages/settings/StaffManagementPage').then((m) => ({ default: m.StaffManagementPage }))
);
const PaymentMethodsPage = lazy(() =>
  import('./pages/settings/PaymentMethodsPage').then((m) => ({ default: m.PaymentMethodsPage }))
);
const SuperAdminPage = lazy(() =>
  import('./pages/superadmin/SuperAdminPage').then((m) => ({ default: m.SuperAdminPage }))
);
const BroadcastPage = lazy(() =>
  import('./pages/broadcast/BroadcastPage').then((m) => ({ default: m.BroadcastPage }))
);
const TicketListPage = lazy(() =>
  import('./pages/tickets/TicketListPage').then((m) => ({ default: m.TicketListPage }))
);
const PlatformTicketPage = lazy(() =>
  import('./pages/tickets/PlatformTicketPage').then((m) => ({ default: m.PlatformTicketPage }))
);
const ActivityLogsPage = lazy(() =>
  import('./pages/audit/ActivityLogsPage').then((m) => ({ default: m.ActivityLogsPage }))
);

const PageLoadingFallback: React.FC = () => (
  <div className="min-h-screen flex flex-col items-center justify-center bg-neutral-50 dark:bg-[#121212] text-neutral-600 dark:text-neutral-300 gap-3">
    <div className="h-9 w-9 rounded-full border-3 border-neutral-200 dark:border-neutral-800 border-t-[#FC4C13] animate-spin" />
    <p className="text-xs font-medium tracking-wide">Memuat halaman...</p>
  </div>
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1
    }
  }
});

const RootIndexRoute: React.FC = () => {
  const { staffUser } = useAuth();
  if (staffUser?.role === 'SUPER_ADMIN' && !staffUser?.isImpersonated) {
    return <Navigate to="/superadmin" replace />;
  }
  return <DashboardPage />;
};

const TenantRouteGuard: React.FC<{
  children: React.ReactElement;
  ownerOnly?: boolean;
  allowedSubRoles?: string[];
}> = ({ children, ownerOnly = false, allowedSubRoles }) => {
  const { staffUser } = useAuth();
  if (!staffUser) return <Navigate to="/login" replace />;
  if (staffUser.role === 'SUPER_ADMIN' && !staffUser.isImpersonated) {
    return <Navigate to="/superadmin" replace />;
  }
  const isOwner =
    staffUser.role === 'OWNER' || (staffUser.role === 'SUPER_ADMIN' && !!staffUser.isImpersonated);
  if (ownerOnly && !isOwner) {
    return <Navigate to="/" replace />;
  }
  if (allowedSubRoles && !isOwner) {
    const subRole = staffUser.subRole || '';
    if (!allowedSubRoles.includes(subRole)) {
      return <Navigate to="/" replace />;
    }
  }
  return children;
};

export const App: React.FC = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <BrowserRouter>
          <SessionIdleGuard />
          <Suspense fallback={<PageLoadingFallback />}>
            <Routes>
            {/* Public Routes */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/admin/login" element={<AdminLoginPage />} />
            <Route path="/register-tenant" element={<RegisterTenantPage />} />
            <Route path="/portal" element={<CustomerPortalPage />} />

            {/* Protected Staff / ISP Admin Routes */}
            <Route path="/" element={<AppLayout />}>
              <Route index element={<RootIndexRoute />} />
              <Route path="customers" element={<TenantRouteGuard><CustomerListPage /></TenantRouteGuard>} />
              <Route path="customers/new" element={<TenantRouteGuard allowedSubRoles={['BILLING_ADMIN', 'TECHNICIAN']}><CustomerRegisterPage /></TenantRouteGuard>} />
              <Route path="network" element={<TenantRouteGuard allowedSubRoles={['TECHNICIAN']}><NetworkPage /></TenantRouteGuard>} />
              <Route path="packages" element={<TenantRouteGuard allowedSubRoles={['BILLING_ADMIN']}><PackagesPage /></TenantRouteGuard>} />
              <Route path="billing" element={<TenantRouteGuard allowedSubRoles={['BILLING_ADMIN']}><BillingPage /></TenantRouteGuard>} />
              <Route path="payments" element={<TenantRouteGuard allowedSubRoles={['BILLING_ADMIN', 'TECHNICIAN']}><PaymentsPage /></TenantRouteGuard>} />
              <Route path="reports" element={<TenantRouteGuard ownerOnly><ReportsPage /></TenantRouteGuard>} />
              <Route path="cycles" element={<TenantRouteGuard ownerOnly><BillingCyclePage /></TenantRouteGuard>} />
              <Route path="broadcasts" element={<TenantRouteGuard allowedSubRoles={['BILLING_ADMIN']}><BroadcastPage /></TenantRouteGuard>} />
              <Route path="tickets" element={<TenantRouteGuard><TicketListPage /></TenantRouteGuard>} />
              <Route path="tickets/platform" element={<TenantRouteGuard ownerOnly><PlatformTicketPage /></TenantRouteGuard>} />
              <Route path="settings/profile" element={<TenantRouteGuard ownerOnly><ProfileISPPage /></TenantRouteGuard>} />
              <Route path="settings/staff" element={<TenantRouteGuard ownerOnly><StaffManagementPage /></TenantRouteGuard>} />
              <Route path="settings/payment-methods" element={<TenantRouteGuard ownerOnly><PaymentMethodsPage /></TenantRouteGuard>} />
              <Route path="activity-logs" element={<TenantRouteGuard ownerOnly><ActivityLogsPage /></TenantRouteGuard>} />
              <Route path="superadmin" element={<SuperAdminPage />} />
            </Route>

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
};

export default App;

