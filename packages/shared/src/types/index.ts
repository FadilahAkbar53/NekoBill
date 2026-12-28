import {
  SaasPlanTier,
  TenantStatus,
  UserRoleType,
  StaffSubRole,
  CustomerStatus,
  ServiceType,
  DeviceOwnership,
  BillingCycleMode,
  InvoiceStatus,
  PaymentStatus,
  PaymentMethodType,
  AuditAction,
  TicketStatus,
  TicketPriority,
  TicketCategory,
  PlatformTicketCategory
} from '../enums.js';

export interface TenantInfo {
  id: string;
  name: string;
  code: string;
  subdomain?: string | null;
  status: TenantStatus;
  phone: string;
  email: string;
  address?: string | null;
  logoUrl?: string | null;
  invoiceHeader?: string | null;
  invoiceFooter?: string | null;
  planTier: SaasPlanTier;
  createdAt: Date | string;
}

export interface UserProfile {
  id: string;
  tenantId?: string | null;
  email: string;
  fullName: string;
  phone?: string | null;
  role: UserRoleType;
  subRole?: StaffSubRole | null;
  isActive: boolean;
  tenant?: TenantInfo | null;
}

export interface CustomerAuthProfile {
  id: string;
  tenantId: string;
  customerNumber: string;
  fullName: string;
  email?: string | null;
  phone: string;
  status: CustomerStatus;
  firstLogin: boolean;
}

export interface RegionDto {
  id: string;
  tenantId: string;
  code: string;
  name: string;
  description?: string | null;
}

export interface OdcDto {
  id: string;
  tenantId: string;
  regionId: string;
  code: string;
  name: string;
  latitude?: number | null;
  longitude?: number | null;
  description?: string | null;
}

export interface OdpPortDto {
  id: string;
  odpId: string;
  portNumber: number;
  isUsed: boolean;
  customerServiceId?: string | null;
}

export interface OdpDto {
  id: string;
  tenantId: string;
  odcId: string;
  code: string;
  name: string;
  latitude?: number | null;
  longitude?: number | null;
  totalPorts: number;
  usedPorts: number;
  availablePorts: number;
  ports?: OdpPortDto[];
}

export interface ServicePackageDto {
  id: string;
  tenantId: string;
  name: string;
  speedMbps: number;
  monthlyFee: number;
  installationFeeDefault: number;
  serviceType: ServiceType;
  isActive: boolean;
  description?: string | null;
}

export interface CustomerDto {
  id: string;
  tenantId: string;
  customerNumber: string;
  fullName: string;
  nikMasked?: string | null;
  email?: string | null;
  phone: string;
  altPhone?: string | null;
  ktpAddress?: string | null;
  installationAddress: string;
  rtRw?: string | null;
  village: string;
  district: string;
  regency: string;
  province: string;
  latitude?: number | null;
  longitude?: number | null;
  status: CustomerStatus;
  balance: number;
  createdAt: Date | string;
  activeService?: CustomerServiceDto | null;
}

export interface CustomerServiceDto {
  id: string;
  customerId: string;
  packageId: string;
  packageName?: string;
  monthlyFee: number;
  odpPortId?: string | null;
  odpCode?: string | null;
  portNumber?: number | null;
  serviceType: ServiceType;
  activatedAt?: Date | string | null;
  status: CustomerStatus;
  pppoeUsername?: string | null;
}

export interface InvoiceItemDto {
  id: string;
  description: string;
  amount: number;
  type: string;
}

export interface InvoiceDto {
  id: string;
  tenantId: string;
  customerId: string;
  customerNumber: string;
  customerName: string;
  invoiceNumber: string;
  billingPeriod: string; // YYYY-MM
  subtotal: number;
  discount: number;
  penaltyFee: number;
  taxAmount: number;
  totalAmount: number;
  paidAmount: number;
  remainingAmount: number;
  status: InvoiceStatus;
  issueDate: Date | string;
  dueDate: Date | string;
  items: InvoiceItemDto[];
  createdAt: Date | string;
}

export interface PaymentDto {
  id: string;
  tenantId: string;
  customerId: string;
  customerName?: string;
  receiptNumber: string;
  amount: number;
  methodType: PaymentMethodType;
  methodName: string;
  accountNumber?: string | null;
  accountHolder?: string | null;
  proofUrl?: string | null;
  status: PaymentStatus;
  paidAt: Date | string;
  confirmedAt?: Date | string | null;
  confirmedBy?: string | null;
  rejectionReason?: string | null;
  isVoided: boolean;
  voidReason?: string | null;
  allocations?: {
    invoiceId: string;
    invoiceNumber: string;
    amount: number;
  }[];
}

export interface DashboardSummary {
  revenueThisMonth: number;
  unpaidAmount: number;
  activeCustomerCount: number;
  isolatedCustomerCount: number;
  pendingPaymentCount: number;
  totalOdpCount: number;
  totalPortCapacity: number;
  usedPortCapacity: number;
}

export interface TicketStatusHistoryItem {
  id: string;
  ticketId: string;
  previousStatus: string;
  newStatus: TicketStatus;
  changedByName: string;
  changedByRole: string;
  changedById: string;
  notes?: string | null;
  changedAt: string;
  createdAt: string;
}

export interface TicketMessageItem {
  id: string;
  ticketId: string;
  senderType: 'STAFF' | 'CUSTOMER';
  senderId: string;
  senderName: string;
  message: string;
  attachmentUrl?: string | null;
  createdAt: string;
}

export interface SupportTicketItem {
  id: string;
  ticketNumber: string;
  tenantId: string;
  customerId: string;
  customerNumber?: string;
  customerName?: string;
  customerPhone?: string;
  customerAddress?: string;
  title: string;
  description: string;
  category: TicketCategory;
  priority: TicketPriority;
  status: TicketStatus;
  assignedToUserId?: string | null;
  assignedToName?: string | null;
  resolvedAt?: string | null;
  resolvedByUserId?: string | null;
  resolvedByName?: string | null;
  resolutionNotes?: string | null;
  attachmentUrl?: string | null;
  createdByRole: string;
  createdById: string;
  createdAt: string;
  updatedAt: string;
  history?: TicketStatusHistoryItem[];
  messages?: TicketMessageItem[];
}

// ============================================================
// PLATFORM SUPPORT TICKETS (ISP TENANT -> PLATFORM SUPER ADMIN)
// ============================================================
export interface PlatformTicketStatusHistoryItem {
  id: string;
  ticketId: string;
  previousStatus: string;
  newStatus: TicketStatus;
  changedByName: string;
  changedByRole: string;
  changedById: string;
  notes?: string | null;
  changedAt: string;
  createdAt: string;
}

export interface PlatformTicketMessageItem {
  id: string;
  ticketId: string;
  senderType: 'SUPER_ADMIN' | 'TENANT_STAFF';
  senderId: string;
  senderName: string;
  senderRole: string;
  message: string;
  attachmentUrl?: string | null;
  createdAt: string;
}

export interface PlatformTicketItem {
  id: string;
  ticketNumber: string;
  tenantId: string;
  tenantName?: string;
  tenantCode?: string;
  tenantPlanTier?: string;
  title: string;
  description: string;
  category: PlatformTicketCategory;
  priority: TicketPriority;
  status: TicketStatus;
  attachmentUrl?: string | null;
  resolvedAt?: string | null;
  resolvedById?: string | null;
  resolvedByName?: string | null;
  resolutionNotes?: string | null;
  createdByUserId: string;
  createdByName?: string;
  createdByRole?: string;
  createdByPhone?: string;
  createdByEmail?: string;
  createdAt: string;
  updatedAt: string;
  history?: PlatformTicketStatusHistoryItem[];
  messages?: PlatformTicketMessageItem[];
}


