import React, { createContext, useContext, useState } from 'react';
import { api } from '../lib/api';
import { UserRoleType, StaffSubRole, CustomerStatus } from '@isp/shared';

interface StaffUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRoleType;
  subRole?: StaffSubRole | null;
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
  logout: () => void;
  logoutCustomer: () => void;
  updateStaffUser: (updatedData: Partial<StaffUser>) => void;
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

  const loginStaff = async (payload: { tenantCode: string; email: string; password: string }) => {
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
    } finally {
      setIsLoading(false);
    }
  };

  const loginCustomer = async (payload: { tenantCode: string; identifier: string; password: string }) => {
    setIsLoading(true);
    try {
      const res = await api.post('/auth/login/customer', payload);
      const { token: receivedToken, customer } = res.data;
      setCustomerToken(receivedToken);
      setCustomerUser(customer);
      localStorage.setItem('isp_customer_token', receivedToken);
      localStorage.setItem('isp_customer_data', JSON.stringify(customer));
    } finally {
      setIsLoading(false);
    }
  };

  const logout = () => {
    setStaffToken(null);
    setStaffUser(null);
    localStorage.removeItem('isp_staff_token');
    localStorage.removeItem('isp_auth_token');
    localStorage.removeItem('isp_staff_data');
    window.location.href = '/login';
  };

  const logoutCustomer = () => {
    setCustomerToken(null);
    setCustomerUser(null);
    localStorage.removeItem('isp_customer_token');
    localStorage.removeItem('isp_customer_data');
    window.location.href = '/login';
  };

  const updateStaffUser = (updatedData: Partial<StaffUser>) => {
    setStaffUser((prev) => {
      if (!prev) return null;
      const updated = { ...prev, ...updatedData };
      localStorage.setItem('isp_staff_data', JSON.stringify(updated));
      return updated;
    });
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
        logout,
        logoutCustomer,
        updateStaffUser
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
