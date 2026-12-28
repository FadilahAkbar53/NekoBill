import { UserRoleType, StaffSubRole, CustomerStatus } from '@isp/shared';

declare global {
  namespace Express {
    interface Request {
      user?: {
        userId: string;
        tenantId: string | null;
        role: UserRoleType;
        subRole: StaffSubRole | null;
        email: string;
        fullName?: string;
      };
      customer?: {
        customerId: string;
        tenantId: string;
        customerNumber: string;
        status: CustomerStatus;
      };
      tenantId?: string;
    }
  }
}

