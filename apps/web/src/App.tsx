import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from './contexts/AuthContext';
import { AppLayout } from './components/layout/AppLayout';

// Pages
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterTenantPage } from './pages/auth/RegisterTenantPage';
import { DashboardPage } from './pages/dashboard/DashboardPage';
import { CustomerListPage } from './pages/customers/CustomerListPage';
import { CustomerRegisterPage } from './pages/customers/CustomerRegisterPage';
import { NetworkPage } from './pages/network/NetworkPage';
import { PackagesPage } from './pages/packages/PackagesPage';
import { BillingPage } from './pages/billing/BillingPage';
import { PaymentsPage } from './pages/payments/PaymentsPage';
import { ReportsPage } from './pages/reports/ReportsPage';
import { BillingCyclePage } from './pages/billing/BillingCyclePage';
import { CustomerPortalPage } from './pages/portal/CustomerPortalPage';
import { ProfileISPPage } from './pages/settings/ProfileISPPage';
import { StaffManagementPage } from './pages/settings/StaffManagementPage';
import { PaymentMethodsPage } from './pages/settings/PaymentMethodsPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1
    }
  }
});

export const App: React.FC = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            {/* Public Routes */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register-tenant" element={<RegisterTenantPage />} />
            <Route path="/portal" element={<CustomerPortalPage />} />

            {/* Protected Staff / ISP Admin Routes */}
            <Route path="/" element={<AppLayout />}>
              <Route index element={<DashboardPage />} />
              <Route path="customers" element={<CustomerListPage />} />
              <Route path="customers/new" element={<CustomerRegisterPage />} />
              <Route path="network" element={<NetworkPage />} />
              <Route path="packages" element={<PackagesPage />} />
              <Route path="billing" element={<BillingPage />} />
              <Route path="payments" element={<PaymentsPage />} />
              <Route path="reports" element={<ReportsPage />} />
              <Route path="cycles" element={<BillingCyclePage />} />
              <Route path="settings/profile" element={<ProfileISPPage />} />
              <Route path="settings/staff" element={<StaffManagementPage />} />
              <Route path="settings/payment-methods" element={<PaymentMethodsPage />} />
            </Route>

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
};

export default App;

