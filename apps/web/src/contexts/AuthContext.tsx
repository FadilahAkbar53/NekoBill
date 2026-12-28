import React, { createContext, useContext, useState } from 'react';
import { api } from '../lib/api';
import { UserRoleType, StaffSubRole, CustomerStatus } from '@isp/shared';

interface StaffUser {
  id: string;
  email: string;
  fullName: string;
  phone?: string | null;
  role: UserRoleType;
  subRole?: StaffSubRole | null;
  isImpersonated?: boolean;
  tenant: {
    id: string;
    name: string;
    code: string;
    planTier: string;
    status: string;
    logoUrl?: string | null;
  };
}

interface CustomerUser {
  id: string;
  tenantId: string;
  customerNumber: string;
  fullName: string;
  phone: string;
  email?: string | null;
  status: CustomerStatus;
  firstLogin: boolean;
  tenant: {
    id: string;
    name: string;
    code: string;
    logoUrl?: string | null;
  };
}

interface AuthContextType {
  token: string | null;
  staffToken: string | null;
  customerToken: string | null;
  authType: 'staff' | 'customer' | null;
  staffUser: StaffUser | null;
  customerUser: CustomerUser | null;
  isLoading: boolean;
  loginStaff: (data: any) => Promise<void>;
  loginCustomer: (data: any) => Promise<void>;
  loginSuperAdmin: (data: { email: string; password: string }) => Promise<void>;
  logout: (reason?: 'idle' | 'expired' | 'manual' | unknown) => void;
  logoutCustomer: (reason?: 'idle' | 'expired' | 'manual' | unknown) => void;
  updateStaffUser: (updatedData: Partial<StaffUser>, newToken?: string) => void;
  impersonateTenant: (data: { token: string; user: StaffUser }) => void;
  stopImpersonation: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [staffToken, setStaffToken] = useState<string | null>(
    () => localStorage.getItem('isp_staff_token') || localStorage.getItem('isp_auth_token')
  );
  const [customerToken, setCustomerToken] = useState<string | null>(
    () => localStorage.getItem('isp_customer_token')
  );
  const [authType, setAuthType] = useState<'staff' | 'customer' | null>(
    () => (localStorage.getItem('isp_auth_type') as any) || (localStorage.getItem('isp_staff_token') ? 'staff' : null)
  );

  const [staffUser, setStaffUser] = useState<StaffUser | null>(() => {
    const saved = localStorage.getItem('isp_staff_data') || localStorage.getItem('isp_user_data');
    return saved ? JSON.parse(saved) : null;
  });

  const [customerUser, setCustomerUser] = useState<CustomerUser | null>(() => {
    const saved = localStorage.getItem('isp_customer_data');
    return saved ? JSON.parse(saved) : null;
  });

  const [isLoading, setIsLoading] = useState(false);

  const loginStaff = async (payload: { tenantCode?: string; email: string; password: string }) => {
    setIsLoading(true);
    try {
      const res = await api.post('/auth/login/staff', payload);
      const { token: receivedToken, user } = res.data;
      setStaffToken(receivedToken);
      setAuthType('staff');
      setStaffUser(user);
      localStorage.setItem('isp_staff_token', receivedToken);
      localStorage.setItem('isp_auth_token', receivedToken); // backward compatibility
      localStorage.setItem('isp_auth_type', 'staff');
      localStorage.setItem('isp_staff_data', JSON.stringify(user));
      localStorage.setItem('isp_staff_last_activity', String(Date.now()));
    } finally {
      setIsLoading(false);
    }
  };

  const loginCustomer = async (payload: { tenantCode?: string; identifier: string; password: string }) => {
    setIsLoading(true);
    try {
      const res = await api.post('/auth/login/customer', payload);
      const { token: receivedToken, customer } = res.data;
      setCustomerToken(receivedToken);
      setCustomerUser(customer);
      localStorage.setItem('isp_customer_token', receivedToken);
      localStorage.setItem('isp_customer_data', JSON.stringify(customer));
      localStorage.setItem('isp_customer_last_activity', String(Date.now()));
    } finally {
      setIsLoading(false);
    }
  };

  const loginSuperAdmin = async (payload: { email: string; password: string }) => {
    setIsLoading(true);
    try {
      const res = await api.post('/auth/login/superadmin', payload);
      const { token: receivedToken, user } = res.data;
      setStaffToken(receivedToken);
      setAuthType('staff');
      setStaffUser(user);
      localStorage.setItem('isp_staff_token', receivedToken);
      localStorage.setItem('isp_auth_token', receivedToken);
      localStorage.setItem('isp_auth_type', 'staff');
      localStorage.setItem('isp_staff_data', JSON.stringify(user));
      localStorage.setItem('isp_staff_last_activity', String(Date.now()));
    } finally {
      setIsLoading(false);
    }
  };

  const logout = (reason?: 'idle' | 'expired' | 'manual' | unknown) => {
    const normalizedReason = reason === 'idle' || reason === 'expired' ? reason : 'manual';
    const isSuperAdmin = staffUser?.role === 'SUPER_ADMIN' && !staffUser?.isImpersonated;
    setStaffToken(null);
    setStaffUser(null);
    localStorage.removeItem('isp_staff_token');
    localStorage.removeItem('isp_auth_token');
    localStorage.removeItem('isp_staff_data');
    localStorage.removeItem('isp_staff_last_activity');
    localStorage.removeItem('isp_superadmin_backup_token');
    localStorage.removeItem('isp_superadmin_backup_data');
    const query = normalizedReason !== 'manual' ? `?reason=${normalizedReason}` : '';
    if (isSuperAdmin || staffUser?.isImpersonated) {
      window.location.href = `/admin/login${query}`;
    } else {
      window.location.href = `/login${query ? `${query}&tab=staff` : ''}`;
    }
  };

  const logoutCustomer = (reason?: 'idle' | 'expired' | 'manual' | unknown) => {
    const normalizedReason = reason === 'idle' || reason === 'expired' ? reason : 'manual';
    setCustomerToken(null);
    setCustomerUser(null);
    localStorage.removeItem('isp_customer_token');
    localStorage.removeItem('isp_customer_data');
    localStorage.removeItem('isp_customer_last_activity');
    const query = normalizedReason !== 'manual' ? `?reason=${normalizedReason}&tab=customer` : '?tab=customer';
    window.location.href = `/login${query}`;
  };

  const updateStaffUser = (updatedData: Partial<StaffUser>, newToken?: string) => {
    setStaffUser((prev) => {
      if (!prev) return null;
      const updated = { ...prev, ...updatedData };
      localStorage.setItem('isp_staff_data', JSON.stringify(updated));
      return updated;
    });
    if (newToken) {
      setStaffToken(newToken);
      localStorage.setItem('isp_staff_token', newToken);
      localStorage.setItem('isp_auth_token', newToken);
    }
  };

  const impersonateTenant = (data: { token: string; user: StaffUser }) => {
    // Backup current superadmin credentials if not already impersonating
    if (staffToken && staffUser?.role === 'SUPER_ADMIN') {
      localStorage.setItem('isp_superadmin_backup_token', staffToken);
      localStorage.setItem('isp_superadmin_backup_data', JSON.stringify(staffUser));
    }
    setStaffToken(data.token);
    const impersonatedUser = { ...data.user, isImpersonated: true };
    setStaffUser(impersonatedUser);
    localStorage.setItem('isp_staff_token', data.token);
    localStorage.setItem('isp_auth_token', data.token);
    localStorage.setItem('isp_staff_data', JSON.stringify(impersonatedUser));
    localStorage.setItem('isp_staff_last_activity', String(Date.now()));
    window.location.href = '/';
  };

  const stopImpersonation = () => {
    const backupToken = localStorage.getItem('isp_superadmin_backup_token');
    const backupData = localStorage.getItem('isp_superadmin_backup_data');
    if (backupToken && backupData) {
      const restoredUser = JSON.parse(backupData);
      setStaffToken(backupToken);
      setStaffUser(restoredUser);
      localStorage.setItem('isp_staff_token', backupToken);
      localStorage.setItem('isp_auth_token', backupToken);
      localStorage.setItem('isp_staff_data', backupData);
      localStorage.removeItem('isp_superadmin_backup_token');
      localStorage.removeItem('isp_superadmin_backup_data');
      window.location.href = '/superadmin';
    } else {
      logout();
    }
  };

  return (
    <AuthContext.Provider
      value={{
        token: staffToken,
        staffToken,
        customerToken,
        authType: staffToken ? 'staff' : customerToken ? 'customer' : null,
        staffUser,
        customerUser,
        isLoading,
        loginStaff,
        loginCustomer,
        loginSuperAdmin,
        logout,
        logoutCustomer,
        updateStaffUser,
        impersonateTenant,
        stopImpersonation
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};
