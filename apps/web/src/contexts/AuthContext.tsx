import React, { createContext, useContext, useState, useEffect } from 'react';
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
  authType: 'staff' | 'customer' | null;
  staffUser: StaffUser | null;
  customerUser: CustomerUser | null;
  isLoading: boolean;
  loginStaff: (data: any) => Promise<void>;
  loginCustomer: (data: any) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('isp_auth_token'));
  const [authType, setAuthType] = useState<'staff' | 'customer' | null>(
    () => (localStorage.getItem('isp_auth_type') as any) || null
  );
  const [staffUser, setStaffUser] = useState<StaffUser | null>(() => {
    const saved = localStorage.getItem('isp_user_data');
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
      setToken(receivedToken);
      setAuthType('staff');
      setStaffUser(user);
      localStorage.setItem('isp_auth_token', receivedToken);
      localStorage.setItem('isp_auth_type', 'staff');
      localStorage.setItem('isp_user_data', JSON.stringify(user));
    } finally {
      setIsLoading(false);
    }
  };

  const loginCustomer = async (payload: { tenantCode: string; identifier: string; password: string }) => {
    setIsLoading(true);
    try {
      const res = await api.post('/auth/login/customer', payload);
      const { token: receivedToken, customer } = res.data;
      setToken(receivedToken);
      setAuthType('customer');
      setCustomerUser(customer);
      localStorage.setItem('isp_auth_token', receivedToken);
      localStorage.setItem('isp_auth_type', 'customer');
      localStorage.setItem('isp_customer_data', JSON.stringify(customer));
    } finally {
      setIsLoading(false);
    }
  };

  const logout = () => {
    setToken(null);
    setAuthType(null);
    setStaffUser(null);
    setCustomerUser(null);
    localStorage.removeItem('isp_auth_token');
    localStorage.removeItem('isp_auth_type');
    localStorage.removeItem('isp_user_data');
    localStorage.removeItem('isp_customer_data');
    window.location.href = '/login';
  };

  return (
    <AuthContext.Provider
      value={{
        token,
        authType,
        staffUser,
        customerUser,
        isLoading,
        loginStaff,
        loginCustomer,
        logout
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
