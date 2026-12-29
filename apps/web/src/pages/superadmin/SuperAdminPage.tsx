import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { UPLOAD_RULES, validateSelectedFile } from '../../lib/uploadValidation';
import { useAuth } from '../../contexts/AuthContext';
import { Navigate, useSearchParams } from 'react-router-dom';
import { SuperAdminProfileTab } from './SuperAdminProfileTab';
import {
  ShieldAlert,
  Building2,
  Users,
  Network,
  CreditCard,
  PlusCircle,
  Search,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Eye,
  Edit3,
  RefreshCw,
  LogOut,
  ExternalLink,
  Crown,
  Key,
  Calendar,
  Lock,
  Phone,
  Mail,
  MapPin,
  TrendingUp,
  Sliders,
  FileText,
  Clock,
  Sparkles,
  Zap,
  ArrowRight,
  Server,
  Activity,
  Cpu,
  Trash2,
  Receipt,
  Copy,
  Check,
  QrCode,
  AlertCircle,
  Ban,
  PlayCircle,
  Image,
  Download,
  Megaphone,
  Bell,
  Send,
  Radio,
  LifeBuoy,
  MessageSquare,
  Flame,
  X,
  User,
  ShieldCheck,
  Paperclip,
  History as HistoryIcon,
  LogIn,
  Filter,
  Upload,
  MoreVertical,
  BarChart3,
  Package
} from 'lucide-react';
import {
  SaasPlanTier,
  TenantStatus,
  AuditAction,
  TicketStatus,
  TicketPriority,
  PlatformTicketCategory,
  PlatformTicketItem
} from '@isp/shared';

interface TenantItem {
  id: string;
  name: string;
  code: string;
  status: TenantStatus;
  planTier: SaasPlanTier | string;
  billingModel?: 'FLAT' | 'PER_SUBSCRIBER' | string;
  isUnlimitedCustomers?: boolean;
  pricePerSubscriber?: number;
  partnershipBillingDay?: number;
  estimatedMonthlyBill?: number;
  phone: string | null;
  email: string | null;
  address: string | null;
  logoUrl: string | null;
  maxCustomers: number;
  maxStaff: number;
  activeCustomers: number;
  isolatedCustomers?: number;
  billableCustomers?: number;
  customerUsagePercent: number;
  staffCount: number;
  odpCount: number;
  owner: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
  } | null;
  createdAt: string;
  updatedAt: string;
}

interface SuperAdminDashboardData {
  summary: {
    totalTenants: number;
    activeTenants: number;
    trialTenants: number;
    suspendedTenants: number;
    totalCustomers: number;
    activeCustomers: number;
    totalStaff: number;
    totalOdps: number;
    estimatedMrr: number;
    planBreakdown: {
      STARTER: number;
      BUSINESS: number;
      PRO: number;
      PER_SUBSCRIBER?: number;
    };
    planDistribution?: Array<{
      id: string;
      code: string;
      name: string;
      price: number;
      billingCycle: string;
      billingModel?: string;
      pricePerSubscriber?: number;
      isUnlimitedCustomers?: boolean;
      maxCustomers: number;
      maxStaff: number;
      tenantCount: number;
      activeTenantCount: number;
    }>;
  };
  tenants: TenantItem[];
  recentLogs: Array<{
    id: string;
    action: string;
    entity: string;
    entityId: string;
    details: string;
    createdAt: string;
    tenant: { id: string; name: string; code: string } | null;
    user: { id: string; fullName: string; role: string } | null;
  }>;
}

export interface SaasPlanItem {
  id: string;
  code: string;
  name: string;
  price: number;
  billingCycle: string;
  billingModel?: 'FLAT' | 'PER_SUBSCRIBER' | string;
  pricePerSubscriber?: number;
  isUnlimitedCustomers?: boolean;
  maxCustomers: number;
  maxStaff: number;
  maxRouters: number;
  description: string;
  features: string[];
  isPopular: boolean;
  badgeText: string | null;
  sortOrder: number;
  qrisImageUrl?: string | null;
  tenantCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface SaasPaymentMethodItem {
  id: string;
  code: string;
  name: string;
  type: string;
  accountNumber: string;
  accountName: string;
  qrImageUrl?: string | null;
  instructions?: string | null;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface SaasInvoiceItem {
  id: string;
  invoiceNumber: string;
  tenantId: string;
  planCode: string;
  planName: string;
  billingModel?: 'FLAT' | 'PER_SUBSCRIBER' | string;
  billableCustomerCount?: number | null;
  activeCustomerCount?: number | null;
  isolatedCustomerCount?: number | null;
  pricePerSubscriber?: number | null;
  billingBreakdown?: string | null;
  amount: number;
  period: string;
  issueDate: string;
  dueDate: string;
  status: 'UNPAID' | 'PENDING_CONFIRMATION' | 'PAID' | 'OVERDUE' | 'CANCELLED';
  paymentMethodId?: string | null;
  paymentProofUrl?: string | null;
  paymentNotes?: string | null;
  paidAt?: string | null;
  tenantName?: string;
  tenantCode?: string;
  tenantStatus?: string;
  paymentMethodName?: string;
  paymentMethodType?: string;
  paymentMethodAccount?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PlatformBroadcastItem {
  id: string;
  title: string;
  content: string;
  category: 'INFO' | 'MAINTENANCE' | 'UPDATE' | 'WARNING' | 'CRITICAL';
  priority: 'NORMAL' | 'HIGH' | 'URGENT';
  targetType: 'ALL_ISPS' | 'PLAN_TIER' | 'SPECIFIC_TENANT';
  targetPlanTier?: string | null;
  targetTenantId?: string | null;
  displayMode: 'NORMAL' | 'BANNER' | 'POPUP';
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  expiresAt?: string | null;
  publishedAt?: string | null;
  readCount?: number;
  authorEmail?: string | null;
  createdAt: string;
  updatedAt: string;
}

export const SuperAdminPage: React.FC = () => {
  const { staffUser, impersonateTenant } = useAuth();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  // Guard: Must be SUPER_ADMIN
  if (staffUser?.role !== 'SUPER_ADMIN') {
    return <Navigate to="/admin/login" replace />;
  }

  // Active Tab from URL query: 'overview' | 'tenants' | 'recap' | 'plans' | 'invoices' | 'broadcasts' | 'tickets' | 'audit' | 'system' | 'profile'
  const validTabs = ['overview', 'tenants', 'recap', 'plans', 'invoices', 'broadcasts', 'tickets', 'audit', 'system', 'profile'] as const;
  type SuperAdminTab = typeof validTabs[number];

  const tabFromUrl = searchParams.get('tab') as SuperAdminTab;
  const activeTab: SuperAdminTab = validTabs.includes(tabFromUrl) ? tabFromUrl : 'overview';

  const setActiveTab = (tab: SuperAdminTab) => {
    setSearchParams({ tab });
  };

  // Filters for Tenants
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [planFilter, setPlanFilter] = useState<string>('ALL');

  // Monthly Tenant Recap State
  const [recapMonth, setRecapMonth] = useState<number>(new Date().getMonth() + 1);
  const [recapYear, setRecapYear] = useState<number>(new Date().getFullYear());
  const [recapTenantId, setRecapTenantId] = useState<string>('ALL');

  // Modals for Tenants
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingTenant, setEditingTenant] = useState<TenantItem | null>(null);
  const [detailTenantId, setDetailTenantId] = useState<string | null>(null);
  const [openActionMenuId, setOpenActionMenuId] = useState<string | null>(null);
  const [statusChangeTenant, setStatusChangeTenant] = useState<{ tenant: TenantItem; newStatus: TenantStatus } | null>(null);
  const [suspendReason, setSuspendReason] = useState('');

  // Modals for SaaS Plans (CRUD)
  const [isCreatePlanModalOpen, setIsCreatePlanModalOpen] = useState(false);
  const [createPlanForm, setCreatePlanForm] = useState({
    code: '',
    name: '',
    price: 300000,
    billingCycle: 'MONTHLY',
    billingModel: 'FLAT',
    pricePerSubscriber: 2000,
    isUnlimitedCustomers: false,
    maxCustomers: 250,
    maxStaff: 5,
    maxRouters: 2,
    description: '',
    featuresText: '',
    isPopular: false,
    badgeText: '',
    sortOrder: 4,
    qrisImageUrl: ''
  });
  const [createPlanError, setCreatePlanError] = useState<string | null>(null);
  const [uploadingCreatePlanQr, setUploadingCreatePlanQr] = useState(false);

  const openCreatePlanModal = () => {
    setCreatePlanForm({
      code: '',
      name: '',
      price: 300000,
      billingCycle: 'MONTHLY',
      billingModel: 'FLAT',
      pricePerSubscriber: 2000,
      isUnlimitedCustomers: false,
      maxCustomers: 250,
      maxStaff: 5,
      maxRouters: 2,
      description: 'Untuk ISP Berkembang',
      featuresText:
        'Maksimal 250 Pelanggan Aktif\nMaksimal 5 Akun Staf / Teknisi\nMulti Router MikroTik & OLT\nBilling Otomatis & Reminder WhatsApp',
      isPopular: false,
      badgeText: '',
      sortOrder: 4,
      qrisImageUrl: ''
    });
    setCreatePlanError(null);
    setIsCreatePlanModalOpen(true);
  };

  const [editingPlan, setEditingPlan] = useState<SaasPlanItem | null>(null);
  const [editPlanForm, setEditPlanForm] = useState({
    name: '',
    price: 0,
    billingCycle: 'MONTHLY',
    billingModel: 'FLAT',
    pricePerSubscriber: 2000,
    isUnlimitedCustomers: false,
    maxCustomers: 0,
    maxStaff: 0,
    maxRouters: 1,
    description: '',
    featuresText: '',
    isPopular: false,
    badgeText: '',
    sortOrder: 0,
    qrisImageUrl: ''
  });
  const [editPlanError, setEditPlanError] = useState<string | null>(null);
  const [uploadingEditPlanQr, setUploadingEditPlanQr] = useState(false);

  const openEditPlanModal = (plan: SaasPlanItem) => {
    const bm = String(plan.billingModel || (plan.code === 'PER_SUBSCRIBER' ? 'PER_SUBSCRIBER' : 'FLAT')).toUpperCase();
    setEditingPlan(plan);
    setEditPlanForm({
      name: plan.name,
      price: plan.price,
      billingCycle: plan.billingCycle || 'MONTHLY',
      billingModel: bm,
      pricePerSubscriber: plan.pricePerSubscriber || (bm === 'PER_SUBSCRIBER' ? plan.price || 2000 : 2000),
      isUnlimitedCustomers: bm === 'PER_SUBSCRIBER' || Boolean(plan.isUnlimitedCustomers),
      maxCustomers: plan.maxCustomers,
      maxStaff: plan.maxStaff,
      maxRouters: plan.maxRouters || 1,
      description: plan.description || '',
      featuresText: Array.isArray(plan.features) ? plan.features.join('\n') : '',
      isPopular: plan.isPopular,
      badgeText: plan.badgeText || '',
      sortOrder: plan.sortOrder || 0,
      qrisImageUrl: plan.qrisImageUrl || ''
    });
    setEditPlanError(null);
  };

  // --- Invoices & SaaS Billing States ---
  const [invoiceSubTab, setInvoiceSubTab] = useState<'invoices' | 'payment_methods'>('invoices');
  const [invoiceStatusFilter, setInvoiceStatusFilter] = useState<string>('ALL');
  const [invoiceSearchQuery, setInvoiceSearchQuery] = useState('');
  const [copiedText, setCopiedText] = useState<string | null>(null);

  // Modal: Create Manual Invoice
  const [isCreateInvoiceModalOpen, setIsCreateInvoiceModalOpen] = useState(false);
  const [createInvoiceForm, setCreateInvoiceForm] = useState({
    tenantId: '',
    planCode: 'STARTER',
    amount: 150000,
    period: new Date().toISOString().slice(0, 7), // YYYY-MM
    dueDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10) // +7 days
  });
  const [createInvoiceError, setCreateInvoiceError] = useState<string | null>(null);

  // Modal: View Payment Proof
  const [viewingProofInvoice, setViewingProofInvoice] = useState<SaasInvoiceItem | null>(null);

  // Modal: Create / Edit Payment Method
  const [isPaymentMethodModalOpen, setIsPaymentMethodModalOpen] = useState(false);
  const [editingPaymentMethod, setEditingPaymentMethod] = useState<SaasPaymentMethodItem | null>(null);
  const [paymentMethodForm, setPaymentMethodForm] = useState({
    code: '',
    name: '',
    type: 'BANK_TRANSFER',
    accountNumber: '',
    accountName: '',
    qrImageUrl: '',
    instructions: '',
    isActive: true,
    sortOrder: 1
  });
  const [paymentMethodError, setPaymentMethodError] = useState<string | null>(null);
  const [uploadingMethodQr, setUploadingMethodQr] = useState(false);

  const handleSaasQrUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'method' | 'createPlan' | 'editPlan'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const uploadCategory =
      target === 'method' ? 'PAYMENT_METHOD_QRIS' : 'PACKAGE_QRIS';
    const validationError = validateSelectedFile(uploadCategory, file);
    if (validationError) {
      if (target === 'method') setPaymentMethodError(validationError);
      else if (target === 'createPlan') setCreatePlanError(validationError);
      else setEditPlanError(validationError);
      e.target.value = '';
      return;
    }

    const uploadData = new FormData();
    uploadData.append('category', uploadCategory);
    const label =
      target === 'method'
        ? paymentMethodForm.name || paymentMethodForm.code
        : target === 'createPlan'
        ? createPlanForm.name || createPlanForm.code
        : editPlanForm.name || editingPlan?.code || '';
    if (label) {
      uploadData.append('itemName', label);
    }
    uploadData.append('file', file);

    if (target === 'method') setUploadingMethodQr(true);
    else if (target === 'createPlan') setUploadingCreatePlanQr(true);
    else setUploadingEditPlanQr(true);

    try {
      const res = await api.post('/upload', uploadData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      const url = res.data.data.url;
      if (target === 'method') {
        setPaymentMethodForm((prev) => ({ ...prev, qrImageUrl: url }));
      } else if (target === 'createPlan') {
        setCreatePlanForm((prev) => ({ ...prev, qrisImageUrl: url }));
      } else {
        setEditPlanForm((prev) => ({ ...prev, qrisImageUrl: url }));
      }
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Gagal mengunggah gambar QRIS ke Cloudinary';
      if (target === 'method') setPaymentMethodError(msg);
      else if (target === 'createPlan') setCreatePlanError(msg);
      else setEditPlanError(msg);
    } finally {
      e.target.value = '';
      if (target === 'method') setUploadingMethodQr(false);
      else if (target === 'createPlan') setUploadingCreatePlanQr(false);
      else setUploadingEditPlanQr(false);
    }
  };

  // --- Broadcasts & Platform Announcements States ---
  const [broadcastSearchQuery, setBroadcastSearchQuery] = useState('');
  const [broadcastCategoryFilter, setBroadcastCategoryFilter] = useState('ALL');
  const [broadcastStatusFilter, setBroadcastStatusFilter] = useState('ALL');

  const [isBroadcastModalOpen, setIsBroadcastModalOpen] = useState(false);
  const [editingBroadcast, setEditingBroadcast] = useState<PlatformBroadcastItem | null>(null);
  const [broadcastForm, setBroadcastForm] = useState({
    title: '',
    content: '',
    category: 'INFO' as 'INFO' | 'MAINTENANCE' | 'UPDATE' | 'WARNING' | 'CRITICAL',
    priority: 'NORMAL' as 'NORMAL' | 'HIGH' | 'URGENT',
    targetType: 'ALL_ISPS' as 'ALL_ISPS' | 'PLAN_TIER' | 'SPECIFIC_TENANT',
    targetPlanTier: 'STARTER',
    targetTenantId: '',
    displayMode: 'NORMAL' as 'NORMAL' | 'BANNER' | 'POPUP',
    status: 'PUBLISHED' as 'DRAFT' | 'PUBLISHED' | 'ARCHIVED',
    expiresAt: ''
  });
  const [broadcastError, setBroadcastError] = useState<string | null>(null);

  const openCreateBroadcastModal = () => {
    setEditingBroadcast(null);
    setBroadcastForm({
      title: '',
      content: '',
      category: 'INFO',
      priority: 'NORMAL',
      targetType: 'ALL_ISPS',
      targetPlanTier: 'STARTER',
      targetTenantId: '',
      displayMode: 'NORMAL',
      status: 'PUBLISHED',
      expiresAt: ''
    });
    setBroadcastError(null);
    setIsBroadcastModalOpen(true);
  };

  const openEditBroadcastModal = (item: PlatformBroadcastItem) => {
    setEditingBroadcast(item);
    setBroadcastForm({
      title: item.title,
      content: item.content,
      category: item.category,
      priority: item.priority,
      targetType: item.targetType,
      targetPlanTier: item.targetPlanTier || 'STARTER',
      targetTenantId: item.targetTenantId || '',
      displayMode: item.displayMode,
      status: item.status,
      expiresAt: item.expiresAt ? new Date(item.expiresAt).toISOString().slice(0, 16) : ''
    });
    setBroadcastError(null);
    setIsBroadcastModalOpen(true);
  };

  // Feedback Notification Banner
  const [feedbackAlert, setFeedbackAlert] = useState<{
    type: 'success' | 'info' | 'error';
    title: string;
    message: string;
  } | null>(null);

  // Form State for Create Tenant (initialized completely blank)
  const [createForm, setCreateForm] = useState({
    name: '',
    code: '',
    planTier: SaasPlanTier.STARTER as string,
    billingModel: 'FLAT',
    pricePerSubscriber: 2000,
    partnershipBillingDay: 1,
    maxCustomers: 100,
    maxStaff: 2,
    ownerName: '',
    email: '',
    phone: '',
    password: '',
    address: ''
  });
  const [createError, setCreateError] = useState<string | null>(null);

  const openCreateModal = () => {
    const defaultPlan =
      plans.find((p) => p.code.toUpperCase() === SaasPlanTier.STARTER) || plans[0];
    const bm = String(defaultPlan?.billingModel || 'FLAT').toUpperCase();
    setCreateForm({
      name: '',
      code: '',
      planTier: defaultPlan?.code || SaasPlanTier.STARTER,
      billingModel: bm,
      pricePerSubscriber: defaultPlan?.pricePerSubscriber || 2000,
      partnershipBillingDay: 1,
      maxCustomers: bm === 'PER_SUBSCRIBER' ? 0 : defaultPlan?.maxCustomers ?? 100,
      maxStaff: defaultPlan?.maxStaff ?? (bm === 'PER_SUBSCRIBER' ? 3 : 2),
      ownerName: '',
      email: '',
      phone: '',
      password: '',
      address: ''
    });
    setCreateError(null);
    setIsCreateModalOpen(true);
  };

  // Form State for Edit Tenant
  const [editForm, setEditForm] = useState({
    name: '',
    planTier: SaasPlanTier.STARTER as string,
    billingModel: 'FLAT',
    pricePerSubscriber: 2000,
    partnershipBillingDay: 1,
    status: TenantStatus.ACTIVE,
    maxCustomers: 100,
    maxStaff: 2,
    ownerName: '',
    ownerPhone: '',
    email: '',
    phone: '',
    address: '',
    resetPassword: ''
  });
  const [editError, setEditError] = useState<string | null>(null);
  const [manualInvoiceBreakdown, setManualInvoiceBreakdown] = useState<string | null>(null);

  // Fetch Super Admin Dashboard
  const {
    data: dashboardData,
    isLoading: isDashLoading,
    refetch: refetchDash
  } = useQuery<SuperAdminDashboardData>({
    queryKey: ['superadmin-dashboard'],
    queryFn: async () => {
      const res = await api.get('/superadmin/dashboard');
      return res.data.data;
    }
  });

  // Fetch Tenants list with filters
  const {
    data: tenantsData,
    isLoading: isTenantsLoading,
    refetch: refetchTenants
  } = useQuery<TenantItem[]>({
    queryKey: ['superadmin-tenants', statusFilter, planFilter, searchQuery],
    queryFn: async () => {
      const res = await api.get('/superadmin/tenants', {
        params: {
          status: statusFilter !== 'ALL' ? statusFilter : undefined,
          planTier: planFilter !== 'ALL' ? planFilter : undefined,
          search: searchQuery.trim() || undefined
        }
      });
      return res.data.data;
    }
  });

  // Audit Log Filter States
  const [auditTenantFilter, setAuditTenantFilter] = useState<string>('ALL');
  const [auditCategoryFilter, setAuditCategoryFilter] = useState<string>('ALL');
  const [auditActionFilter, setAuditActionFilter] = useState<string>('ALL');
  const [auditRoleFilter, setAuditRoleFilter] = useState<string>('ALL');
  const [auditSortBy, setAuditSortBy] = useState<'createdAt' | 'category' | 'action' | 'role'>('createdAt');
  const [auditSortOrder, setAuditSortOrder] = useState<'asc' | 'desc'>('desc');
  const [auditStartDate, setAuditStartDate] = useState<string>('');
  const [auditEndDate, setAuditEndDate] = useState<string>('');
  const [auditSearch, setAuditSearch] = useState<string>('');
  const [auditLimit, setAuditLimit] = useState<number>(100);

  // Fetch Audit Logs
  const {
    data: auditLogs,
    isLoading: isAuditLoading,
    refetch: refetchAudit
  } = useQuery<any[]>({
    queryKey: [
      'superadmin-audit-logs',
      auditTenantFilter,
      auditCategoryFilter,
      auditActionFilter,
      auditRoleFilter,
      auditSortBy,
      auditSortOrder,
      auditStartDate,
      auditEndDate,
      auditSearch,
      auditLimit
    ],
    queryFn: async () => {
      const res = await api.get('/superadmin/audit-logs', {
        params: {
          tenantId: auditTenantFilter,
          category: auditCategoryFilter,
          action: auditActionFilter,
          role: auditRoleFilter,
          sortBy: auditSortBy,
          sortOrder: auditSortOrder,
          startDate: auditStartDate || undefined,
          endDate: auditEndDate || undefined,
          search: auditSearch.trim() || undefined,
          limit: auditLimit
        }
      });
      return res.data.data;
    },
    enabled: activeTab === 'audit'
  });

  // Fetch Active Storage Driver Status (Cloudinary / Local)
  const { data: storageStatus } = useQuery<{
    driver: 'cloudinary' | 'local';
    cloudinaryConfigured: boolean;
    cloudName: string | null;
    baseFolder: string | null;
    treeTemplate: string;
  }>({
    queryKey: ['superadmin-storage-status'],
    queryFn: async () => (await api.get('/upload/status')).data.data,
    enabled: activeTab === 'system'
  });

  // Fetch SaaS Plans (Dynamic CRUD)
  const {
    data: plansData,
    isLoading: isPlansLoading,
    refetch: refetchPlans
  } = useQuery<SaasPlanItem[]>({
    queryKey: ['superadmin-plans'],
    queryFn: async () => {
      const res = await api.get('/superadmin/plans');
      return res.data.data;
    }
  });
  const plans = plansData || [];

  // Fetch Deep Tenant Detail & Analytics (when row clicked)
  const {
    data: tenantDetail,
    isLoading: isTenantDetailLoading,
    refetch: refetchTenantDetail
  } = useQuery<{
    profile: {
      id: string;
      name: string;
      code: string;
      status: TenantStatus;
      planTier: string;
      planName: string;
      billingModel: string;
      isUnlimitedCustomers: boolean;
      pricePerSubscriber: number;
      partnershipBillingDay: number;
      estimatedSaasBill: number;
      phone: string;
      email: string;
      address: string | null;
      maxCustomers: number;
      maxStaff: number;
      createdAt: string;
      updatedAt: string;
      lastLoginAt: string | null;
      owner: {
        id: string;
        name: string;
        email: string;
        phone: string | null;
      } | null;
    };
    customerAnalytics: {
      totalCustomers: number;
      activeCustomers: number;
      isolatedCustomers: number;
      terminatedCustomers: number;
      pipelineCustomers: number;
      billableCustomers: number;
      newThisMonth: number;
      terminatedThisMonth: number;
      netGrowthThisMonth: number;
      isolatedRatePercent: number;
      monthlyTrend: Array<{ period: string; newCount: number; terminatedCount: number }>;
    };
    financialAnalytics: {
      currentBillingPeriod: string;
      estimatedIspMrr: number;
      arpu: number;
      billedThisMonth: number;
      collectedThisMonth: number;
      outstandingThisMonth: number;
      collectionRatePercent: number;
      invoiceCount: number;
      paidInvoiceCount: number;
      unpaidInvoiceCount: number;
    };
    infrastructure: {
      regionsCount: number;
      odcsCount: number;
      odpsCount: number;
      totalPorts: number;
      usedPorts: number;
      portUtilizationPercent: number;
      packagesCount: number;
      paymentMethodsCount: number;
      openSupportTickets: number;
    };
    packages: Array<{
      id: string;
      name: string;
      speedMbps: number;
      monthlyFee: number;
      isActive: boolean;
      subscriberCount: number;
    }>;
    staff: {
      activeCount: number;
      maxStaff: number;
      members: Array<{
        id: string;
        fullName: string;
        email: string;
        phone: string | null;
        role: string;
        subRole: string | null;
        isActive: boolean;
      }>;
    };
    saasInvoices: Array<{
      id: string;
      invoiceNumber: string;
      planCode: string;
      planName: string;
      amount: number;
      period: string;
      dueDate: string;
      status: string;
      billingBreakdown: string | null;
      paidAt: string | null;
    }>;
    recentActivities: Array<{
      id: string;
      action: string;
      entity: string;
      details: string | null;
      actorName: string;
      actorRole: string;
      createdAt: string;
    }>;
  }>({
    queryKey: ['superadmin-tenant-detail', detailTenantId],
    queryFn: async () => {
      const res = await api.get(`/superadmin/tenants/${detailTenantId}/detail`);
      return res.data.data;
    },
    enabled: Boolean(detailTenantId)
  });

  // Fetch Monthly Tenant Recap (Growth, Churn, Per-Subscriber Preview)
  const {
    data: recapData,
    isLoading: isRecapLoading,
    refetch: refetchRecap
  } = useQuery<{
    month: number;
    year: number;
    periodLabel: string;
    totals: {
      newRegistrations: number;
      terminatedInMonth: number;
      activeCount: number;
      isolatedCount: number;
      billableCount: number;
      estimatedTotalBill: number;
    };
    rows: Array<{
      tenantId: string;
      tenantName: string;
      tenantCode: string;
      tenantStatus: string;
      planCode: string;
      billingModel: string;
      pricePerSubscriber: number;
      partnershipBillingDay: number;
      activeCount: number;
      isolatedCount: number;
      terminatedTotal: number;
      billableCount: number;
      newRegistrations: number;
      terminatedInMonth: number;
      netGrowth: number;
      estimatedBill: number;
    }>;
  }>({
    queryKey: ['superadmin-recap', recapMonth, recapYear, recapTenantId],
    queryFn: async () => {
      const res = await api.get('/superadmin/tenant-recap', {
        params: {
          month: recapMonth,
          year: recapYear,
          ...(recapTenantId !== 'ALL' ? { tenantId: recapTenantId } : {})
        }
      });
      return res.data.data;
    },
    enabled: activeTab === 'recap'
  });

  // Mutation: Create SaaS Plan
  const createPlanMutation = useMutation({
    mutationFn: async (payload: typeof createPlanForm) => {
      const features = payload.featuresText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      const isPerSub = payload.billingModel === 'PER_SUBSCRIBER';
      const res = await api.post('/superadmin/plans', {
        code: payload.code,
        name: payload.name,
        price: isPerSub ? Number(payload.pricePerSubscriber) : Number(payload.price),
        billingCycle: payload.billingCycle,
        billingModel: payload.billingModel,
        pricePerSubscriber: isPerSub ? Number(payload.pricePerSubscriber) : 0,
        isUnlimitedCustomers: isPerSub || Boolean(payload.isUnlimitedCustomers),
        maxCustomers: isPerSub ? 0 : Number(payload.maxCustomers),
        maxStaff: Number(payload.maxStaff),
        maxRouters: Number(payload.maxRouters),
        description: payload.description,
        features,
        isPopular: payload.isPopular,
        badgeText: payload.badgeText || undefined,
        sortOrder: Number(payload.sortOrder),
        qrisImageUrl: payload.qrisImageUrl || null
      });
      return res.data;
    },
    onSuccess: () => {
      setIsCreatePlanModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['superadmin-plans'] });
      queryClient.invalidateQueries({ queryKey: ['superadmin-dashboard'] });
    },
    onError: (err: any) => {
      setCreatePlanError(err.response?.data?.message || err.message || 'Gagal membuat paket SaaS.');
    }
  });

  // Mutation: Update SaaS Plan
  const updatePlanMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: typeof editPlanForm }) => {
      const features = data.featuresText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      const isPerSub = data.billingModel === 'PER_SUBSCRIBER';
      const res = await api.put(`/superadmin/plans/${id}`, {
        name: data.name,
        price: isPerSub ? Number(data.pricePerSubscriber) : Number(data.price),
        billingCycle: data.billingCycle,
        billingModel: data.billingModel,
        pricePerSubscriber: isPerSub ? Number(data.pricePerSubscriber) : 0,
        isUnlimitedCustomers: isPerSub || Boolean(data.isUnlimitedCustomers),
        maxCustomers: isPerSub ? 0 : Number(data.maxCustomers),
        maxStaff: Number(data.maxStaff),
        maxRouters: Number(data.maxRouters),
        description: data.description,
        features,
        isPopular: data.isPopular,
        badgeText: data.badgeText || null,
        sortOrder: Number(data.sortOrder),
        qrisImageUrl: data.qrisImageUrl || null
      });
      return res.data;
    },
    onSuccess: () => {
      setEditingPlan(null);
      queryClient.invalidateQueries({ queryKey: ['superadmin-plans'] });
      queryClient.invalidateQueries({ queryKey: ['superadmin-dashboard'] });
    },
    onError: (err: any) => {
      setEditPlanError(err.response?.data?.message || err.message || 'Gagal memperbarui paket SaaS.');
    }
  });

  // Mutation: Delete SaaS Plan
  const deletePlanMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await api.delete(`/superadmin/plans/${id}`);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['superadmin-plans'] });
      queryClient.invalidateQueries({ queryKey: ['superadmin-dashboard'] });
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || err.message || 'Gagal menghapus paket SaaS.');
    }
  });

  // Mutation: Create Tenant
  const createMutation = useMutation({
    mutationFn: async (payload: typeof createForm) => {
      const res = await api.post('/superadmin/tenants', payload);
      return res.data;
    },
    onSuccess: () => {
      setIsCreateModalOpen(false);
      setCreateForm({
        name: '',
        code: '',
        planTier: SaasPlanTier.STARTER,
        billingModel: 'FLAT',
        pricePerSubscriber: 2000,
        partnershipBillingDay: 1,
        maxCustomers: 100,
        maxStaff: 2,
        ownerName: '',
        email: '',
        phone: '',
        password: '',
        address: ''
      });
      setCreateError(null);
      queryClient.invalidateQueries({ queryKey: ['superadmin-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['superadmin-tenants'] });
      queryClient.invalidateQueries({ queryKey: ['superadmin-plans'] });
    },
    onError: (err: any) => {
      setCreateError(err.response?.data?.message || err.message || 'Gagal mendaftarkan tenant.');
    }
  });

  // Mutation: Update Tenant
  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: typeof editForm }) => {
      const res = await api.put(`/superadmin/tenants/${id}`, data);
      return res.data;
    },
    onSuccess: () => {
      setEditingTenant(null);
      setEditError(null);
      queryClient.invalidateQueries({ queryKey: ['superadmin-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['superadmin-tenants'] });
    },
    onError: (err: any) => {
      setEditError(err.response?.data?.message || err.message || 'Gagal memperbarui tenant.');
    }
  });

  // Mutation: Update Status (Active / Trial / Suspend)
  const statusMutation = useMutation({
    mutationFn: async ({ id, status, reason }: { id: string; status: TenantStatus; reason?: string }) => {
      const res = await api.patch(`/superadmin/tenants/${id}/status`, { status, reason });
      return res.data;
    },
    onSuccess: () => {
      setStatusChangeTenant(null);
      setSuspendReason('');
      queryClient.invalidateQueries({ queryKey: ['superadmin-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['superadmin-tenants'] });
    }
  });

  // Mutation: Impersonate
  const impersonateMutation = useMutation({
    mutationFn: async (tenantId: string) => {
      const res = await api.post(`/superadmin/tenants/${tenantId}/impersonate`);
      return res.data.data;
    },
    onSuccess: (data) => {
      impersonateTenant(data);
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || 'Gagal melakukan impersonasi tenant.');
    }
  });

  // Mutation: Delete Tenant
  const deleteTenantMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await api.delete(`/superadmin/tenants/${id}`);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['superadmin-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['superadmin-tenants'] });
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || err.message || 'Gagal menghapus tenant ISP.');
    }
  });

  // Fetch SaaS Invoices
  const {
    data: invoicesData,
    isLoading: isInvoicesLoading,
    refetch: refetchInvoices
  } = useQuery<SaasInvoiceItem[]>({
    queryKey: ['superadmin-invoices', invoiceStatusFilter, invoiceSearchQuery],
    queryFn: async () => {
      const res = await api.get('/superadmin/invoices', {
        params: {
          status: invoiceStatusFilter !== 'ALL' ? invoiceStatusFilter : undefined,
          search: invoiceSearchQuery.trim() || undefined
        }
      });
      return res.data.data;
    },
    enabled: activeTab === 'invoices' || activeTab === 'overview'
  });
  const saasInvoices = invoicesData || [];

  // Fetch SaaS Payment Methods
  const {
    data: paymentMethodsData,
    isLoading: isPaymentMethodsLoading,
    refetch: refetchPaymentMethods
  } = useQuery<SaasPaymentMethodItem[]>({
    queryKey: ['superadmin-payment-methods'],
    queryFn: async () => {
      const res = await api.get('/superadmin/payment-methods');
      return res.data.data;
    },
    enabled: activeTab === 'invoices'
  });
  const saasPaymentMethods = paymentMethodsData || [];

  // Mutation: Create SaaS Invoice
  const createInvoiceMutation = useMutation({
    mutationFn: async (payload: typeof createInvoiceForm) => {
      const res = await api.post('/superadmin/invoices', {
        ...payload,
        amount: Number(payload.amount)
      });
      return res.data;
    },
    onSuccess: () => {
      setIsCreateInvoiceModalOpen(false);
      setCreateInvoiceError(null);
      queryClient.invalidateQueries({ queryKey: ['superadmin-invoices'] });
      setFeedbackAlert({
        type: 'success',
        title: 'Faktur Tagihan Diterbitkan',
        message: 'Faktur tagihan SaaS berhasil diterbitkan untuk mitra ISP terpilih.'
      });
      setTimeout(() => setFeedbackAlert(null), 5000);
    },
    onError: (err: any) => {
      setCreateInvoiceError(err.response?.data?.message || err.message || 'Gagal menerbitkan faktur.');
    }
  });

  // Mutation: Generate Monthly Invoices for all active tenants
  const generateMonthlyInvoicesMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post('/superadmin/invoices/generate-monthly');
      return res.data;
    },
    onSuccess: (res: any) => {
      queryClient.invalidateQueries({ queryKey: ['superadmin-invoices'] });
      setFeedbackAlert({
        type: 'success',
        title: 'Generasi Tagihan Bulanan Selesai',
        message: res.message || 'Tagihan bulan berjalan berhasil digenerate untuk semua mitra ISP aktif.'
      });
      setTimeout(() => setFeedbackAlert(null), 6000);
    },
    onError: (err: any) => {
      setFeedbackAlert({
        type: 'error',
        title: 'Gagal Menghasilkan Tagihan',
        message: err.response?.data?.message || err.message || 'Terjadi kesalahan saat generate tagihan bulanan.'
      });
      setTimeout(() => setFeedbackAlert(null), 6000);
    }
  });

  // Mutation: Run Auto-Suspension & Overdue Check
  const runAutoSuspendMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post('/superadmin/invoices/auto-suspend-check');
      return res.data;
    },
    onSuccess: (res: any) => {
      queryClient.invalidateQueries({ queryKey: ['superadmin-invoices'] });
      queryClient.invalidateQueries({ queryKey: ['superadmin-tenants'] });
      queryClient.invalidateQueries({ queryKey: ['superadmin-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['app-notifications'] });
      setFeedbackAlert({
        type: 'info',
        title: 'Pengecekan Jatuh Tempo & Auto-Suspension Selesai',
        message: res.message || `Selesai mengecek tagihan dan penangguhan mitra yang menunggak melebihi masa toleransi.`
      });
      setTimeout(() => setFeedbackAlert(null), 8000);
    },
    onError: (err: any) => {
      setFeedbackAlert({
        type: 'error',
        title: 'Gagal Eksekusi Auto-Suspension',
        message: err.response?.data?.message || err.message || 'Terjadi kesalahan saat pengecekan jatuh tempo.'
      });
      setTimeout(() => setFeedbackAlert(null), 6000);
    }
  });

  // Mutation: Confirm SaaS Payment (Marks PAID & Reactivates Tenant)
  const confirmPaymentMutation = useMutation({
    mutationFn: async (invoiceId: string) => {
      const res = await api.post(`/superadmin/invoices/${invoiceId}/confirm`);
      return res.data;
    },
    onSuccess: (res: any) => {
      if (viewingProofInvoice) setViewingProofInvoice(null);
      queryClient.invalidateQueries({ queryKey: ['superadmin-invoices'] });
      queryClient.invalidateQueries({ queryKey: ['superadmin-tenants'] });
      queryClient.invalidateQueries({ queryKey: ['superadmin-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['app-notifications'] });
      setFeedbackAlert({
        type: 'success',
        title: 'Pembayaran Terkonfirmasi LUNAS!',
        message: res.message || 'Faktur lunas dan status mitra ISP dipastikan AKTIF kembali.'
      });
      setTimeout(() => setFeedbackAlert(null), 6000);
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || err.message || 'Gagal mengonfirmasi pembayaran.');
    }
  });

  // Mutation: Delete SaaS Invoice
  const deleteInvoiceMutation = useMutation({
    mutationFn: async (invoiceId: string) => {
      const res = await api.delete(`/superadmin/invoices/${invoiceId}`);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['superadmin-invoices'] });
      setFeedbackAlert({
        type: 'info',
        title: 'Faktur Dihapus',
        message: 'Faktur tagihan SaaS berhasil dihapus dari sistem.'
      });
      setTimeout(() => setFeedbackAlert(null), 4000);
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || err.message || 'Gagal menghapus faktur.');
    }
  });

  // Mutation: Create Payment Method
  const createPaymentMethodMutation = useMutation({
    mutationFn: async (payload: typeof paymentMethodForm) => {
      const res = await api.post('/superadmin/payment-methods', payload);
      return res.data;
    },
    onSuccess: () => {
      setIsPaymentMethodModalOpen(false);
      setPaymentMethodError(null);
      queryClient.invalidateQueries({ queryKey: ['superadmin-payment-methods'] });
      setFeedbackAlert({
        type: 'success',
        title: 'Metode Pembayaran Ditambahkan',
        message: 'Rekening/metode pembayaran resmi platform berhasil didaftarkan.'
      });
      setTimeout(() => setFeedbackAlert(null), 5000);
    },
    onError: (err: any) => {
      setPaymentMethodError(err.response?.data?.message || err.message || 'Gagal menambahkan metode pembayaran.');
    }
  });

  // Mutation: Update Payment Method
  const updatePaymentMethodMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      const res = await api.put(`/superadmin/payment-methods/${id}`, data);
      return res.data;
    },
    onSuccess: () => {
      setIsPaymentMethodModalOpen(false);
      setEditingPaymentMethod(null);
      setPaymentMethodError(null);
      queryClient.invalidateQueries({ queryKey: ['superadmin-payment-methods'] });
      setFeedbackAlert({
        type: 'success',
        title: 'Metode Pembayaran Diperbarui',
        message: 'Data rekening resmi platform berhasil diperbarui.'
      });
      setTimeout(() => setFeedbackAlert(null), 5000);
    },
    onError: (err: any) => {
      setPaymentMethodError(err.response?.data?.message || err.message || 'Gagal memperbarui metode pembayaran.');
    }
  });

  // Mutation: Delete Payment Method
  const deletePaymentMethodMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await api.delete(`/superadmin/payment-methods/${id}`);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['superadmin-payment-methods'] });
      setFeedbackAlert({
        type: 'info',
        title: 'Metode Pembayaran Dihapus',
        message: 'Metode pembayaran resmi platform berhasil dihapus.'
      });
      setTimeout(() => setFeedbackAlert(null), 4000);
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || err.message || 'Gagal menghapus metode pembayaran.');
    }
  });

  // Fetch Platform Broadcasts
  const {
    data: broadcastsData,
    isLoading: isBroadcastsLoading,
    refetch: refetchBroadcasts
  } = useQuery<PlatformBroadcastItem[]>({
    queryKey: ['superadmin-broadcasts'],
    queryFn: async () => {
      const res = await api.get('/superadmin/broadcasts');
      return res.data.data;
    },
    enabled: activeTab === 'broadcasts' || activeTab === 'overview'
  });
  const broadcasts = broadcastsData || [];

  // Create Broadcast Mutation
  const createBroadcastMutation = useMutation({
    mutationFn: async (payload: typeof broadcastForm) => {
      const res = await api.post('/superadmin/broadcasts', {
        ...payload,
        expiresAt: payload.expiresAt ? new Date(payload.expiresAt).toISOString() : null,
        targetPlanTier: payload.targetType === 'PLAN_TIER' ? payload.targetPlanTier : null,
        targetTenantId: payload.targetType === 'SPECIFIC_TENANT' ? payload.targetTenantId : null
      });
      return res.data;
    },
    onSuccess: () => {
      setIsBroadcastModalOpen(false);
      setBroadcastError(null);
      queryClient.invalidateQueries({ queryKey: ['superadmin-broadcasts'] });
      setFeedbackAlert({
        type: 'success',
        title: 'Broadcast Berhasil Dipublikasikan!',
        message: 'Pengumuman telah didistribusikan ke tenant ISP yang ditargetkan.'
      });
      setTimeout(() => setFeedbackAlert(null), 5000);
    },
    onError: (err: any) => {
      setBroadcastError(err.response?.data?.message || err.message || 'Gagal menyimpan pengumuman.');
    }
  });

  // Update Broadcast Mutation
  const updateBroadcastMutation = useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: typeof broadcastForm }) => {
      const res = await api.put(`/superadmin/broadcasts/${id}`, {
        ...payload,
        expiresAt: payload.expiresAt ? new Date(payload.expiresAt).toISOString() : null,
        targetPlanTier: payload.targetType === 'PLAN_TIER' ? payload.targetPlanTier : null,
        targetTenantId: payload.targetType === 'SPECIFIC_TENANT' ? payload.targetTenantId : null
      });
      return res.data;
    },
    onSuccess: () => {
      setIsBroadcastModalOpen(false);
      setEditingBroadcast(null);
      setBroadcastError(null);
      queryClient.invalidateQueries({ queryKey: ['superadmin-broadcasts'] });
      setFeedbackAlert({
        type: 'success',
        title: 'Broadcast Diperbarui',
        message: 'Perubahan pengumuman berhasil disimpan.'
      });
      setTimeout(() => setFeedbackAlert(null), 5000);
    },
    onError: (err: any) => {
      setBroadcastError(err.response?.data?.message || err.message || 'Gagal memperbarui pengumuman.');
    }
  });

  // Delete Broadcast Mutation
  const deleteBroadcastMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await api.delete(`/superadmin/broadcasts/${id}`);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['superadmin-broadcasts'] });
      setFeedbackAlert({
        type: 'info',
        title: 'Broadcast Dihapus',
        message: 'Pengumuman platform berhasil dihapus.'
      });
      setTimeout(() => setFeedbackAlert(null), 4000);
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || err.message || 'Gagal menghapus pengumuman.');
    }
  });

  // --- Platform Tickets State & Mutations (Super Admin) ---
  const [ticketSearchQuery, setTicketSearchQuery] = useState('');
  const [ticketStatusFilter, setTicketStatusFilter] = useState<string>('ALL');
  const [ticketPriorityFilter, setTicketPriorityFilter] = useState<string>('ALL');
  const [ticketCategoryFilter, setTicketCategoryFilter] = useState<string>('ALL');
  const [ticketTenantFilter, setTicketTenantFilter] = useState<string>('ALL');
  const [selectedPlatformTicketId, setSelectedPlatformTicketId] = useState<string | null>(null);

  // Status transition form state
  const [targetPlatformStatus, setTargetPlatformStatus] = useState<TicketStatus | ''>('');
  const [platformStatusNotes, setPlatformStatusNotes] = useState('');
  const [platformStatusChangeModal, setPlatformStatusChangeModal] = useState<{
    targetStatus: TicketStatus;
    notes: string;
  } | null>(null);

  // Super Admin reply message state
  const [adminReplyMessage, setAdminReplyMessage] = useState('');
  const [adminReplyAttachment, setAdminReplyAttachment] = useState('');
  const [showAdminAttachmentInput, setShowAdminAttachmentInput] = useState(false);

  // Fetch Platform Tickets for Super Admin
  const {
    data: platformTicketsData,
    isLoading: loadingPlatformTickets,
    refetch: refetchPlatformTickets
  } = useQuery({
    queryKey: [
      'superadmin-platform-tickets',
      ticketStatusFilter,
      ticketPriorityFilter,
      ticketCategoryFilter,
      ticketTenantFilter,
      ticketSearchQuery
    ],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (ticketStatusFilter !== 'ALL') params.set('status', ticketStatusFilter);
      if (ticketPriorityFilter !== 'ALL') params.set('priority', ticketPriorityFilter);
      if (ticketCategoryFilter !== 'ALL') params.set('category', ticketCategoryFilter);
      if (ticketTenantFilter !== 'ALL') params.set('tenantId', ticketTenantFilter);
      if (ticketSearchQuery.trim()) params.set('search', ticketSearchQuery.trim());

      const res = await api.get(`/superadmin/platform-tickets?${params.toString()}`);
      return res.data?.data || { metrics: {}, tickets: [] };
    },
    enabled: activeTab === 'tickets' || activeTab === 'overview'
  });

  const platformTicketsMetrics = platformTicketsData?.metrics || {
    total: 0,
    open: 0,
    inProgress: 0,
    waitingResponse: 0,
    resolved: 0,
    critical: 0
  };
  const platformTicketsList: PlatformTicketItem[] = platformTicketsData?.tickets || [];

  // Fetch Single Platform Ticket Detail
  const {
    data: platformTicketDetail,
    isLoading: loadingPlatformTicketDetail
  } = useQuery({
    queryKey: ['superadmin-platform-ticket-detail', selectedPlatformTicketId],
    queryFn: async () => {
      if (!selectedPlatformTicketId) return null;
      const res = await api.get(`/superadmin/platform-tickets/${selectedPlatformTicketId}`);
      return res.data?.data as PlatformTicketItem;
    },
    enabled: !!selectedPlatformTicketId
  });

  // Mutation: Update Platform Ticket Status (Strict FSM with precise timestamp)
  const updatePlatformTicketStatusMutation = useMutation({
    mutationFn: async ({ id, status, notes }: { id: string; status: TicketStatus; notes?: string }) => {
      return (await api.patch(`/superadmin/platform-tickets/${id}/status`, { status, notes })).data;
    },
    onSuccess: () => {
      setTargetPlatformStatus('');
      setPlatformStatusNotes('');
      queryClient.invalidateQueries({ queryKey: ['superadmin-platform-ticket-detail', selectedPlatformTicketId] });
      queryClient.invalidateQueries({ queryKey: ['superadmin-platform-tickets'] });
      setFeedbackAlert({
        type: 'success',
        title: 'Status Tiket Diperbarui',
        message: 'Perubahan status tiket bantuan platform berhasil dicatat dalam audit trail.'
      });
      setTimeout(() => setFeedbackAlert(null), 4000);
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || err.message || 'Gagal mengubah status tiket');
    }
  });

  // Mutation: Super Admin Reply Message
  const adminReplyMutation = useMutation({
    mutationFn: async ({ id, message, attachmentUrl }: { id: string; message: string; attachmentUrl?: string }) => {
      return (await api.post(`/superadmin/platform-tickets/${id}/messages`, { message, attachmentUrl })).data;
    },
    onSuccess: () => {
      setAdminReplyMessage('');
      setAdminReplyAttachment('');
      queryClient.invalidateQueries({ queryKey: ['superadmin-platform-ticket-detail', selectedPlatformTicketId] });
      queryClient.invalidateQueries({ queryKey: ['superadmin-platform-tickets'] });
      setFeedbackAlert({
        type: 'success',
        title: 'Pesan Terkirim',
        message: 'Balasan resmi Super Admin telah dikirim ke mitra ISP.'
      });
      setTimeout(() => setFeedbackAlert(null), 4000);
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || err.message || 'Gagal mengirim pesan balasan');
    }
  });

  const formatDateTimeFull = (isoString?: string | null) => {
    if (!isoString) return '-';
    try {
      const d = new Date(isoString);
      return (
        d.toLocaleString('id-ID', {
          day: '2-digit',
          month: 'long',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit'
        }) + ' WIB'
      );
    } catch {
      return isoString;
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedText(text);
    setTimeout(() => setCopiedText(null), 2000);
  };

  const getInvoiceStatusBadge = (status: string) => {
    switch (status) {
      case 'PAID':
        return (
          <span className="inline-flex items-center gap-1 bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 text-[11px] font-bold px-2.5 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-500/30">
            <CheckCircle2 className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
            LUNAS
          </span>
        );
      case 'PENDING_CONFIRMATION':
        return (
          <span className="inline-flex items-center gap-1 bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 text-[11px] font-bold px-2.5 py-0.5 rounded-full border border-amber-200 dark:border-amber-500/30 animate-pulse">
            <Clock className="h-3 w-3 text-amber-600 dark:text-amber-400" />
            MENUNGGU KONFIRMASI
          </span>
        );
      case 'OVERDUE':
        return (
          <span className="inline-flex items-center gap-1 bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 text-[11px] font-bold px-2.5 py-0.5 rounded-full border border-rose-200 dark:border-rose-500/30">
            <AlertCircle className="h-3 w-3 text-rose-600 dark:text-rose-400" />
            JATUH TEMPO
          </span>
        );
      case 'CANCELLED':
        return (
          <span className="inline-flex items-center gap-1 bg-neutral-100 dark:bg-[#262626] text-neutral-800 dark:text-neutral-300 text-[11px] font-bold px-2.5 py-0.5 rounded-full border border-neutral-200 dark:border-neutral-700">
            <Ban className="h-3 w-3 text-neutral-600 dark:text-neutral-400" />
            DIBATALKAN
          </span>
        );
      case 'UNPAID':
      default:
        return (
          <span className="inline-flex items-center gap-1 bg-sky-100 dark:bg-sky-500/15 text-sky-800 dark:text-sky-300 text-[11px] font-bold px-2.5 py-0.5 rounded-full border border-sky-200 dark:border-sky-500/30">
            <Clock className="h-3 w-3 text-sky-600 dark:text-sky-400" />
            BELUM DIBAYAR
          </span>
        );
    }
  };

  // Handle plan tier change during creation to set sensible default quotas
  const handleCreatePlanChange = (tier: string) => {
    const matched = plans.find((p) => p.code.toUpperCase() === tier.toUpperCase());
    if (matched) {
      const bm = String(matched.billingModel || (matched.code === 'PER_SUBSCRIBER' ? 'PER_SUBSCRIBER' : 'FLAT')).toUpperCase();
      setCreateForm((prev) => ({
        ...prev,
        planTier: matched.code,
        billingModel: bm,
        pricePerSubscriber: matched.pricePerSubscriber || (bm === 'PER_SUBSCRIBER' ? matched.price || 2000 : 2000),
        maxCustomers: bm === 'PER_SUBSCRIBER' || matched.isUnlimitedCustomers ? 0 : matched.maxCustomers,
        maxStaff: matched.maxStaff || (bm === 'PER_SUBSCRIBER' ? 3 : 2)
      }));
    } else {
      let maxC = 100;
      let maxS = 2;
      let bm = 'FLAT';
      if (tier === SaasPlanTier.BUSINESS) {
        maxC = 500;
        maxS = 10;
      } else if (tier === SaasPlanTier.PRO) {
        maxC = 2000;
        maxS = 30;
      } else if (tier === SaasPlanTier.PER_SUBSCRIBER) {
        maxC = 0;
        maxS = 3;
        bm = 'PER_SUBSCRIBER';
      }
      setCreateForm((prev) => ({
        ...prev,
        planTier: tier,
        billingModel: bm,
        maxCustomers: maxC,
        maxStaff: maxS
      }));
    }
  };

  // Open Edit Modal
  const openEditModal = (t: TenantItem) => {
    const bm = String(t.billingModel || (String(t.planTier) === 'PER_SUBSCRIBER' ? 'PER_SUBSCRIBER' : 'FLAT')).toUpperCase();
    setEditingTenant(t);
    setEditForm({
      name: t.name,
      planTier: t.planTier,
      billingModel: bm,
      pricePerSubscriber: t.pricePerSubscriber || 2000,
      partnershipBillingDay: t.partnershipBillingDay || 1,
      status: t.status,
      maxCustomers: t.maxCustomers,
      maxStaff: t.maxStaff,
      ownerName: t.owner?.name || '',
      ownerPhone: t.owner?.phone || '',
      email: t.email || '',
      phone: t.phone || '',
      address: t.address || '',
      resetPassword: ''
    });
    setEditError(null);
  };

  const formatRupiah = (val: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0
    }).format(val);
  };

  const getPlanBadge = (tier: string) => {
    switch (tier) {
      case 'STARTER':
        return (
          <span className="bg-sky-100 dark:bg-sky-500/15 text-sky-800 dark:text-sky-300 text-xs font-bold px-2.5 py-0.5 rounded-full border border-sky-200 dark:border-sky-500/30">
            STARTER
          </span>
        );
      case 'BUSINESS':
        return (
          <span className="bg-[#FC4C13]/15 text-[#FC4C13] dark:text-[#FF8259] border border-[#FC4C13]/40 text-xs font-bold px-2.5 py-0.5 rounded-full">
            BUSINESS
          </span>
        );
      case 'PRO':
        return (
          <span className="bg-gradient-to-r from-amber-500 to-rose-500 text-white text-xs font-extrabold px-2.5 py-0.5 rounded-full shadow-xs">
            ★ PRO
          </span>
        );
      case 'PER_SUBSCRIBER':
        return (
          <span className="bg-violet-100 dark:bg-violet-500/15 text-violet-800 dark:text-violet-300 border border-violet-200 dark:border-violet-500/30 text-xs font-bold px-2.5 py-0.5 rounded-full">
            KERJA SAMA
          </span>
        );
      default:
        return (
          <span className="bg-neutral-100 dark:bg-[#262626] text-neutral-950 dark:text-neutral-100 text-xs font-bold px-2 py-0.5 rounded border border-neutral-200 dark:border-neutral-700">
            {tier}
          </span>
        );
    }
  };

  const getStatusBadge = (status: TenantStatus) => {
    switch (status) {
      case TenantStatus.ACTIVE:
        return (
          <span className="inline-flex items-center gap-1 bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 text-xs font-semibold px-2.5 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-500/30">
            <CheckCircle2 className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
            AKTIF
          </span>
        );
      case TenantStatus.TRIAL:
        return (
          <span className="inline-flex items-center gap-1 bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 text-xs font-semibold px-2.5 py-0.5 rounded-full border border-amber-200 dark:border-amber-500/30">
            <Clock className="h-3 w-3 text-amber-600 dark:text-amber-400" />
            TRIAL
          </span>
        );
      case TenantStatus.SUSPENDED:
        return (
          <span className="inline-flex items-center gap-1 bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 text-xs font-semibold px-2.5 py-0.5 rounded-full border border-rose-200 dark:border-rose-500/30">
            <XCircle className="h-3 w-3 text-rose-600 dark:text-rose-400" />
            SUSPENDED
          </span>
        );
      default:
        return <span className="text-xs text-neutral-600 dark:text-neutral-400">{status}</span>;
    }
  };

  const summary = dashboardData?.summary;

  return (
    <div className="space-y-6 pb-12">
      {/* Clean Editorial Header & Underline Tabs (Overview) */}
      {activeTab === 'overview' && (
        <div className="space-y-5">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#FC4C13]">
                Platform SaaS Control
              </p>
              <h1 className="text-2xl font-semibold tracking-tight text-neutral-950 dark:text-white mt-0.5">
                Pusat Kontrol Super Admin
              </h1>
              <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1 max-w-2xl">
                Monitoring ekosistem mitra ISP, alokasi kuota pelanggan & staf, provisioning tenant, dan inspeksi teknis.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => {
                  refetchDash();
                  refetchTenants();
                }}
                title="Segarkan Data"
                className="p-2 rounded-lg bg-white hover:bg-neutral-50 dark:hover:bg-neutral-200 text-neutral-950 border border-neutral-200 dark:border-neutral-300 transition-colors flex items-center justify-center cursor-pointer shadow-xs"
              >
                <RefreshCw className="h-4 w-4 text-neutral-950" />
              </button>
              <button
                onClick={openCreateModal}
                className="px-3.5 py-2 rounded-lg bg-[#FC4C13] hover:bg-[#e0400d] text-white font-medium text-xs sm:text-sm flex items-center gap-2 transition-colors cursor-pointer"
              >
                <PlusCircle className="h-4 w-4" />
                <span>Tambah Mitra ISP Baru</span>
              </button>
            </div>
          </div>

          {/* Clean Underline Tab Navigation */}
          <div className="flex items-center gap-6 border-b border-neutral-200 dark:border-neutral-800 overflow-x-auto no-scrollbar text-[13px]">
            <button
              onClick={() => setActiveTab('overview')}
              className="pb-3 border-b-2 border-[#FC4C13] text-neutral-950 dark:text-white font-semibold whitespace-nowrap cursor-pointer"
            >
              Ringkasan Eksekutif
            </button>
            <button
              onClick={() => setActiveTab('tenants')}
              className="pb-3 border-b-2 border-transparent text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white font-medium whitespace-nowrap cursor-pointer transition-colors"
            >
              Mitra ISP ({summary?.totalTenants ?? '...'})
            </button>
            <button
              onClick={() => setActiveTab('recap')}
              className="pb-3 border-b-2 border-transparent text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white font-medium whitespace-nowrap cursor-pointer transition-colors"
            >
              Rekapan Bulanan
            </button>
            <button
              onClick={() => setActiveTab('plans')}
              className="pb-3 border-b-2 border-transparent text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white font-medium whitespace-nowrap cursor-pointer transition-colors"
            >
              Paket Langganan
            </button>
            <button
              onClick={() => setActiveTab('invoices')}
              className="pb-3 border-b-2 border-transparent text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white font-medium whitespace-nowrap cursor-pointer transition-colors"
            >
              Tagihan SaaS
            </button>
            <button
              onClick={() => setActiveTab('broadcasts')}
              className="pb-3 border-b-2 border-transparent text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white font-medium whitespace-nowrap cursor-pointer transition-colors"
            >
              Broadcast
            </button>
            <button
              onClick={() => setActiveTab('tickets')}
              className="pb-3 border-b-2 border-transparent text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white font-medium whitespace-nowrap cursor-pointer transition-colors flex items-center gap-1.5"
            >
              <span>Tiket Platform</span>
              {(platformTicketsMetrics?.open ?? 0) > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-[#FC4C13] text-white text-[10px] font-semibold tabular-nums">
                  {platformTicketsMetrics?.open}
                </span>
              )}
            </button>
            <button
              onClick={() => setActiveTab('audit')}
              className="pb-3 border-b-2 border-transparent text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white font-medium whitespace-nowrap cursor-pointer transition-colors"
            >
              Audit Log
            </button>
            <button
              onClick={() => setActiveTab('system')}
              className="pb-3 border-b-2 border-transparent text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white font-medium whitespace-nowrap cursor-pointer transition-colors"
            >
              Sistem
            </button>
            <button
              onClick={() => setActiveTab('profile')}
              className="pb-3 border-b-2 border-transparent text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white font-medium whitespace-nowrap cursor-pointer transition-colors"
            >
              Profil
            </button>
          </div>
        </div>
      )}

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Asymmetric Executive Hierarchy: Primary MRR (5 cols) + Operational Grid (7 cols) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Primary Financial Focus: Estimasi MRR SaaS */}
            <div className="lg:col-span-5 bg-white dark:bg-[#1D1D1D] p-6 rounded-xl border border-neutral-200 dark:border-neutral-800 border-t-2 border-t-[#FC4C13] flex flex-col justify-between">
              <div>
                <span className="text-xs font-medium text-neutral-600 dark:text-neutral-400">
                  Estimasi MRR Platform SaaS
                </span>
                <div className="text-3xl sm:text-4xl font-semibold tracking-tight text-neutral-950 dark:text-white mt-2 tabular-nums">
                  {formatRupiah(summary?.estimatedMrr ?? 0)}
                </div>
                <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-1">
                  Akumulasi pendapatan langganan bulanan seluruh tenant aktif.
                </p>
              </div>

              <div className="mt-6 pt-4 border-t border-neutral-200 dark:border-neutral-800 flex items-center justify-between text-xs">
                <div className="flex items-center gap-4">
                  <span className="inline-flex items-center gap-1.5 text-neutral-950 dark:text-white font-medium">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500/100" />
                    <span className="tabular-nums">{summary?.activeTenants ?? 0} Aktif</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-neutral-600 dark:text-neutral-400 font-medium">
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-500/100" />
                    <span className="tabular-nums">{summary?.trialTenants ?? 0} Trial</span>
                  </span>
                </div>
                <button
                  onClick={() => setActiveTab('invoices')}
                  className="text-neutral-950 dark:text-white hover:text-[#FC4C13] font-medium cursor-pointer transition-colors"
                >
                  Tagihan SaaS →
                </button>
              </div>
            </div>

            {/* Secondary Operational Counters in Hairline-Divided 2-Column Panel */}
            <div className="lg:col-span-7 bg-white dark:bg-[#1D1D1D] rounded-xl border border-neutral-200 dark:border-neutral-800 grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-neutral-200 dark:divide-neutral-800">
              <div className="p-6 flex flex-col justify-between">
                <span className="text-xs font-medium text-neutral-600 dark:text-neutral-400">Total Mitra ISP</span>
                <div className="mt-3">
                  <span className="text-3xl font-semibold text-neutral-950 dark:text-white tabular-nums">
                    {summary?.totalTenants ?? 0}
                  </span>
                  <span className="text-xs text-neutral-600 dark:text-neutral-400 ml-1.5">tenant</span>
                </div>
                <span className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-2">Mitra ISP terdaftar</span>
              </div>

              <div className="p-6 flex flex-col justify-between">
                <span className="text-xs font-medium text-neutral-600 dark:text-neutral-400">Pelanggan FTTH</span>
                <div className="mt-3 tabular-nums">
                  <span className="text-3xl font-semibold text-neutral-950 dark:text-white">
                    {summary?.activeCustomers ?? 0}
                  </span>
                  <span className="text-xs text-neutral-600 dark:text-neutral-400 ml-1">
                    / {summary?.totalCustomers ?? 0}
                  </span>
                </div>
                <span className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-2">Pelanggan aktif se-platform</span>
              </div>
            </div>
          </div>

          {/* Lower Asymmetric Split: Plan Distribution (4 cols) & Tenants Table/List (8 cols) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {/* Plan Tier Distribution (Synced with Paket & Lisensi SaaS) */}
            <div className="lg:col-span-4 bg-white dark:bg-[#1D1D1D] p-6 rounded-xl border border-neutral-200 dark:border-neutral-800 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between pb-4 border-b border-neutral-200 dark:border-neutral-800">
                  <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
                    Distribusi Paket Langganan
                  </h2>
                  <button
                    onClick={() => setActiveTab('plans')}
                    className="text-xs font-medium text-neutral-600 dark:text-neutral-400 hover:text-[#FC4C13] cursor-pointer transition-colors"
                  >
                    Kelola →
                  </button>
                </div>

                <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
                  {(plans && plans.length > 0 ? plans : summary?.planDistribution || []).length > 0 ? (
                    (plans && plans.length > 0 ? plans : summary?.planDistribution || []).map((p) => {
                      const matchedDist = summary?.planDistribution?.find(
                        (d) => d.code.toUpperCase() === p.code.toUpperCase()
                      );
                      const countVal =
                        matchedDist?.tenantCount ??
                        p.tenantCount ??
                        (p.code.toUpperCase() === 'STARTER'
                          ? summary?.planBreakdown.STARTER
                          : p.code.toUpperCase() === 'BUSINESS'
                          ? summary?.planBreakdown.BUSINESS
                          : p.code.toUpperCase() === 'PRO'
                          ? summary?.planBreakdown.PRO
                          : 0) ??
                        0;
                      const cycleSuffix = p.billingCycle === 'YEARLY' ? '/thn' : '/bln';
                      return (
                        <div key={p.id || p.code} className="py-3.5 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="font-medium text-neutral-950 dark:text-white text-sm truncate">
                              {p.name}
                            </div>
                            <div className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5">
                              {String(p.billingModel || (p.code === 'PER_SUBSCRIBER' ? 'PER_SUBSCRIBER' : 'FLAT')).toUpperCase() ===
                              'PER_SUBSCRIBER'
                                ? `Unlimited User · Maks ${p.maxStaff} Staf · ${formatRupiah(
                                    p.pricePerSubscriber || p.price
                                  )}/plg`
                                : `Maks ${p.maxCustomers.toLocaleString('id-ID')} User · ${formatRupiah(
                                    p.price
                                  )}${cycleSuffix}`}
                            </div>
                          </div>
                          <div className="text-lg font-semibold text-neutral-950 dark:text-white tabular-nums flex-shrink-0">
                            {countVal}
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="py-6 text-center text-xs text-neutral-600 dark:text-neutral-400">
                      Memuat daftar paket SaaS...
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-neutral-200 dark:border-neutral-800 text-[11px] text-neutral-600 dark:text-neutral-400">
                Batas kapasitas pelanggan & akun staf disinkronkan otomatis dari menu Paket & Lisensi SaaS.
              </div>
            </div>

            {/* Tenants Status Overview */}
            <div className="lg:col-span-8 bg-white dark:bg-[#1D1D1D] rounded-xl border border-neutral-200 dark:border-neutral-800 overflow-hidden flex flex-col">
              <div className="px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
                  Mitra ISP Terbaru & Utilisasi Kuota
                </h2>
                <button
                  onClick={() => setActiveTab('tenants')}
                  className="text-xs text-neutral-600 dark:text-neutral-400 hover:text-[#FC4C13] font-medium flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <span>Lihat Semua Mitra</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
                {dashboardData?.tenants && dashboardData.tenants.length > 0 ? (
                  dashboardData.tenants.slice(0, 5).map((t) => (
                    <div
                      key={t.id}
                      onClick={() => setDetailTenantId(t.id)}
                      className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-neutral-50 dark:hover:bg-[#242424] transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-medium text-neutral-950 dark:text-white text-sm truncate">{t.name}</span>
                          <span className="font-mono text-[11px] bg-neutral-100 dark:bg-[#262626] text-neutral-600 dark:text-neutral-400 px-1.5 py-0.5 rounded border border-neutral-200 dark:border-neutral-700">
                            {t.code}
                          </span>
                          <span className="text-[11px] font-medium text-neutral-950 dark:text-white border border-neutral-200 dark:border-neutral-800 px-2 py-0.5 rounded">
                            {t.planTier}
                          </span>
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-neutral-600 dark:text-neutral-400">
                          <span>
                            Owner:{' '}
                            <span className="font-medium text-neutral-950 dark:text-white">
                              {t.owner?.name || '-'}
                            </span>
                          </span>
                          <span>
                            Kontak:{' '}
                            <span className="font-medium text-neutral-900 dark:text-neutral-200">
                              {t.owner?.phone || t.phone || '-'}
                            </span>
                          </span>
                          <span>
                            Email:{' '}
                            <span className="font-medium text-neutral-900 dark:text-neutral-200">
                              {t.owner?.email || t.email || '-'}
                            </span>
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-5 flex-shrink-0">
                        <div className="text-right">
                          {t.isUnlimitedCustomers || t.billingModel === 'PER_SUBSCRIBER' || t.maxCustomers <= 0 ? (
                            <>
                              <div className="text-xs font-medium text-neutral-950 dark:text-white tabular-nums">
                                {t.billableCustomers ?? t.activeCustomers}{' '}
                                <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Unlimited</span>
                              </div>
                              <div className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-0.5 tabular-nums">
                                {formatRupiah(t.pricePerSubscriber || 0)}/plg · Tgl {t.partnershipBillingDay || 1}
                              </div>
                            </>
                          ) : (
                            <>
                              <div className="text-xs font-medium text-neutral-950 dark:text-white tabular-nums">
                                {t.activeCustomers} / {t.maxCustomers}{' '}
                                <span className="text-neutral-600 dark:text-neutral-400">({t.customerUsagePercent}%)</span>
                              </div>
                              <div className="w-28 sm:w-32 bg-neutral-100 dark:bg-[#262626] rounded-full h-1.5 mt-1.5 overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    t.customerUsagePercent > 80 ? 'bg-[#FC4C13]' : 'bg-[#1D1D1D] dark:bg-neutral-500'
                                  }`}
                                  style={{ width: `${Math.min(t.customerUsagePercent, 100)}%` }}
                                />
                              </div>
                            </>
                          )}
                        </div>

                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            impersonateMutation.mutate(t.id);
                          }}
                          disabled={impersonateMutation.isPending}
                          title="Masuk ke Panel ISP Ini (Impersonasi)"
                          className="px-3 py-1.5 bg-white hover:bg-neutral-50 dark:hover:bg-neutral-200 text-neutral-950 border border-neutral-200 dark:border-neutral-300 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>Inspeksi</span>
                        </button>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="py-10 text-center text-xs text-neutral-600 dark:text-neutral-400">
                    Belum ada mitra ISP terdaftar.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: TENANTS MANAGEMENT TABLE */}
      {activeTab === 'tenants' && (
        <div className="space-y-6">
          {/* Dedicated Header for Tenants */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-xl md:text-2xl font-bold text-neutral-950 dark:text-white flex items-center gap-2.5">
                <Building2 className="h-6 w-6 text-[#FC4C13]" />
                <span>Manajemen Mitra ISP & Kuota Lisensi</span>
              </h1>
              <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 mt-1">
                Kelola seluruh tenant ISP, alokasi batas kuota pelanggan & staf, serta kontrol impersonasi dan status lisensi.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => refetchTenants()}
                title="Segarkan Data"
                className="p-2.5 rounded-xl bg-white hover:bg-neutral-50 dark:hover:bg-neutral-200 border border-neutral-200 dark:border-neutral-300 text-neutral-950 transition shadow-xs cursor-pointer"
              >
                <RefreshCw className="h-4 w-4" />
              </button>
              <button
                onClick={openCreateModal}
                className="px-4 py-2.5 rounded-xl bg-[#FC4C13] hover:bg-[#e0400d] active:bg-[#c8360a] text-white font-semibold text-sm shadow-sm flex items-center gap-2 transition cursor-pointer"
              >
                <PlusCircle className="h-4 w-4" />
                <span>Tambah Mitra ISP Baru</span>
              </button>
            </div>
          </div>

          {/* Filters Bar */}
          <div className="bg-white dark:bg-[#1D1D1D] p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-xs flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="relative w-full md:w-80">
              <Search className="h-4 w-4 absolute left-3.5 top-3 text-neutral-600 dark:text-neutral-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama ISP, kode, email, no HP..."
                className="w-full pl-10 pr-4 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-neutral-600 dark:text-neutral-400">Status:</span>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-3 py-1.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs font-medium text-neutral-900 dark:text-neutral-200 focus:outline-none focus:ring-2 focus:ring-[#FC4C13]/30"
                >
                  <option value="ALL">Semua Status</option>
                  <option value="ACTIVE">Aktif (ACTIVE)</option>
                  <option value="PENDING_CONFIRMATION">Menunggu Konfirmasi (PENDING_CONFIRMATION)</option>
                  <option value="SUSPENDED">Ditangguhkan (SUSPENDED)</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-neutral-600 dark:text-neutral-400">Paket:</span>
                <select
                  value={planFilter}
                  onChange={(e) => setPlanFilter(e.target.value)}
                  className="px-3 py-1.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs font-medium text-neutral-900 dark:text-neutral-200 focus:outline-none focus:ring-2 focus:ring-[#FC4C13]/30"
                >
                  <option value="ALL">Semua Paket</option>
                  <option value="STARTER">Starter</option>
                  <option value="BUSINESS">Business</option>
                  <option value="PRO">Pro Enterprise</option>
                  <option value="PER_SUBSCRIBER">Kerja Sama (Per-Subscriber)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Tenants Table */}
          <div className="bg-white dark:bg-[#1D1D1D] rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-neutral-800 dark:text-neutral-300">
                <thead className="bg-neutral-50 dark:bg-[#242424] text-xs uppercase font-bold text-neutral-600 dark:text-neutral-400 border-b border-neutral-200 dark:border-neutral-800">
                  <tr>
                    <th className="py-3.5 px-4">Nama ISP & Kode</th>
                    <th className="py-3.5 px-4">Owner / Kontak</th>
                    <th className="py-3.5 px-4">Paket SaaS</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4">Utilisasi Pelanggan</th>
                    <th className="py-3.5 px-4">Staf / ODP</th>
                    <th className="py-3.5 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
                  {isTenantsLoading ? (
                    <tr>
                      <td colSpan={7} className="text-center py-8 text-neutral-600 dark:text-neutral-400">
                        Memuat data mitra ISP...
                      </td>
                    </tr>
                  ) : tenantsData && tenantsData.length > 0 ? (
                    tenantsData.map((t, rowIdx) => (
                      <tr
                        key={t.id}
                        onClick={() => {
                          setOpenActionMenuId(null);
                          setDetailTenantId(t.id);
                        }}
                        title="Klik baris untuk melihat detail & analisis mitra ISP"
                        className="hover:bg-neutral-50 dark:hover:bg-[#242424] transition-colors cursor-pointer"
                      >
                        {/* Name & Code */}
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3">
                            <div className="h-10 w-10 rounded-xl bg-neutral-100 dark:bg-[#262626] border border-neutral-200 dark:border-neutral-700 flex items-center justify-center font-bold text-neutral-950 dark:text-white text-sm flex-shrink-0">
                              {t.code.slice(0, 2).toUpperCase()}
                            </div>
                            <div>
                              <div className="font-bold text-neutral-950 dark:text-neutral-100">{t.name}</div>
                              <div className="flex items-center gap-1.5 mt-0.5">
                                <span className="font-mono text-xs bg-neutral-100 dark:bg-[#262626] text-neutral-900 dark:text-neutral-200 px-1.5 py-0.5 rounded border border-neutral-200 dark:border-neutral-800">
                                  {t.code}
                                </span>
                                {t.address && (
                                  <span className="text-xs text-neutral-600 dark:text-neutral-400 truncate max-w-[150px]">
                                    • {t.address}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Owner & Contact */}
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-neutral-950 dark:text-neutral-100 text-xs">
                            {t.owner?.name || 'Owner Tidak Ditemukan'}
                          </div>
                          <div className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5 flex flex-col gap-0.5">
                            {t.email && (
                              <span className="flex items-center gap-1">
                                <Mail className="h-3 w-3 text-neutral-600 dark:text-neutral-400" />
                                <span>{t.email}</span>
                              </span>
                            )}
                            {t.phone && (
                              <span className="flex items-center gap-1">
                                <Phone className="h-3 w-3 text-neutral-600 dark:text-neutral-400" />
                                <span>{t.phone}</span>
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Plan Tier */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div>{getPlanBadge(t.planTier)}</div>
                          {(t.billingModel === 'PER_SUBSCRIBER' || String(t.planTier) === 'PER_SUBSCRIBER') && (
                            <div className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-1 tabular-nums">
                              {formatRupiah(t.pricePerSubscriber || 0)}/plg · Tgl {t.partnershipBillingDay || 1}
                            </div>
                          )}
                        </td>

                        {/* Status */}
                        <td className="py-3.5 px-4 whitespace-nowrap">{getStatusBadge(t.status)}</td>

                        {/* Capacity / Utilization */}
                        <td className="py-3.5 px-4">
                          {t.isUnlimitedCustomers || t.billingModel === 'PER_SUBSCRIBER' || t.maxCustomers <= 0 ? (
                            <div className="space-y-0.5">
                              <div className="text-xs font-semibold text-neutral-950 dark:text-neutral-100 tabular-nums">
                                {t.billableCustomers ?? t.activeCustomers}{' '}
                                <span className="text-emerald-600 dark:text-emerald-400 font-bold">/ Unlimited</span>
                              </div>
                              <div className="text-[11px] text-neutral-600 dark:text-neutral-400 tabular-nums">
                                {t.activeCustomers} Aktif + {t.isolatedCustomers ?? 0} Isolir
                              </div>
                              <div className="text-[11px] font-semibold text-[#FC4C13] tabular-nums">
                                Est: {formatRupiah(t.estimatedMonthlyBill || 0)}
                              </div>
                            </div>
                          ) : (
                            <>
                              <div className="flex items-center justify-between text-xs font-semibold mb-1">
                                <span className="text-neutral-950 dark:text-neutral-100">
                                  {t.activeCustomers} <span className="text-neutral-600 dark:text-neutral-400 font-normal">/ {t.maxCustomers}</span>
                                </span>
                                <span
                                  className={`font-bold ${
                                    t.customerUsagePercent >= 90
                                      ? 'text-rose-600 dark:text-rose-400'
                                      : t.customerUsagePercent >= 75
                                      ? 'text-amber-600 dark:text-amber-400'
                                      : 'text-emerald-600 dark:text-emerald-400'
                                  }`}
                                >
                                  {t.customerUsagePercent}%
                                </span>
                              </div>
                              <div className="w-full bg-neutral-100 dark:bg-[#262626] rounded-full h-2 overflow-hidden border border-neutral-200 dark:border-neutral-800">
                                <div
                                  className={`h-full rounded-full transition-all ${
                                    t.customerUsagePercent >= 90
                                      ? 'bg-rose-500/100'
                                      : t.customerUsagePercent >= 75
                                      ? 'bg-amber-500/100'
                                      : 'bg-emerald-500/100'
                                  }`}
                                  style={{ width: `${Math.min(t.customerUsagePercent, 100)}%` }}
                                />
                              </div>
                            </>
                          )}
                        </td>

                        {/* Staff / ODP */}
                        <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                          <div>
                            Staf: <span className="font-semibold text-neutral-950 dark:text-neutral-100">{t.staffCount}</span> /{' '}
                            {t.maxStaff}
                          </div>
                          <div className="text-neutral-600 dark:text-neutral-400 mt-0.5">
                            ODP: <span className="font-semibold text-neutral-950 dark:text-neutral-100">{t.odpCount}</span> Titik
                          </div>
                        </td>

                        {/* Actions */}
                        <td
                          className="py-3.5 px-4 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center justify-end gap-1.5 relative">
                            {/* Impersonate Button */}
                            <button
                              onClick={() => impersonateMutation.mutate(t.id)}
                              disabled={impersonateMutation.isPending}
                              title="Masuk & Kelola Tenant (Impersonasi)"
                              className="px-2.5 py-1.5 bg-white hover:bg-neutral-50 dark:hover:bg-neutral-200 text-neutral-950 border border-neutral-200 dark:border-neutral-300 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              <span>Kelola</span>
                            </button>

                            {/* 3-Dot Action Menu */}
                            <div className="relative">
                              <button
                                type="button"
                                onClick={() =>
                                  setOpenActionMenuId((prev) => (prev === t.id ? null : t.id))
                                }
                                title="Menu Aksi Tenant"
                                className="p-1.5 bg-neutral-100 dark:bg-[#262626] hover:bg-neutral-200 dark:hover:bg-[#333333] text-neutral-900 dark:text-neutral-100 border border-neutral-200 dark:border-neutral-700 rounded-lg transition cursor-pointer"
                              >
                                <MoreVertical className="h-4 w-4" />
                              </button>

                              {openActionMenuId === t.id && (
                                <>
                                  <div
                                    className="fixed inset-0 z-30"
                                    onClick={() => setOpenActionMenuId(null)}
                                  />
                                  <div
                                    className={`absolute right-0 z-40 w-52 bg-white dark:bg-[#222222] rounded-xl shadow-xl border border-neutral-200 dark:border-neutral-700 py-1.5 text-left text-xs ${
                                      tenantsData.length > 2 && rowIdx >= tenantsData.length - 2
                                        ? 'bottom-full mb-1.5'
                                        : 'top-full mt-1.5'
                                    }`}
                                  >
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenActionMenuId(null);
                                        setDetailTenantId(t.id);
                                      }}
                                      className="w-full px-3.5 py-2 flex items-center gap-2.5 text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-[#2E2E2E] font-semibold cursor-pointer"
                                    >
                                      <BarChart3 className="h-3.5 w-3.5 text-[#FC4C13]" />
                                      <span>Lihat Detail & Analisis</span>
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenActionMenuId(null);
                                        openEditModal(t);
                                      }}
                                      className="w-full px-3.5 py-2 flex items-center gap-2.5 text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-[#2E2E2E] font-semibold cursor-pointer"
                                    >
                                      <Edit3 className="h-3.5 w-3.5 text-sky-500" />
                                      <span>Edit Detail & Kuota</span>
                                    </button>

                                    <div className="my-1 border-t border-neutral-200 dark:border-neutral-700" />

                                    {t.status === TenantStatus.ACTIVE ? (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenActionMenuId(null);
                                          setStatusChangeTenant({ tenant: t, newStatus: TenantStatus.SUSPENDED });
                                        }}
                                        className="w-full px-3.5 py-2 flex items-center gap-2.5 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-500/10 font-semibold cursor-pointer"
                                      >
                                        <XCircle className="h-3.5 w-3.5" />
                                        <span>Tangguhkan ISP</span>
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenActionMenuId(null);
                                          setStatusChangeTenant({ tenant: t, newStatus: TenantStatus.ACTIVE });
                                        }}
                                        className="w-full px-3.5 py-2 flex items-center gap-2.5 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 font-semibold cursor-pointer"
                                      >
                                        <CheckCircle2 className="h-3.5 w-3.5" />
                                        <span>Aktifkan Kembali ISP</span>
                                      </button>
                                    )}

                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenActionMenuId(null);
                                        if (
                                          window.confirm(
                                            `PERINGATAN: Apakah Anda yakin ingin MENGHAPUS PERMANEN tenant "${t.name}" (${t.code}) beserta seluruh data pelanggan, tagihan, infrastruktur ODP, dan stafnya? Tindakan ini tidak dapat dibatalkan.`
                                          )
                                        ) {
                                          deleteTenantMutation.mutate(t.id);
                                        }
                                      }}
                                      disabled={deleteTenantMutation.isPending}
                                      className="w-full px-3.5 py-2 flex items-center gap-2.5 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 font-semibold cursor-pointer disabled:opacity-50"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                      <span>Hapus Tenant</span>
                                    </button>
                                  </div>
                                </>
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={7} className="text-center py-8 text-neutral-600 dark:text-neutral-400">
                        Tidak ada mitra ISP yang cocok dengan filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2B: MONTHLY TENANT RECAP (NEW REGISTRATIONS, TERMINATED, BILLABLE) */}
      {activeTab === 'recap' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-xl md:text-2xl font-bold text-neutral-950 dark:text-white flex items-center gap-2.5">
                <Users className="h-6 w-6 text-[#FC4C13]" />
                <span>Rekapan Pelanggan Mitra Bulanan</span>
              </h1>
              <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 mt-1">
                Pantau pendaftar baru, pelanggan nonaktif (terminated), pelanggan aktif + isolir tertagih, dan estimasi tagihan per mitra ISP setiap bulan.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={recapMonth}
                onChange={(e) => setRecapMonth(Number(e.target.value))}
                className="px-3 py-2 bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs font-semibold text-neutral-900 dark:text-neutral-100"
              >
                {[
                  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
                  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
                ].map((label, idx) => (
                  <option key={idx + 1} value={idx + 1}>{label}</option>
                ))}
              </select>
              <select
                value={recapYear}
                onChange={(e) => setRecapYear(Number(e.target.value))}
                className="px-3 py-2 bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs font-semibold text-neutral-900 dark:text-neutral-100"
              >
                {[2025, 2026, 2027, 2028].map((yr) => (
                  <option key={yr} value={yr}>{yr}</option>
                ))}
              </select>
              <select
                value={recapTenantId}
                onChange={(e) => setRecapTenantId(e.target.value)}
                className="px-3 py-2 bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs font-semibold text-neutral-900 dark:text-neutral-100 max-w-[200px]"
              >
                <option value="ALL">Semua Mitra ISP</option>
                {tenantsData?.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
              <button
                onClick={() => refetchRecap()}
                title="Segarkan Rekapan"
                className="p-2.5 rounded-xl bg-white hover:bg-neutral-50 dark:bg-[#1D1D1D] dark:hover:bg-[#262626] border border-neutral-200 dark:border-neutral-800 text-neutral-950 dark:text-neutral-100 transition shadow-xs cursor-pointer"
              >
                <RefreshCw className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Summary KPI Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-[#1D1D1D] p-5 rounded-xl border border-neutral-200 dark:border-neutral-800">
              <span className="text-xs font-medium text-neutral-600 dark:text-neutral-400">Pendaftar Baru ({recapData?.periodLabel || '-'})</span>
              <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1.5 tabular-nums">
                +{recapData?.totals.newRegistrations ?? 0}
              </div>
              <span className="text-[11px] text-neutral-600 dark:text-neutral-400">Pelanggan masuk bulan ini</span>
            </div>
            <div className="bg-white dark:bg-[#1D1D1D] p-5 rounded-xl border border-neutral-200 dark:border-neutral-800">
              <span className="text-xs font-medium text-neutral-600 dark:text-neutral-400">Nonaktif / Terminated</span>
              <div className="text-2xl font-bold text-rose-600 dark:text-rose-400 mt-1.5 tabular-nums">
                -{recapData?.totals.terminatedInMonth ?? 0}
              </div>
              <span className="text-[11px] text-neutral-600 dark:text-neutral-400">Tidak dihitung di tagihan SaaS</span>
            </div>
            <div className="bg-white dark:bg-[#1D1D1D] p-5 rounded-xl border border-neutral-200 dark:border-neutral-800">
              <span className="text-xs font-medium text-neutral-600 dark:text-neutral-400">Pelanggan Tertagih (Aktif + Isolir)</span>
              <div className="text-2xl font-bold text-neutral-950 dark:text-white mt-1.5 tabular-nums">
                {recapData?.totals.billableCount ?? 0}
              </div>
              <span className="text-[11px] text-neutral-600 dark:text-neutral-400">
                {recapData?.totals.activeCount ?? 0} Aktif · {recapData?.totals.isolatedCount ?? 0} Isolir
              </span>
            </div>
            <div className="bg-white dark:bg-[#1D1D1D] p-5 rounded-xl border border-neutral-200 dark:border-neutral-800 border-t-2 border-t-[#FC4C13]">
              <span className="text-xs font-medium text-neutral-600 dark:text-neutral-400">Estimasi Tagihan Platform</span>
              <div className="text-2xl font-bold text-[#FC4C13] mt-1.5 tabular-nums">
                {formatRupiah(recapData?.totals.estimatedTotalBill ?? 0)}
              </div>
              <span className="text-[11px] text-neutral-600 dark:text-neutral-400">Akumulasi seluruh mitra filter</span>
            </div>
          </div>

          {/* Recap Table */}
          <div className="bg-white dark:bg-[#1D1D1D] rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-neutral-800 dark:text-neutral-300">
                <thead className="bg-neutral-50 dark:bg-[#242424] uppercase font-bold text-neutral-600 dark:text-neutral-400 border-b border-neutral-200 dark:border-neutral-800">
                  <tr>
                    <th className="py-3.5 px-4">Mitra ISP</th>
                    <th className="py-3.5 px-4">Skema Lisensi</th>
                    <th className="py-3.5 px-4 text-center">Pendaftar Baru</th>
                    <th className="py-3.5 px-4 text-center">Nonaktif (Bulan Ini)</th>
                    <th className="py-3.5 px-4 text-center">Net Growth</th>
                    <th className="py-3.5 px-4 text-right">Aktif + Isolir (Tertagih)</th>
                    <th className="py-3.5 px-4 text-right">Estimasi Tagihan SaaS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
                  {isRecapLoading ? (
                    <tr>
                      <td colSpan={7} className="text-center py-8 text-neutral-600 dark:text-neutral-400">
                        Memuat rekapan bulanan mitra...
                      </td>
                    </tr>
                  ) : recapData?.rows && recapData.rows.length > 0 ? (
                    recapData.rows.map((r) => (
                      <tr key={r.tenantId} className="hover:bg-neutral-50 dark:hover:bg-[#242424]/70 transition">
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-neutral-950 dark:text-white">{r.tenantName}</div>
                          <div className="font-mono text-[11px] text-neutral-600 dark:text-neutral-400">{r.tenantCode}</div>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {getPlanBadge(r.planCode)}
                          {r.billingModel === 'PER_SUBSCRIBER' && (
                            <div className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-1 tabular-nums">
                              {formatRupiah(r.pricePerSubscriber)}/plg · Tgl {r.partnershipBillingDay}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full font-bold bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 tabular-nums">
                            +{r.newRegistrations}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full font-bold bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 tabular-nums">
                            -{r.terminatedInMonth}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-center font-mono font-bold tabular-nums">
                          <span className={r.netGrowth >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
                            {r.netGrowth >= 0 ? `+${r.netGrowth}` : r.netGrowth}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right tabular-nums">
                          <div className="font-bold text-neutral-950 dark:text-white">{r.billableCount} Pelanggan</div>
                          <div className="text-[11px] text-neutral-600 dark:text-neutral-400">
                            {r.activeCount} Aktif · {r.isolatedCount} Isolir
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-right tabular-nums">
                          <div className="font-extrabold text-neutral-950 dark:text-white text-sm">
                            {formatRupiah(r.estimatedBill)}
                          </div>
                          {r.billingModel === 'PER_SUBSCRIBER' && (
                            <div className="text-[10px] text-neutral-600 dark:text-neutral-400">
                              {r.billableCount} × {formatRupiah(r.pricePerSubscriber)}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={7} className="text-center py-8 text-neutral-600 dark:text-neutral-400">
                        Belum ada data mitra ISP.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: PLANS MATRIX */}
      {activeTab === 'plans' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-xl md:text-2xl font-bold text-neutral-950 dark:text-white flex items-center gap-2.5">
                <Crown className="h-6 w-6 text-amber-500" />
                <span>Skema & Kuota Paket SaaS Platform</span>
              </h1>
              <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 mt-1">
                Batas kapasitas pelanggan aktif dan akun staf dikonfigurasi berdasarkan tingkatan lisensi tenant.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => refetchPlans()}
                title="Segarkan Data"
                className="p-2.5 rounded-xl bg-white hover:bg-neutral-50 dark:hover:bg-neutral-200 border border-neutral-200 dark:border-neutral-300 text-neutral-950 transition shadow-xs cursor-pointer"
              >
                <RefreshCw className="h-4 w-4" />
              </button>
              <button
                onClick={openCreatePlanModal}
                className="px-4 py-2.5 rounded-xl bg-[#FC4C13] hover:bg-[#e0400d] active:bg-[#c8360a] text-white font-semibold text-sm shadow-sm flex items-center gap-2 transition cursor-pointer"
              >
                <PlusCircle className="h-4 w-4" />
                <span>Tambah Skema Paket Baru</span>
              </button>
            </div>
          </div>

          {isPlansLoading ? (
            <div className="p-12 text-center text-neutral-600 dark:text-neutral-400 bg-white dark:bg-[#1D1D1D] rounded-2xl border border-neutral-200 dark:border-neutral-800">
              <RefreshCw className="h-6 w-6 animate-spin mx-auto mb-2 text-[#FC4C13]" />
              <span>Memuat data skema paket SaaS...</span>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {plans.map((p) => {
                const isProDark = p.code.toUpperCase() === 'PRO' || p.code.toUpperCase().includes('ENTERPRISE');
                const isPopular = p.isPopular || p.code.toUpperCase() === 'BUSINESS';

                return (
                  <div
                    key={p.id}
                    className={`rounded-2xl p-6 shadow-sm relative flex flex-col justify-between transition-all ${
                      isProDark
                        ? 'bg-slate-900 dark:bg-[#181818] text-white border-2 border-[#FC4C13]/70 shadow-xl'
                        : isPopular
                        ? 'bg-white dark:bg-[#1D1D1D] border-2 border-neutral-600 shadow-lg'
                        : 'bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-800 hover:border-[#FC4C13]/50'
                    }`}
                  >
                    {/* Top Pill / Badge */}
                    {p.badgeText && (
                      <div
                        className={`absolute -top-3 left-1/2 -translate-x-1/2 text-[10px] font-extrabold uppercase px-3 py-0.5 rounded-full shadow-sm tracking-wider ${
                          isProDark
                            ? 'bg-amber-400 text-slate-950'
                            : isPopular
                            ? 'bg-[#FC4C13] text-white'
                            : 'bg-[#FC4C13] text-white'
                        }`}
                      >
                        {p.badgeText}
                      </div>
                    )}

                    <div>
                      {/* Card Header: Tier Code + Target */}
                      <div className="flex items-center justify-between mb-4">
                        <span
                          className={`font-bold text-xs px-3 py-1 rounded-full border ${
                            isProDark
                              ? 'bg-amber-400/20 text-amber-300 border-amber-400/40'
                              : isPopular
                              ? 'bg-[#FC4C13]/15 text-[#FC4C13] dark:text-[#FF8259] border border-[#FC4C13]/50'
                              : 'bg-sky-100 dark:bg-sky-500/15 text-sky-800 dark:text-sky-300 border-sky-200 dark:border-sky-500/30'
                          }`}
                        >
                          {p.code}
                        </span>
                        <span className={`text-xs ${isProDark ? 'text-slate-300' : 'text-neutral-600 dark:text-neutral-400'}`}>
                          {p.description || p.name}
                        </span>
                      </div>

                      {/* Price */}
                      <div className={`text-2xl font-black mb-1 ${isProDark ? 'text-white' : 'text-neutral-950 dark:text-neutral-100'}`}>
                        {formatRupiah(
                          p.billingModel === 'PER_SUBSCRIBER' ? p.pricePerSubscriber || p.price : p.price
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 mb-6">
                        <span className={`text-xs ${isProDark ? 'text-slate-400' : 'text-neutral-600 dark:text-neutral-400'}`}>
                          {p.billingModel === 'PER_SUBSCRIBER'
                            ? 'per pelanggan aktif/isolir / bulan'
                            : `per tenant / ${p.billingCycle.toLowerCase() === 'monthly' ? 'bulan' : p.billingCycle.toLowerCase()}`}
                        </span>
                        {p.billingModel === 'PER_SUBSCRIBER' && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-violet-500/15 text-violet-700 dark:text-violet-300 border border-violet-500/30">
                            KERJA SAMA
                          </span>
                        )}
                        {p.qrisImageUrl && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/30">
                            <QrCode className="h-3 w-3" />
                            <span>QRIS Dinamis</span>
                          </span>
                        )}
                      </div>

                      {/* Quotas & Features */}
                      <ul className={`space-y-3 text-xs ${isProDark ? 'text-slate-200' : 'text-neutral-800 dark:text-neutral-300'}`}>
                        <li className="flex items-center gap-2">
                          <CheckCircle2
                            className={`h-4 w-4 flex-shrink-0 ${isProDark ? 'text-amber-400' : 'text-emerald-500'}`}
                          />
                          <span>
                            {p.billingModel === 'PER_SUBSCRIBER' || p.isUnlimitedCustomers || p.maxCustomers <= 0 ? (
                              <>
                                <strong>Unlimited Pelanggan</strong> (Aktif & Isolir ditagih)
                              </>
                            ) : (
                              <>
                                Maksimal <strong>{p.maxCustomers.toLocaleString('id-ID')} Pelanggan Aktif</strong>
                              </>
                            )}
                          </span>
                        </li>
                        <li className="flex items-center gap-2">
                          <CheckCircle2
                            className={`h-4 w-4 flex-shrink-0 ${isProDark ? 'text-amber-400' : 'text-emerald-500'}`}
                          />
                          <span>
                            Maksimal <strong>{p.maxStaff.toLocaleString('id-ID')} Akun Staf & Teknisi</strong>
                          </span>
                        </li>
                        {p.features && p.features.length > 0
                          ? p.features.map((f, idx) => (
                              <li key={idx} className="flex items-center gap-2">
                                <CheckCircle2
                                  className={`h-4 w-4 flex-shrink-0 ${isProDark ? 'text-amber-400' : 'text-emerald-500'}`}
                                />
                                <span>{f}</span>
                              </li>
                            ))
                          : null}
                      </ul>
                    </div>

                    {/* Card Footer: Usage Count & Action Buttons */}
                    <div
                      className={`mt-8 pt-4 border-t flex flex-col gap-3 ${
                        isProDark ? 'border-slate-700/80 dark:border-neutral-700' : 'border-neutral-200 dark:border-neutral-800'
                      }`}
                    >
                      <div
                        className={`text-xs text-center font-medium ${
                          isProDark
                            ? 'text-amber-300'
                            : isPopular
                            ? 'text-[#FC4C13] dark:text-[#FF8259] font-semibold'
                            : 'text-neutral-600 dark:text-neutral-400'
                        }`}
                      >
                        Saat ini digunakan oleh <strong>{p.tenantCount}</strong> ISP
                      </div>

                      {/* Action Buttons: Edit & Delete */}
                      <div
                        className={`flex items-center justify-center gap-2 pt-2 border-t ${
                          isProDark ? 'border-slate-800 dark:border-neutral-800' : 'border-neutral-200 dark:border-neutral-800'
                        }`}
                      >
                        <button
                          onClick={() => openEditPlanModal(p)}
                          title="Edit Skema & Kuota Paket"
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                            isProDark
                              ? 'bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 dark:bg-[#2A2A2A] dark:hover:bg-[#333333]'
                              : 'bg-neutral-100 dark:bg-[#262626] hover:bg-neutral-200 dark:hover:bg-[#303030] text-neutral-900 dark:text-neutral-200 border border-neutral-200 dark:border-neutral-800'
                          }`}
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          onClick={() => {
                            if (p.tenantCount > 0) {
                              alert(
                                `Paket "${p.name}" (${p.code}) tidak dapat dihapus karena masih digunakan oleh ${p.tenantCount} mitra ISP aktif!`
                              );
                              return;
                            }
                            if (
                              window.confirm(
                                `Apakah Anda yakin ingin MENGHAPUS skema paket SaaS "${p.name}" (${p.code})? Tindakan ini tidak dapat dibatalkan.`
                              )
                            ) {
                              deletePlanMutation.mutate(p.id);
                            }
                          }}
                          disabled={p.tenantCount > 0 || deletePlanMutation.isPending}
                          title={
                            p.tenantCount > 0
                              ? `Masih digunakan oleh ${p.tenantCount} ISP (Tidak dapat dihapus)`
                              : 'Hapus Paket SaaS'
                          }
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
                            p.tenantCount > 0
                              ? isProDark
                                ? 'opacity-50 cursor-not-allowed bg-slate-800 text-slate-400 border border-slate-700'
                                : 'opacity-40 cursor-not-allowed bg-neutral-100 dark:bg-[#262626] text-neutral-600 dark:text-neutral-400'
                              : isProDark
                              ? 'bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border border-rose-400/30 cursor-pointer'
                              : 'bg-rose-50 dark:bg-rose-500/10 hover:bg-rose-100 dark:hover:bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-500/30 cursor-pointer'
                          }`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Hapus</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: SAAS INVOICES & PLATFORM PAYMENT METHODS */}
      {activeTab === 'invoices' && (
        <div className="space-y-6">
          {/* Header Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-xl md:text-2xl font-bold text-neutral-950 dark:text-white flex items-center gap-2.5">
                <Receipt className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
                <span>Tagihan Lisensi & Keuangan SaaS Platform</span>
              </h1>
              <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 mt-1">
                Kelola faktur langganan mitra ISP, verifikasi pembayaran lunas, eksekusi aturan penangguhan (Auto-Suspension), dan rekening bank resmi platform.
              </p>
            </div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <button
                onClick={() => runAutoSuspendMutation.mutate()}
                disabled={runAutoSuspendMutation.isPending}
                title="Pengecekan tagihan menunggak & auto-suspend tenant yang melewati toleransi 3 hari"
                className="px-3.5 py-2 rounded-xl bg-rose-50 dark:bg-rose-500/10 hover:bg-rose-50 dark:hover:bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30 text-xs font-bold transition flex items-center gap-2 cursor-pointer disabled:opacity-50 shadow-xs"
              >
                <Zap className={`h-4 w-4 ${runAutoSuspendMutation.isPending ? 'animate-spin' : ''}`} />
                <span>{runAutoSuspendMutation.isPending ? 'Mengecek...' : 'Auto-Suspension Check'}</span>
              </button>
              <button
                onClick={() => generateMonthlyInvoicesMutation.mutate()}
                disabled={generateMonthlyInvoicesMutation.isPending}
                title="Terbitkan faktur tagihan bulan berjalan untuk semua mitra ISP aktif"
                className="px-3.5 py-2 rounded-xl bg-white hover:bg-neutral-50 dark:hover:bg-neutral-200 text-neutral-950 text-xs font-bold transition flex items-center gap-2 cursor-pointer disabled:opacity-50 shadow-xs"
              >
                <Calendar className={`h-4 w-4 ${generateMonthlyInvoicesMutation.isPending ? 'animate-spin' : ''}`} />
                <span>{generateMonthlyInvoicesMutation.isPending ? 'Menerbitkan...' : 'Generate Tagihan Bulanan'}</span>
              </button>
              <button
                onClick={() => {
                  const defaultTenant = tenantsData?.[0];
                  setCreateInvoiceForm({
                    tenantId: defaultTenant?.id || '',
                    planCode: defaultTenant?.planTier || 'STARTER',
                    amount: defaultTenant?.planTier === 'PRO' ? 1200000 : defaultTenant?.planTier === 'BUSINESS' ? 450000 : 150000,
                    period: new Date().toISOString().slice(0, 7),
                    dueDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)
                  });
                  setCreateInvoiceError(null);
                  setIsCreateInvoiceModalOpen(true);
                }}
                className="px-4 py-2 rounded-xl bg-[#FC4C13] hover:bg-[#e0400d] text-white text-xs font-bold transition flex items-center gap-2 cursor-pointer shadow-sm"
              >
                <PlusCircle className="h-4 w-4" />
                <span>Terbitkan Tagihan Baru</span>
              </button>
            </div>
          </div>

          {/* Feedback Alert Banner */}
          {feedbackAlert && (
            <div
              className={`p-4 rounded-2xl text-xs flex items-center justify-between border shadow-sm transition-all ${
                feedbackAlert.type === 'success'
                  ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30 text-emerald-900 dark:text-emerald-200'
                  : feedbackAlert.type === 'info'
                  ? 'bg-sky-50 dark:bg-sky-500/10 border-sky-200 dark:border-sky-500/30 text-sky-900 dark:text-sky-200'
                  : 'bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/30 text-rose-900 dark:text-rose-200'
              }`}
            >
              <div className="flex items-center gap-3">
                {feedbackAlert.type === 'success' ? (
                  <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
                ) : feedbackAlert.type === 'info' ? (
                  <Sparkles className="h-5 w-5 text-sky-600 dark:text-sky-400 flex-shrink-0" />
                ) : (
                  <AlertTriangle className="h-5 w-5 text-rose-600 dark:text-rose-400 flex-shrink-0" />
                )}
                <div>
                  <div className="font-bold text-sm">{feedbackAlert.title}</div>
                  <div className="mt-0.5 opacity-90">{feedbackAlert.message}</div>
                </div>
              </div>
              <button
                onClick={() => setFeedbackAlert(null)}
                className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-neutral-600 dark:text-neutral-400 cursor-pointer"
              >
                ✕
              </button>
            </div>
          )}

          {/* Sub-tab Switcher: Faktur SaaS vs Rekening Platform */}
          <div className="flex items-center gap-3 border-b border-neutral-200 dark:border-neutral-800 pb-3">
            <button
              onClick={() => setInvoiceSubTab('invoices')}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all cursor-pointer ${
                invoiceSubTab === 'invoices'
                  ? 'bg-[#FC4C13] text-white shadow-sm'
                  : 'bg-neutral-100 dark:bg-[#262626] text-neutral-800 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-[#303030]'
              }`}
            >
              <Receipt className="h-4 w-4" />
              <span>Daftar Faktur Tagihan SaaS</span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono ${
                invoiceSubTab === 'invoices' ? 'bg-white/25 text-white' : 'bg-neutral-200 dark:bg-[#303030] text-neutral-900 dark:text-neutral-200'
              }`}>
                {saasInvoices.length}
              </span>
            </button>
            <button
              onClick={() => setInvoiceSubTab('payment_methods')}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all cursor-pointer ${
                invoiceSubTab === 'payment_methods'
                  ? 'bg-[#FC4C13] text-white shadow-sm'
                  : 'bg-neutral-100 dark:bg-[#262626] text-neutral-800 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-[#303030]'
              }`}
            >
              <CreditCard className="h-4 w-4" />
              <span>Rekening & Saluran Pembayaran Platform</span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono ${
                invoiceSubTab === 'payment_methods' ? 'bg-white/25 text-white' : 'bg-neutral-200 dark:bg-[#303030] text-neutral-900 dark:text-neutral-200'
              }`}>
                {saasPaymentMethods.length}
              </span>
            </button>
          </div>

          {/* SUBTAB 1: INVOICES LIST */}
          {invoiceSubTab === 'invoices' && (
            <div className="space-y-6">
              {/* Stat Summary Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white dark:bg-[#1D1D1D] p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-xs">
                  <div className="flex items-center justify-between text-neutral-600 dark:text-neutral-400 mb-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider">Total Tagihan</span>
                    <Receipt className="h-4 w-4 text-[#FC4C13]" />
                  </div>
                  <div className="text-xl font-black text-neutral-950 dark:text-white">
                    {saasInvoices.length} <span className="text-xs font-normal text-neutral-600 dark:text-neutral-400">Faktur</span>
                  </div>
                  <div className="text-xs text-neutral-600 dark:text-neutral-400 mt-1">
                    {formatRupiah(saasInvoices.reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0))}
                  </div>
                </div>

                <div className="p-4 rounded-2xl border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 shadow-xs">
                  <div className="flex items-center justify-between text-amber-800 dark:text-amber-300 mb-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider">Menunggu Konfirmasi</span>
                    <Clock className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                  </div>
                  <div className="text-xl font-black text-amber-800 dark:text-amber-300">
                    {saasInvoices.filter((i) => i.status === 'PENDING_CONFIRMATION').length}{' '}
                    <span className="text-xs font-normal text-amber-800 dark:text-amber-300">Faktur</span>
                  </div>
                  <div className="text-xs text-amber-600 dark:text-amber-400 mt-1">Bukti transfer sudah diunggah mitra</div>
                </div>

                <div className="p-4 rounded-2xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 shadow-xs">
                  <div className="flex items-center justify-between text-emerald-800 dark:text-emerald-300 mb-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider">Tagihan Lunas</span>
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  </div>
                  <div className="text-xl font-black text-emerald-800 dark:text-emerald-300">
                    {saasInvoices.filter((i) => i.status === 'PAID').length}{' '}
                    <span className="text-xs font-normal text-emerald-800 dark:text-emerald-300">Faktur</span>
                  </div>
                  <div className="text-xs text-emerald-600 dark:text-emerald-400 mt-1">
                    {formatRupiah(
                      saasInvoices
                        .filter((i) => i.status === 'PAID')
                        .reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0)
                    )}
                  </div>
                </div>

                <div className="p-4 rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 shadow-xs">
                  <div className="flex items-center justify-between text-rose-700 dark:text-rose-300 mb-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider">Jatuh Tempo (Overdue)</span>
                    <AlertTriangle className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                  </div>
                  <div className="text-xl font-black text-rose-700 dark:text-rose-300">
                    {saasInvoices.filter((i) => i.status === 'OVERDUE').length}{' '}
                    <span className="text-xs font-normal text-rose-700 dark:text-rose-300">Faktur</span>
                  </div>
                  <div className="text-xs text-rose-600 dark:text-rose-400 mt-1">Toleransi 3 hari sebelum auto-suspend</div>
                </div>
              </div>

              {/* Filters & Search Toolbar */}
              <div className="bg-white dark:bg-[#1D1D1D] p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
                  <div className="relative flex-1 max-w-md">
                    <Search className="h-4 w-4 text-neutral-600 dark:text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={invoiceSearchQuery}
                      onChange={(e) => setInvoiceSearchQuery(e.target.value)}
                      placeholder="Cari no. faktur, nama mitra ISP, atau kode..."
                      className="w-full pl-9 pr-4 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13]"
                    />
                  </div>
                  <select
                    value={invoiceStatusFilter}
                    onChange={(e) => setInvoiceStatusFilter(e.target.value)}
                    className="px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs font-semibold text-neutral-900 dark:text-neutral-200 focus:ring-2 focus:ring-[#FC4C13]/30 cursor-pointer"
                  >
                    <option value="ALL">Semua Status Tagihan</option>
                    <option value="PENDING_CONFIRMATION">Menunggu Konfirmasi Bukti</option>
                    <option value="UNPAID">Belum Dibayar</option>
                    <option value="OVERDUE">Jatuh Tempo (Overdue)</option>
                    <option value="PAID">Lunas</option>
                  </select>
                </div>
                <button
                  onClick={() => refetchInvoices()}
                  className="px-3.5 py-2 bg-white hover:bg-neutral-50 dark:hover:bg-neutral-200 border border-neutral-200 dark:border-neutral-300 rounded-xl text-neutral-950 text-xs font-semibold flex items-center gap-1.5 cursor-pointer justify-center shadow-xs transition-colors"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Segarkan</span>
                </button>
              </div>

              {/* Invoices Table */}
              <div className="bg-white dark:bg-[#1D1D1D] rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-xs overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm text-neutral-800 dark:text-neutral-300">
                    <thead className="bg-neutral-50 dark:bg-[#242424] text-xs uppercase font-bold text-neutral-600 dark:text-neutral-400 border-b border-neutral-200 dark:border-neutral-800">
                      <tr>
                        <th className="py-3 px-4">No. Faktur</th>
                        <th className="py-3 px-4">Mitra ISP</th>
                        <th className="py-3 px-4">Paket & Nominal</th>
                        <th className="py-3 px-4">Jatuh Tempo</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4">Bukti Pembayaran</th>
                        <th className="py-3 px-4 text-right">Aksi Operasional</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800 text-xs">
                      {isInvoicesLoading ? (
                        <tr>
                          <td colSpan={7} className="text-center py-8 text-neutral-600 dark:text-neutral-400">
                            Memuat daftar faktur SaaS...
                          </td>
                        </tr>
                      ) : saasInvoices.length > 0 ? (
                        saasInvoices.map((inv) => {
                          const isOverdue = inv.status === 'OVERDUE' || (inv.status === 'UNPAID' && new Date(inv.dueDate) < new Date());
                          return (
                            <tr key={inv.id} className="hover:bg-neutral-50 dark:hover:bg-[#242424]/70 transition">
                              {/* Invoice Number & Period */}
                              <td className="py-3 px-4">
                                <div className="font-mono font-bold text-neutral-950 dark:text-white text-xs">{inv.invoiceNumber}</div>
                                <div className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-0.5">Periode: {inv.period}</div>
                              </td>

                              {/* Tenant Name & Code */}
                              <td className="py-3 px-4">
                                <div className="font-bold text-neutral-950 dark:text-white">{inv.tenantName || 'Tenant'}</div>
                                <div className="flex items-center gap-1.5 mt-0.5">
                                  <span className="font-mono text-[10px] text-[#FC4C13] dark:text-[#FF8259] bg-[#FC4C13]/10 px-1.5 py-0.5 rounded border border-[#FC4C13]/30">
                                    {inv.tenantCode || '-'}
                                  </span>
                                  {inv.tenantStatus === 'SUSPENDED' && (
                                    <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/10 px-1.5 py-0.5 rounded">
                                      SUSPENDED
                                    </span>
                                  )}
                                </div>
                              </td>

                              {/* Plan & Amount */}
                              <td className="py-3 px-4">
                                <div className="font-extrabold text-neutral-950 dark:text-white text-sm">{formatRupiah(inv.amount)}</div>
                                <div className="text-[11px] text-neutral-600 dark:text-neutral-400 uppercase font-semibold mt-0.5">{inv.planName || inv.planCode}</div>
                                {inv.billingBreakdown && (
                                  <div className="text-[11px] text-violet-700 dark:text-violet-300 bg-violet-50 dark:bg-violet-500/10 border border-violet-200 dark:border-violet-500/30 px-2 py-0.5 rounded mt-1 inline-block">
                                    {inv.billingBreakdown}
                                  </div>
                                )}
                              </td>

                              {/* Due Date */}
                              <td className="py-3 px-4 whitespace-nowrap">
                                <div className={`font-mono text-xs font-semibold ${isOverdue ? 'text-rose-600 dark:text-rose-400' : 'text-neutral-900 dark:text-neutral-200'}`}>
                                  {new Date(inv.dueDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
                                </div>
                                <div className="text-[10px] text-neutral-600 dark:text-neutral-400 mt-0.5">
                                  Terbit: {new Date(inv.issueDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}
                                </div>
                              </td>

                              {/* Status */}
                              <td className="py-3 px-4 whitespace-nowrap">
                                {getInvoiceStatusBadge(inv.status)}
                              </td>

                              {/* Payment Proof */}
                              <td className="py-3 px-4">
                                {inv.paymentProofUrl ? (
                                  <div className="space-y-1">
                                    <button
                                      onClick={() => setViewingProofInvoice(inv)}
                                      className="px-2.5 py-1 rounded-lg bg-sky-50 dark:bg-sky-500/10 text-sky-800 dark:text-sky-300 hover:bg-sky-500/15 border border-sky-200 dark:border-sky-500/30 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition"
                                    >
                                      <Eye className="h-3.5 w-3.5" />
                                      <span>Lihat Bukti Transfer</span>
                                    </button>
                                    {inv.paymentMethodName && (
                                      <div className="text-[10px] text-neutral-600 dark:text-neutral-400 font-medium">via {inv.paymentMethodName}</div>
                                    )}
                                  </div>
                                ) : (
                                  <span className="text-neutral-600 dark:text-neutral-400 italic text-[11px]">Belum ada bukti</span>
                                )}
                              </td>

                              {/* Actions */}
                              <td className="py-3 px-4 text-right whitespace-nowrap">
                                <div className="flex items-center justify-end gap-2">
                                  {inv.status !== 'PAID' && (
                                    <button
                                      onClick={() => {
                                        if (confirm(`Konfirmasi pembayaran faktur ${inv.invoiceNumber} (${formatRupiah(inv.amount)}) lunas? Status mitra ISP otomatis dipastikan AKTIF.`)) {
                                          confirmPaymentMutation.mutate(inv.id);
                                        }
                                      }}
                                      disabled={confirmPaymentMutation.isPending}
                                      title="Konfirmasi Lunas & Aktifkan Mitra ISP"
                                      className="px-3 py-1.5 bg-[#FC4C13] hover:bg-[#e0400d] text-white rounded-xl text-xs font-bold transition flex items-center gap-1 shadow-sm cursor-pointer disabled:opacity-50"
                                    >
                                      <Check className="h-3.5 w-3.5" />
                                      <span>Konfirmasi Lunas</span>
                                    </button>
                                  )}
                                  <button
                                    onClick={() => {
                                      if (confirm(`Hapus faktur ${inv.invoiceNumber}? Tindakan ini tidak dapat dibatalkan.`)) {
                                        deleteInvoiceMutation.mutate(inv.id);
                                      }
                                    }}
                                    disabled={deleteInvoiceMutation.isPending}
                                    title="Hapus Faktur"
                                    className="p-1.5 text-rose-500 hover:bg-rose-500/10 rounded-lg transition cursor-pointer"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td colSpan={7} className="text-center py-10 text-neutral-600 dark:text-neutral-400">
                            Tidak ada faktur tagihan SaaS yang cocok dengan filter pencarian.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* SUBTAB 2: PLATFORM PAYMENT METHODS */}
          {invoiceSubTab === 'payment_methods' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-base font-bold text-neutral-950 dark:text-white">
                    Rekening Resmi & Saluran Pembayaran Platform
                  </h3>
                  <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5">
                    Metode pembayaran yang aktif akan otomatis muncul pada portal mitra ISP saat membayar iuran langganan bulanan SaaS.
                  </p>
                </div>
                <button
                  onClick={() => {
                    setEditingPaymentMethod(null);
                    setPaymentMethodForm({
                      code: '',
                      name: '',
                      type: 'BANK_TRANSFER',
                      accountNumber: '',
                      accountName: 'PT Neko Solusi Teknologi',
                      qrImageUrl: '',
                      instructions: 'Transfer tepat sesuai nominal dan unggah bukti transfer ke portal ini.',
                      isActive: true,
                      sortOrder: saasPaymentMethods.length + 1
                    });
                    setPaymentMethodError(null);
                    setIsPaymentMethodModalOpen(true);
                  }}
                  className="px-4 py-2 rounded-xl bg-[#FC4C13] hover:bg-[#e0400d] text-white text-xs font-bold transition flex items-center gap-2 cursor-pointer shadow-sm"
                >
                  <PlusCircle className="h-4 w-4" />
                  <span>Tambah Rekening Platform</span>
                </button>
              </div>

              {/* Payment Methods Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {saasPaymentMethods.map((pm) => {
                  return (
                    <div
                      key={pm.id}
                      className={`bg-white dark:bg-[#1D1D1D] rounded-2xl border p-5 shadow-xs flex flex-col justify-between transition relative overflow-hidden ${
                        pm.isActive ? 'border-neutral-200 dark:border-neutral-800' : 'border-neutral-200 dark:border-neutral-800 bg-neutral-100 dark:bg-[#191919] opacity-70'
                      }`}
                    >
                      {/* Top Bar: Bank Name & Type Badge */}
                      <div>
                        <div className="flex items-center justify-between gap-2 pb-3 border-b border-neutral-200 dark:border-neutral-800">
                          <div className="flex items-center gap-2.5">
                            <div className="h-10 w-10 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 flex items-center justify-center font-bold text-sm border border-emerald-200 dark:border-emerald-500/30 font-mono">
                              {pm.code.slice(0, 4)}
                            </div>
                            <div>
                              <div className="font-extrabold text-neutral-950 dark:text-white text-sm leading-tight">{pm.name}</div>
                              <div className="text-[11px] text-neutral-600 dark:text-neutral-400 font-mono mt-0.5 uppercase tracking-wider">{pm.type.replace('_', ' ')}</div>
                            </div>
                          </div>
                          <div>
                            {pm.isActive ? (
                              <span className="bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 text-[10px] font-bold px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-500/30">
                                AKTIF
                              </span>
                            ) : (
                              <span className="bg-neutral-100 dark:bg-[#262626] text-neutral-600 dark:text-neutral-400 text-[10px] font-bold px-2 py-0.5 rounded-full border border-neutral-200 dark:border-neutral-800">
                                NON-AKTIF
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Account Number & Copy */}
                        <div className="mt-4 p-3.5 bg-neutral-50 dark:bg-[#141414] rounded-xl border border-neutral-200 dark:border-neutral-800 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] text-neutral-600 dark:text-neutral-400 uppercase font-semibold">Nomor Rekening / ID</span>
                            <button
                              onClick={() => copyToClipboard(pm.accountNumber)}
                              className="text-[11px] text-[#FC4C13] hover:text-[#FF8259] font-bold flex items-center gap-1 cursor-pointer"
                            >
                              {copiedText === pm.accountNumber ? (
                                <>
                                  <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                                  <span className="text-emerald-600 dark:text-emerald-400">Disalin!</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3 w-3" />
                                  <span>Salin</span>
                                </>
                              )}
                            </button>
                          </div>
                          <div className="font-mono text-base font-extrabold text-neutral-950 dark:text-white tracking-wider">
                            {pm.accountNumber}
                          </div>
                          <div className="text-xs text-neutral-800 dark:text-neutral-300 font-medium pt-1 border-t border-neutral-200 dark:border-neutral-800">
                            a.n. <span className="font-bold text-neutral-950 dark:text-neutral-100">{pm.accountName}</span>
                          </div>
                        </div>

                        {/* QR Code preview if present */}
                        {pm.qrImageUrl && (
                          <div className="mt-3 p-3 bg-neutral-50 dark:bg-[#222222] rounded-xl border border-neutral-200 dark:border-neutral-800 flex items-center gap-3">
                            <a
                              href={pm.qrImageUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="h-14 w-14 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white overflow-hidden flex-shrink-0"
                            >
                              <img src={pm.qrImageUrl} alt="QRIS Statis" className="h-full w-full object-contain" />
                            </a>
                            <div className="truncate text-xs">
                              <span className="font-bold text-neutral-950 dark:text-neutral-100 block">QRIS Statis Aktif</span>
                              <a
                                href={pm.qrImageUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="text-[11px] text-[#FC4C13] underline truncate block"
                              >
                                Buka Gambar QRIS
                              </a>
                            </div>
                          </div>
                        )}

                        {/* Instructions */}
                        {pm.instructions && (
                          <p className="mt-3 text-[11px] text-neutral-600 dark:text-neutral-400 leading-relaxed italic">
                            &ldquo;{pm.instructions}&rdquo;
                          </p>
                        )}
                      </div>

                      {/* Bottom Actions */}
                      <div className="flex items-center justify-end gap-2 pt-4 mt-4 border-t border-neutral-200 dark:border-neutral-800 text-xs">
                        <button
                          onClick={() => {
                            setEditingPaymentMethod(pm);
                            setPaymentMethodForm({
                              code: pm.code,
                              name: pm.name,
                              type: pm.type,
                              accountNumber: pm.accountNumber,
                              accountName: pm.accountName,
                              qrImageUrl: pm.qrImageUrl || '',
                              instructions: pm.instructions || '',
                              isActive: pm.isActive,
                              sortOrder: pm.sortOrder || 1
                            });
                            setPaymentMethodError(null);
                            setIsPaymentMethodModalOpen(true);
                          }}
                          className="px-3 py-1.5 bg-neutral-100 dark:bg-[#262626] hover:bg-neutral-200 dark:hover:bg-[#303030] text-neutral-900 dark:text-neutral-200 rounded-lg font-semibold flex items-center gap-1.5 transition cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          onClick={() => {
                            if (confirm(`Hapus rekening ${pm.name} (${pm.accountNumber})?`)) {
                              deletePaymentMethodMutation.mutate(pm.id);
                            }
                          }}
                          disabled={deletePaymentMethodMutation.isPending}
                          className="px-3 py-1.5 bg-rose-50 dark:bg-rose-500/10 hover:bg-rose-50 dark:hover:bg-rose-500/15 text-rose-600 dark:text-rose-400 rounded-lg font-semibold flex items-center gap-1.5 transition cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Hapus</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: AUDIT LOGS */}
      {activeTab === 'audit' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-xl md:text-2xl font-bold text-neutral-950 dark:text-white flex items-center gap-2.5">
                <FileText className="h-6 w-6 text-[#FC4C13]" />
                <span>Log Aktivitas, Login &amp; Audit Trail Platform</span>
              </h1>
              <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 mt-1">
                Pantau riwayat login seluruh role, aktivitas CRUD, perubahan status ISP, serta sesi impersonasi teknis.
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setAuditActionFilter(auditActionFilter === 'LOGIN' ? 'ALL' : 'LOGIN')}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition cursor-pointer ${
                  auditActionFilter === 'LOGIN'
                    ? 'bg-[#FC4C13] text-white border-[#FC4C13] shadow-xs'
                    : 'bg-white dark:bg-[#1D1D1D] text-neutral-900 dark:text-neutral-200 border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-[#262626]'
                }`}
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>{auditActionFilter === 'LOGIN' ? 'Menampilkan: Khusus Login' : 'Filter Riwayat Login'}</span>
              </button>
              <button
                type="button"
                onClick={() => refetchAudit()}
                title="Segarkan Log"
                className="p-2.5 rounded-xl bg-white hover:bg-neutral-50 dark:hover:bg-neutral-200 border border-neutral-200 dark:border-neutral-300 text-neutral-950 transition shadow-xs cursor-pointer"
              >
                <RefreshCw className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Filter Toolbar */}
          <div className="bg-white dark:bg-[#1D1D1D] rounded-2xl border border-neutral-200 dark:border-neutral-800 p-4 shadow-xs space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                <Filter className="h-3.5 w-3.5 text-[#FC4C13]" />
                <span>Filter Audit Log</span>
              </div>
              {(auditTenantFilter !== 'ALL' ||
                auditCategoryFilter !== 'ALL' ||
                auditActionFilter !== 'ALL' ||
                auditRoleFilter !== 'ALL' ||
                auditSortBy !== 'createdAt' ||
                auditSortOrder !== 'desc' ||
                auditStartDate ||
                auditEndDate ||
                auditSearch) && (
                <button
                  type="button"
                  onClick={() => {
                    setAuditTenantFilter('ALL');
                    setAuditCategoryFilter('ALL');
                    setAuditActionFilter('ALL');
                    setAuditRoleFilter('ALL');
                    setAuditSortBy('createdAt');
                    setAuditSortOrder('desc');
                    setAuditStartDate('');
                    setAuditEndDate('');
                    setAuditSearch('');
                  }}
                  className="text-xs font-semibold text-[#FC4C13] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>Reset Filter</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
              {/* Filter Tenant */}
              <div className="lg:col-span-2">
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1">
                  Tenant / Mitra ISP
                </label>
                <select
                  value={auditTenantFilter}
                  onChange={(e) => setAuditTenantFilter(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#141414] text-xs text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13]"
                >
                  <option value="ALL">Semua Tenant &amp; Platform</option>
                  <option value="GLOBAL">Platform Global (Tanpa Tenant)</option>
                  {(dashboardData?.tenants || []).map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.code})
                    </option>
                  ))}
                </select>
              </div>

              {/* Filter Role */}
              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1">
                  Role Eksekutor
                </label>
                <select
                  value={auditRoleFilter}
                  onChange={(e) => setAuditRoleFilter(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#141414] text-xs text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13]"
                >
                  <option value="ALL">Semua Role</option>
                  <option value="SUPER_ADMIN">Super Admin</option>
                  <option value="OWNER">Owner / Pimpinan</option>
                  <option value="BILLING_ADMIN">Kasir / Billing Admin</option>
                  <option value="TECHNICIAN">Teknisi</option>
                  <option value="CUSTOMER">Pelanggan Portal</option>
                </select>
              </div>

              {/* Filter Kategori Aktivitas */}
              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1">
                  Kategori Aktivitas
                </label>
                <select
                  value={auditCategoryFilter}
                  onChange={(e) => setAuditCategoryFilter(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#141414] text-xs text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13]"
                >
                  <option value="ALL">Semua Kategori</option>
                  <option value="AUTH">Login &amp; Keamanan</option>
                  <option value="CUSTOMER">Pelanggan</option>
                  <option value="BILLING">Tagihan &amp; Siklus</option>
                  <option value="PAYMENT">Kasir &amp; Pembayaran</option>
                  <option value="NETWORK">Jaringan ODC/ODP</option>
                  <option value="PACKAGE">Paket Layanan</option>
                  <option value="TICKET">Tiket Bantuan</option>
                  <option value="STAFF">Manajemen Staf</option>
                  <option value="BROADCAST">Broadcast</option>
                  <option value="TENANT">Profil &amp; SaaS</option>
                  <option value="OTHER">Lainnya</option>
                </select>
              </div>

              {/* Filter Action */}
              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1">
                  Jenis Aksi
                </label>
                <select
                  value={auditActionFilter}
                  onChange={(e) => setAuditActionFilter(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#141414] text-xs text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13]"
                >
                  <option value="ALL">Semua Aksi</option>
                  <option value="LOGIN">LOGIN (Masuk Sesi)</option>
                  <option value="CREATE">CREATE</option>
                  <option value="UPDATE">UPDATE</option>
                  <option value="DELETE">DELETE</option>
                  <option value="STATUS_CHANGE">STATUS_CHANGE</option>
                  <option value="IMPERSONATE">IMPERSONATE</option>
                  <option value="ISOLATE">ISOLATE</option>
                  <option value="REACTIVATE">REACTIVATE</option>
                  <option value="VOID">VOID</option>
                </select>
              </div>

              {/* Date Range */}
              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1">
                  Dari Tanggal
                </label>
                <input
                  type="date"
                  value={auditStartDate}
                  onChange={(e) => setAuditStartDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#141414] text-xs text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13]"
                />
              </div>

              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1">
                  Sampai Tanggal
                </label>
                <input
                  type="date"
                  value={auditEndDate}
                  onChange={(e) => setAuditEndDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#141414] text-xs text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13]"
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <div className="relative flex-1">
                <Search className="h-3.5 w-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  placeholder="Cari nama akun, email, ID pelanggan, IP address, atau rincian aktivitas..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#141414] text-xs text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13]"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] text-neutral-500 dark:text-neutral-400 whitespace-nowrap">Urutkan:</span>
                <select
                  value={auditSortBy}
                  onChange={(e) => setAuditSortBy(e.target.value as 'createdAt' | 'category' | 'action' | 'role')}
                  className="px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#141414] text-xs text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13]"
                >
                  <option value="createdAt">Waktu</option>
                  <option value="category">Kategori Aktivitas</option>
                  <option value="action">Jenis Aksi</option>
                  <option value="role">Role Eksekutor</option>
                </select>
                <button
                  type="button"
                  onClick={() => setAuditSortOrder((o) => (o === 'asc' ? 'desc' : 'asc'))}
                  className="px-2.5 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#141414] text-xs font-semibold text-neutral-900 dark:text-neutral-100 cursor-pointer hover:border-[#FC4C13]/60 whitespace-nowrap"
                >
                  {auditSortOrder === 'asc' ? (auditSortBy === 'createdAt' ? '↑ Terlama' : '↑ A–Z') : auditSortBy === 'createdAt' ? '↓ Terbaru' : '↓ Z–A'}
                </button>
                <span className="text-[11px] text-neutral-500 dark:text-neutral-400 whitespace-nowrap">Tampilkan:</span>
                <select
                  value={auditLimit}
                  onChange={(e) => setAuditLimit(Number(e.target.value))}
                  className="px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#141414] text-xs text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13]"
                >
                  <option value={50}>50 baris</option>
                  <option value={100}>100 baris</option>
                  <option value={200}>200 baris</option>
                </select>
              </div>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-amber-800 dark:text-amber-300 bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 rounded-xl px-3 py-1.5">
              <Clock className="h-3.5 w-3.5 shrink-0" />
              <span>Retensi otomatis <strong>60 hari (2 bulan)</strong>: log yang lebih dari 60 hari otomatis dibersihkan oleh sistem setiap hari.</span>
            </div>
          </div>

          <div className="bg-white dark:bg-[#1D1D1D] rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-neutral-800 dark:text-neutral-300">
                <thead className="bg-neutral-50 dark:bg-[#242424] text-xs uppercase font-bold text-neutral-600 dark:text-neutral-400 border-b border-neutral-200 dark:border-neutral-800">
                  <tr>
                    <th className="py-3 px-4">Waktu</th>
                    <th className="py-3 px-4">Aksi</th>
                    <th className="py-3 px-4">Target Tenant</th>
                    <th className="py-3 px-4">Eksekutor &amp; Role</th>
                    <th className="py-3 px-4">Rincian Tindakan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800 text-xs">
                  {isAuditLoading ? (
                    <tr>
                      <td colSpan={5} className="text-center py-8 text-neutral-600 dark:text-neutral-400">
                        Memuat data audit trail...
                      </td>
                    </tr>
                  ) : auditLogs && auditLogs.length > 0 ? (
                    auditLogs.map((log) => {
                      let parsedDetails: any = null;
                      try {
                        parsedDetails = typeof log.details === 'string' ? JSON.parse(log.details) : log.details;
                      } catch {
                        parsedDetails = log.details;
                      }

                      const resolvedName =
                        log.user?.fullName ||
                        parsedDetails?.fullName ||
                        (log.entity?.startsWith('CUSTOMER_SESSION')
                          ? parsedDetails?.identifier || 'Pelanggan Portal'
                          : log.entity === 'USER_SESSION_FAILED'
                            ? parsedDetails?.identifier || 'Akun Tidak Dikenal'
                            : 'Super Admin');
                      const resolvedRole =
                        log.user?.subRole ||
                        log.user?.role ||
                        parsedDetails?.subRole ||
                        parsedDetails?.role ||
                        (parsedDetails?.portal ? `${parsedDetails.portal}` : 'SYSTEM');
                      const resolvedSubId =
                        log.user?.email ||
                        parsedDetails?.email ||
                        parsedDetails?.customerNumber ||
                        parsedDetails?.identifier ||
                        '';

                      return (
                        <tr key={log.id} className="hover:bg-neutral-50 dark:hover:bg-[#242424]/70 transition">
                          <td className="py-3 px-4 whitespace-nowrap text-neutral-600 dark:text-neutral-400 font-mono align-top">
                            <div>{new Date(log.createdAt).toLocaleString('id-ID')}</div>
                            {log.ipAddress && (
                              <div className="text-[10px] text-neutral-500 dark:text-neutral-500 mt-0.5">
                                IP: {log.ipAddress}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap align-top">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-mono font-bold text-[11px] ${
                                log.action === 'LOGIN' && parsedDetails?.status === 'FAILED'
                                  ? 'bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30'
                                  : log.action === 'LOGIN'
                                  ? 'bg-violet-100 dark:bg-violet-500/15 text-violet-800 dark:text-violet-300 border border-violet-200 dark:border-violet-500/30'
                                  : log.action === 'IMPERSONATE'
                                  ? 'bg-[#FC4C13]/15 text-[#FC4C13] dark:text-[#FF8259] border border-[#FC4C13]/30'
                                  : log.action === 'STATUS_CHANGE' || log.action === 'ISOLATE' || log.action === 'DELETE'
                                  ? 'bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300'
                                  : log.action === 'CREATE' || log.action === 'REACTIVATE'
                                  ? 'bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                                  : 'bg-sky-100 dark:bg-sky-500/15 text-sky-800 dark:text-sky-300'
                              }`}
                            >
                              {log.action === 'LOGIN' && <LogIn className="h-3 w-3" />}
                              <span>
                                {log.action === 'LOGIN' && parsedDetails?.status === 'FAILED'
                                  ? 'LOGIN GAGAL'
                                  : log.action}
                              </span>
                            </span>
                            {log.categoryLabel && (
                              <div className="mt-1">
                                <span className="inline-block px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-[#262626] text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700 text-[10px] font-semibold">
                                  {log.categoryLabel}
                                </span>
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap font-semibold text-neutral-950 dark:text-neutral-100 align-top">
                            {log.tenant ? (
                              <span>
                                {log.tenant.name}{' '}
                                <span className="font-mono text-neutral-600 dark:text-neutral-400 text-[11px]">
                                  ({log.tenant.code})
                                </span>
                              </span>
                            ) : (
                              <span className="text-neutral-600 dark:text-neutral-400">Platform Global</span>
                            )}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap align-top">
                            <div className="font-semibold text-neutral-950 dark:text-neutral-100">
                              {resolvedName}
                            </div>
                            <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold border ${
                                  resolvedRole === 'SUPER_ADMIN'
                                    ? 'bg-purple-100 dark:bg-purple-500/15 text-purple-800 dark:text-purple-300 border-purple-200 dark:border-purple-500/30'
                                    : resolvedRole === 'OWNER'
                                    ? 'bg-[#FC4C13]/15 text-[#FC4C13] dark:text-[#FF8259] border-[#FC4C13]/30'
                                    : resolvedRole === 'BILLING_ADMIN'
                                    ? 'bg-sky-100 dark:bg-sky-500/15 text-sky-800 dark:text-sky-300 border-sky-200 dark:border-sky-500/30'
                                    : resolvedRole === 'TECHNICIAN'
                                    ? 'bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-500/30'
                                    : resolvedRole === 'CUSTOMER'
                                    ? 'bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30'
                                    : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 border-neutral-200 dark:border-neutral-700'
                                }`}
                              >
                                {resolvedRole}
                              </span>
                              {resolvedSubId && (
                                <span className="text-[10px] font-mono text-neutral-500 dark:text-neutral-400">
                                  {resolvedSubId}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-neutral-800 dark:text-neutral-300 font-mono text-[11px] align-top">
                            {log.action === 'LOGIN' && typeof parsedDetails === 'object' && parsedDetails ? (
                              <div className="bg-neutral-50 dark:bg-[#141414] p-2.5 rounded-lg border border-neutral-200 dark:border-neutral-800 space-y-1">
                                <div className="flex flex-wrap items-center gap-2 font-sans text-xs">
                                  <span
                                    className={`font-semibold ${
                                      parsedDetails.status === 'FAILED'
                                        ? 'text-rose-700 dark:text-rose-300'
                                        : 'text-neutral-900 dark:text-neutral-100'
                                    }`}
                                  >
                                    {parsedDetails.status === 'FAILED' ? 'Percobaan Login Gagal via ' : 'Login via '}
                                    {parsedDetails.portal || 'WEB'}
                                  </span>
                                  {parsedDetails.identifier && (
                                    <span className="px-1.5 py-0.5 rounded bg-neutral-200/70 dark:bg-neutral-800 text-[10px] font-mono text-neutral-700 dark:text-neutral-300">
                                      {parsedDetails.identifier}
                                    </span>
                                  )}
                                  {parsedDetails.sessionTtl && (
                                    <span className="px-1.5 py-0.5 rounded bg-neutral-200/70 dark:bg-neutral-800 text-[10px] font-mono text-neutral-700 dark:text-neutral-300">
                                      JWT {parsedDetails.sessionTtl}
                                    </span>
                                  )}
                                </div>
                                {parsedDetails.reason && (
                                  <div className="text-[11px] font-sans text-rose-600 dark:text-rose-400 font-medium">
                                    Alasan: {parsedDetails.reason}
                                  </div>
                                )}
                                {log.userAgent && (
                                  <div className="text-[10px] text-neutral-500 dark:text-neutral-400 truncate max-w-md font-sans" title={log.userAgent}>
                                    Perangkat: {log.userAgent}
                                  </div>
                                )}
                              </div>
                            ) : typeof parsedDetails === 'object' ? (
                              <pre className="whitespace-pre-wrap font-mono text-[11px] text-neutral-900 dark:text-neutral-200 bg-neutral-50 dark:bg-[#141414] p-2 rounded border border-neutral-200 dark:border-neutral-800">
                                {JSON.stringify(parsedDetails, null, 2)}
                              </pre>
                            ) : (
                              String(parsedDetails)
                            )}
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={5} className="text-center py-8 text-neutral-600 dark:text-neutral-400">
                        Tidak ada catatan aktivitas yang sesuai filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: SYSTEM & ENGINE STATUS */}
      {activeTab === 'system' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-xl md:text-2xl font-bold text-neutral-950 dark:text-white flex items-center gap-2.5">
                <Server className="h-6 w-6 text-[#FC4C13]" />
                <span>Status Layanan Platform SaaS & Engine</span>
              </h1>
              <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 mt-1">
                Pemantauan kesehatan infrastruktur, database engine, isolasi tenant, dan modul billing.
              </p>
            </div>
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30 text-xs font-bold">
              <span className="h-2 w-2 rounded-full bg-emerald-500/100 animate-pulse"></span>
              <span>Seluruh Layanan Normal (100% Operational)</span>
            </div>
          </div>

          <div className="bg-white dark:bg-[#1D1D1D] p-6 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-xs">
            <h3 className="text-sm font-bold text-neutral-950 dark:text-neutral-100 pb-3 border-b border-neutral-200 dark:border-neutral-800">
              Kesehatan Subsistem & Komponen Engine
            </h3>

            {/* Grid Status Modules */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mt-6">
              {/* PostgreSQL Engine */}
              <div className="p-4 rounded-xl bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-neutral-950 dark:text-neutral-100 text-xs">Database Engine</span>
                  <span className="text-[10px] font-mono font-bold px-2 py-0.5 bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 rounded">CONNECTED</span>
                </div>
                <div className="text-xs text-neutral-800 dark:text-neutral-300 font-mono">PostgreSQL 16 (Connection Pool Active)</div>
                <div className="text-[11px] text-neutral-600 dark:text-neutral-400">Penyimpanan terpusat dengan schema multi-tenant context guard</div>
              </div>

              {/* Express REST API */}
              <div className="p-4 rounded-xl bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-neutral-950 dark:text-neutral-100 text-xs">Backend REST API</span>
                  <span className="text-[10px] font-mono font-bold px-2 py-0.5 bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 rounded">HEALTHY</span>
                </div>
                <div className="text-xs text-neutral-800 dark:text-neutral-300 font-mono">Node.js Express (Port 5000)</div>
                <div className="text-[11px] text-neutral-600 dark:text-neutral-400">Endpoint modular, Zod validation, rate limiter & CORS secure</div>
              </div>

              {/* Tenant Context Guard */}
              <div className="p-4 rounded-xl bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-neutral-950 dark:text-neutral-100 text-xs">Multi-Tenant Isolation</span>
                  <span className="text-[10px] font-mono font-bold px-2 py-0.5 bg-[#FC4C13]/15 text-[#FC4C13] dark:text-[#FF8259] border border-[#FC4C13]/30 rounded">STRICT</span>
                </div>
                <div className="text-xs text-neutral-800 dark:text-neutral-300 font-mono">Header & JWT Scope Enforcer</div>
                <div className="text-[11px] text-neutral-600 dark:text-neutral-400">Data antar ISP terisolasi 100% aman dari kebocoran antar tenant</div>
              </div>

              {/* Billing Cycle Worker */}
              <div className="p-4 rounded-xl bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-neutral-950 dark:text-neutral-100 text-xs">Automated Billing Engine</span>
                  <span className="text-[10px] font-mono font-bold px-2 py-0.5 bg-sky-100 dark:bg-sky-500/15 text-sky-800 dark:text-sky-300 rounded">ACTIVE</span>
                </div>
                <div className="text-xs text-neutral-800 dark:text-neutral-300 font-mono">Fixed Date & Prorate Scheduler</div>
                <div className="text-[11px] text-neutral-600 dark:text-neutral-400">Generate invoice berkala otomatis tiap tanggal cut-off tenant</div>
              </div>

              {/* Technical Impersonation Engine */}
              <div className="p-4 rounded-xl bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-neutral-950 dark:text-neutral-100 text-xs">Impersonation Session Security</span>
                  <span className="text-[10px] font-mono font-bold px-2 py-0.5 bg-neutral-100 dark:bg-[#262626] text-neutral-900 dark:text-neutral-200 border border-neutral-200 dark:border-neutral-700 rounded">AUDITED</span>
                </div>
                <div className="text-xs text-neutral-800 dark:text-neutral-300 font-mono">Scoped JWT (3 Jam Expiry)</div>
                <div className="text-[11px] text-neutral-600 dark:text-neutral-400">Tercatat permanen di audit_logs dengan identitas super admin</div>
              </div>

              {/* Storage & Uploads */}
              <div className="p-4 rounded-xl bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-neutral-950 dark:text-neutral-100 text-xs">Storage Driver</span>
                  <span
                    className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded ${
                      storageStatus?.driver === 'cloudinary' && storageStatus?.cloudinaryConfigured
                        ? 'bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                        : 'bg-neutral-200 dark:bg-[#303030] text-neutral-950 dark:text-neutral-100'
                    }`}
                  >
                    {storageStatus?.driver === 'cloudinary'
                      ? storageStatus.cloudinaryConfigured
                        ? 'CLOUDINARY ACTIVE'
                        : 'CLOUDINARY UNCONFIGURED'
                      : 'LOCAL TREE / CLOUDINARY READY'}
                  </span>
                </div>
                <div className="text-xs text-neutral-800 dark:text-neutral-300 font-mono truncate">
                  {storageStatus?.driver === 'cloudinary' && storageStatus?.cloudName
                    ? `Cloudinary (${storageStatus.cloudName})`
                    : './uploads (Structured Tree)'}
                </div>
                <div className="text-[11px] text-neutral-600 dark:text-neutral-400">
                  Struktur folder: <span className="font-mono">{storageStatus?.treeTemplate || '{tenant}/{wilayah}/bukti-pembayaran/{pelanggan}'}</span> · Maks 5 MB (JPG/PNG/WEBP/PDF)
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB: PROFIL & KEAMANAN AKUN SUPER ADMIN */}
      {activeTab === 'profile' && <SuperAdminProfileTab />}

      {/* TAB: PLATFORM BROADCASTS & ANNOUNCEMENTS */}
      {activeTab === 'broadcasts' && (
        <div className="space-y-6">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-xl md:text-2xl font-bold text-neutral-950 dark:text-white flex items-center gap-2.5">
                <Megaphone className="h-6 w-6 text-amber-500" />
                <span>Broadcast Pengumuman Platform SaaS</span>
              </h1>
              <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 mt-1">
                Kirim broadcast pemeliharaan engine, update sistem, tagihan, atau pengumuman darurat ke seluruh tenant ISP.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => refetchBroadcasts()}
                title="Segarkan Data"
                className="p-2.5 rounded-xl bg-white hover:bg-neutral-50 dark:hover:bg-neutral-200 border border-neutral-200 dark:border-neutral-300 text-neutral-950 transition shadow-xs cursor-pointer"
              >
                <RefreshCw className="h-4 w-4" />
              </button>
              <button
                onClick={openCreateBroadcastModal}
                className="px-4 py-2.5 rounded-xl bg-[#FC4C13] hover:bg-[#e0400d] text-white font-semibold text-xs sm:text-sm shadow-md flex items-center gap-2 transition cursor-pointer"
              >
                <PlusCircle className="h-4 w-4" />
                <span>+ Buat Pengumuman Baru</span>
              </button>
            </div>
          </div>

          {/* Metric Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-[#1D1D1D] p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-xs">
              <div className="text-xs font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-400">Total Pengumuman</div>
              <div className="text-2xl font-black text-neutral-950 dark:text-white mt-1">{broadcasts.length}</div>
              <div className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-0.5">Dibuat oleh Super Admin</div>
            </div>
            <div className="bg-white dark:bg-[#1D1D1D] p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-xs">
              <div className="text-xs font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-400">Status Aktif (Tayang)</div>
              <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
                {broadcasts.filter((b) => b.status === 'PUBLISHED').length}
              </div>
              <div className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-0.5">Dapat dibaca oleh mitra ISP</div>
            </div>
            <div className="bg-white dark:bg-[#1D1D1D] p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-xs">
              <div className="text-xs font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-400">Banner & Urgen</div>
              <div className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1">
                {broadcasts.filter((b) => b.displayMode === 'BANNER' || b.priority === 'URGENT' || b.category === 'MAINTENANCE').length}
              </div>
              <div className="text-[11px] text-amber-600 dark:text-amber-400 mt-0.5">Ditampilkan pada pita atas ISP</div>
            </div>
            <div className="bg-white dark:bg-[#1D1D1D] p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-xs">
              <div className="text-xs font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-400">Total Dibaca Mitra</div>
              <div className="text-2xl font-black text-[#FC4C13] mt-1">
                {broadcasts.reduce((acc, b) => acc + (b.readCount || 0), 0)}
              </div>
              <div className="text-[11px] text-[#FC4C13] mt-0.5">Akumulasi pembaca unik</div>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="bg-white dark:bg-[#1D1D1D] p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3.5 top-3 h-4 w-4 text-neutral-600 dark:text-neutral-400" />
              <input
                type="text"
                placeholder="Cari judul atau isi pengumuman..."
                value={broadcastSearchQuery}
                onChange={(e) => setBroadcastSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={broadcastCategoryFilter}
                onChange={(e) => setBroadcastCategoryFilter(e.target.value)}
                className="px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs font-medium text-neutral-900 dark:text-neutral-200"
              >
                <option value="ALL">Semua Kategori</option>
                <option value="INFO">Info & Tips</option>
                <option value="MAINTENANCE">Pemeliharaan (Maintenance)</option>
                <option value="UPDATE">Update Fitur</option>
                <option value="WARNING">Peringatan</option>
                <option value="CRITICAL">Kritis / Emergency</option>
              </select>

              <select
                value={broadcastStatusFilter}
                onChange={(e) => setBroadcastStatusFilter(e.target.value)}
                className="px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs font-medium text-neutral-900 dark:text-neutral-200"
              >
                <option value="ALL">Semua Status</option>
                <option value="PUBLISHED">Tayang (Published)</option>
                <option value="DRAFT">Konsep (Draft)</option>
                <option value="ARCHIVED">Diarsipkan</option>
              </select>
            </div>
          </div>

          {/* Broadcasts List */}
          <div className="space-y-3">
            {isBroadcastsLoading ? (
              <div className="bg-white dark:bg-[#1D1D1D] p-8 rounded-2xl border border-neutral-200 dark:border-neutral-800 text-center text-neutral-600 dark:text-neutral-400">
                Memuat daftar pengumuman...
              </div>
            ) : (() => {
              const filtered = broadcasts.filter((b) => {
                const matchSearch =
                  broadcastSearchQuery.trim() === '' ||
                  b.title.toLowerCase().includes(broadcastSearchQuery.toLowerCase()) ||
                  b.content.toLowerCase().includes(broadcastSearchQuery.toLowerCase());
                const matchCategory = broadcastCategoryFilter === 'ALL' || b.category === broadcastCategoryFilter;
                const matchStatus = broadcastStatusFilter === 'ALL' || b.status === broadcastStatusFilter;
                return matchSearch && matchCategory && matchStatus;
              });

              if (filtered.length === 0) {
                return (
                  <div className="bg-white dark:bg-[#1D1D1D] p-12 rounded-2xl border border-neutral-200 dark:border-neutral-800 text-center">
                    <Megaphone className="h-10 w-10 text-neutral-800 dark:text-neutral-300 mx-auto mb-3" />
                    <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-200">Tidak ada pengumuman</h3>
                    <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-1">
                      Belum ada broadcast yang sesuai dengan filter pencarian Anda.
                    </p>
                    <button
                      onClick={openCreateBroadcastModal}
                      className="mt-4 px-4 py-2 bg-amber-500/100 hover:bg-amber-600 text-white rounded-xl text-xs font-semibold cursor-pointer"
                    >
                      + Buat Pengumuman Pertama
                    </button>
                  </div>
                );
              }

              return filtered.map((item) => {
                const getCategoryBadge = (cat: string) => {
                  switch (cat) {
                    case 'MAINTENANCE':
                      return <span className="bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30 text-[10px] font-bold px-2 py-0.5 rounded-full">PEMELIHARAAN</span>;
                    case 'UPDATE':
                      return <span className="bg-[#FC4C13]/15 text-[#FC4C13] dark:text-[#FF8259] border border-[#FC4C13]/40 text-[10px] font-bold px-2 py-0.5 rounded-full">UPDATE RILIS</span>;
                    case 'CRITICAL':
                      return <span className="bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30 text-[10px] font-bold px-2 py-0.5 rounded-full animate-pulse">KRITIS</span>;
                    case 'WARNING':
                      return <span className="bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30 text-[10px] font-bold px-2 py-0.5 rounded-full">PERINGATAN</span>;
                    case 'INFO':
                    default:
                      return <span className="bg-sky-100 dark:bg-sky-500/15 text-sky-800 dark:text-sky-300 border border-sky-200 dark:border-sky-500/30 text-[10px] font-bold px-2 py-0.5 rounded-full">INFORMASI</span>;
                  }
                };

                const getPriorityBadge = (p: string) => {
                  if (p === 'URGENT') return <span className="bg-rose-600 text-white text-[10px] font-extrabold px-2 py-0.5 rounded">URGENT</span>;
                  if (p === 'HIGH') return <span className="bg-amber-600 text-white text-[10px] font-bold px-2 py-0.5 rounded">HIGH</span>;
                  return <span className="bg-neutral-200 dark:bg-[#303030] text-neutral-900 dark:text-neutral-200 text-[10px] font-medium px-2 py-0.5 rounded">NORMAL</span>;
                };

                return (
                  <div
                    key={item.id}
                    className="bg-white dark:bg-[#1D1D1D] p-5 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-xs hover:border-amber-500/30 hover:shadow-md transition-all space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-neutral-200 dark:border-neutral-800 pb-3">
                      <div className="flex flex-wrap items-center gap-2">
                        {getCategoryBadge(item.category)}
                        {getPriorityBadge(item.priority)}
                        {item.displayMode === 'BANNER' && (
                          <span className="bg-neutral-100 dark:bg-[#262626] text-neutral-900 dark:text-neutral-200 border border-neutral-200 dark:border-neutral-700 text-[10px] font-bold px-2 py-0.5 rounded">
                            BANNER ATAS
                          </span>
                        )}
                        <span className="text-xs text-neutral-600 dark:text-neutral-400 font-mono">
                          Target: {item.targetType === 'ALL_ISPS' ? 'Semua Mitra ISP' : item.targetType === 'PLAN_TIER' ? `Paket ${item.targetPlanTier}` : `ISP: ${item.targetTenantId}`}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 text-xs">
                        {item.status === 'PUBLISHED' ? (
                          <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-bold bg-emerald-100 dark:bg-emerald-500/15 px-2 py-0.5 rounded border border-emerald-200 dark:border-emerald-500/30">
                            <CheckCircle2 className="h-3 w-3" /> Tayang
                          </span>
                        ) : item.status === 'DRAFT' ? (
                          <span className="inline-flex items-center gap-1 text-neutral-600 dark:text-neutral-400 font-bold bg-neutral-100 dark:bg-[#262626] px-2 py-0.5 rounded border border-neutral-200 dark:border-neutral-800">
                            Konsep (Draft)
                          </span>
                        ) : (
                          <span className="text-neutral-600 dark:text-neutral-400 font-medium">Diarsipkan</span>
                        )}

                        <span className="text-neutral-600 dark:text-neutral-400">|</span>
                        <span className="text-neutral-600 dark:text-neutral-400 text-[11px] font-medium">
                          {new Date(item.createdAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <h3 className="text-base font-bold text-neutral-950 dark:text-white">{item.title}</h3>
                      <p className="text-xs text-neutral-800 dark:text-neutral-300 leading-relaxed whitespace-pre-line line-clamp-3 bg-neutral-50 dark:bg-[#202020] p-3 rounded-xl border border-neutral-200 dark:border-neutral-800 font-sans">
                        {item.content}
                      </p>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 text-xs text-neutral-600 dark:text-neutral-400">
                      <div className="flex items-center gap-4">
                        <span className="inline-flex items-center gap-1.5 font-medium text-[#FC4C13] dark:text-[#FF8259] bg-[#FC4C13]/10 px-2.5 py-1 rounded-lg border border-[#FC4C13]/30">
                          <Eye className="h-3.5 w-3.5" />
                          <span>Dibaca oleh <strong>{item.readCount || 0}</strong> mitra ISP</span>
                        </span>
                        {item.expiresAt && (
                          <span className="inline-flex items-center gap-1 text-neutral-600 dark:text-neutral-400">
                            <Clock className="h-3.5 w-3.5" />
                            <span>Berakhir: {new Date(item.expiresAt).toLocaleDateString('id-ID')}</span>
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 self-end sm:self-auto">
                        <button
                          onClick={() => openEditBroadcastModal(item)}
                          className="px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-[#141414] text-neutral-900 dark:text-neutral-200 font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5 text-neutral-600 dark:text-neutral-400" />
                          <span>Edit</span>
                        </button>
                        <button
                          onClick={() => {
                            if (window.confirm(`Hapus pengumuman "${item.title}"?`)) {
                              deleteBroadcastMutation.mutate(item.id);
                            }
                          }}
                          className="px-3 py-1.5 rounded-lg border border-rose-200 dark:border-rose-500/30 hover:bg-rose-500/10 text-rose-600 dark:text-rose-400 font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Hapus</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              });
            })()}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 8: TIKET BANTUAN PLATFORM (SAAS SUPPORT FROM MITRA ISP) */}
      {/* Strictly separated: Customer tickets are handled by each ISP alone! */}
      {/* ========================================================================= */}
      {activeTab === 'tickets' && (
        <div className="space-y-6">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-xl md:text-2xl font-bold text-neutral-950 dark:text-white flex items-center gap-2.5">
                <LifeBuoy className="h-6 w-6 text-rose-500" />
                <span>Pusat Bantuan Platform SaaS (Mitra ISP)</span>
                <span className="bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 text-xs font-bold px-2.5 py-0.5 rounded-full border border-rose-200 dark:border-rose-500/30">
                  Help Desk Engine & System
                </span>
              </h1>
              <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 mt-1">
                Kelola laporan kendala sistem, bug aplikasi, dan keluhan tagihan SaaS dari para Mitra ISP. (Keluhan pelanggan FTTH dikelola mandiri oleh ISP).
              </p>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => refetchPlatformTickets()}
                title="Segarkan Data"
                className="p-2.5 rounded-xl bg-white hover:bg-neutral-50 dark:hover:bg-neutral-200 border border-neutral-200 dark:border-neutral-300 text-neutral-950 transition shadow-xs cursor-pointer"
              >
                <RefreshCw className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Metric Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
            {/* Total */}
            <div
              onClick={() => setTicketStatusFilter('ALL')}
              className={`cursor-pointer p-4 rounded-2xl border transition-all ${
                ticketStatusFilter === 'ALL'
                  ? 'bg-neutral-50 dark:bg-[#222222] border-[#FC4C13] shadow-md ring-2 ring-[#FC4C13]/25'
                  : 'bg-white dark:bg-[#1D1D1D] border-neutral-200 dark:border-neutral-800 hover:border-neutral-300 dark:hover:border-neutral-600 shadow-xs'
              }`}
            >
              <div className="text-xs font-semibold text-neutral-600 dark:text-neutral-400">Total Tiket Sistem</div>
              <div className="text-2xl font-black text-neutral-950 dark:text-white mt-1">{platformTicketsMetrics.total}</div>
              <div className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-0.5">Semua mitra ISP</div>
            </div>

            {/* OPEN */}
            <div
              onClick={() => setTicketStatusFilter(TicketStatus.OPEN)}
              className={`cursor-pointer p-4 rounded-2xl border transition-all ${
                ticketStatusFilter === TicketStatus.OPEN
                  ? 'bg-sky-50 dark:bg-sky-500/10 border-sky-400 dark:border-sky-500/60 shadow-md ring-2 ring-sky-500/30'
                  : 'bg-white dark:bg-[#1D1D1D] border-neutral-200 dark:border-neutral-800 hover:border-sky-500/50 shadow-xs'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-sky-800 dark:text-sky-300">1. Baru (Open)</span>
                <div className="h-2 w-2 rounded-full bg-sky-500/100 animate-ping" />
              </div>
              <div className="text-2xl font-black text-sky-800 dark:text-sky-300 mt-1">{platformTicketsMetrics.open}</div>
              <div className="text-[11px] text-sky-600 dark:text-sky-400 mt-0.5">Menunggu respon tim</div>
            </div>

            {/* IN_PROGRESS */}
            <div
              onClick={() => setTicketStatusFilter(TicketStatus.IN_PROGRESS)}
              className={`cursor-pointer p-4 rounded-2xl border transition-all ${
                ticketStatusFilter === TicketStatus.IN_PROGRESS
                  ? 'bg-amber-50 dark:bg-amber-500/10 border-amber-400 shadow-md ring-2 ring-amber-400/30'
                  : 'bg-white dark:bg-[#1D1D1D] border-neutral-200 dark:border-neutral-800 hover:border-amber-500/30 shadow-xs'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-amber-800 dark:text-amber-300">2. Dikerjakan</span>
                <Clock className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
              </div>
              <div className="text-2xl font-black text-amber-800 dark:text-amber-300 mt-1">{platformTicketsMetrics.inProgress}</div>
              <div className="text-[11px] text-amber-600 dark:text-amber-400 mt-0.5">Investigasi teknis</div>
            </div>

            {/* WAITING_RESPONSE */}
            <div
              onClick={() => setTicketStatusFilter(TicketStatus.WAITING_RESPONSE)}
              className={`cursor-pointer p-4 rounded-2xl border transition-all ${
                ticketStatusFilter === TicketStatus.WAITING_RESPONSE
                  ? 'bg-[#FC4C13]/10 border-[#FC4C13] shadow-md ring-2 ring-[#FC4C13]/30'
                  : 'bg-white dark:bg-[#1D1D1D] border-neutral-200 dark:border-neutral-800 hover:border-[#FC4C13]/50 shadow-xs'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#FC4C13] dark:text-[#FF8259]">3. Menunggu</span>
                <MessageSquare className="h-3.5 w-3.5 text-[#FC4C13]" />
              </div>
              <div className="text-2xl font-black text-[#FC4C13] dark:text-[#FF8259] mt-1">{platformTicketsMetrics.waitingResponse}</div>
              <div className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-0.5">Tanya mitra ISP</div>
            </div>

            {/* RESOLVED */}
            <div
              onClick={() => setTicketStatusFilter(TicketStatus.RESOLVED)}
              className={`cursor-pointer p-4 rounded-2xl border transition-all ${
                ticketStatusFilter === TicketStatus.RESOLVED
                  ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-400 shadow-md ring-2 ring-emerald-400/30'
                  : 'bg-white dark:bg-[#1D1D1D] border-neutral-200 dark:border-neutral-800 hover:border-emerald-500/30 shadow-xs'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300">4. Selesai</span>
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              </div>
              <div className="text-2xl font-black text-emerald-800 dark:text-emerald-300 mt-1">{platformTicketsMetrics.resolved}</div>
              <div className="text-[11px] text-emerald-400/80 mt-0.5">Masalah teratasi</div>
            </div>

            {/* CRITICAL */}
            <div
              onClick={() => setTicketPriorityFilter(ticketPriorityFilter === TicketPriority.CRITICAL ? 'ALL' : TicketPriority.CRITICAL)}
              className={`cursor-pointer p-4 rounded-2xl border transition-all ${
                ticketPriorityFilter === TicketPriority.CRITICAL
                  ? 'bg-rose-50 dark:bg-rose-500/10 border-rose-400 shadow-md ring-2 ring-rose-400/30'
                  : 'bg-white dark:bg-[#1D1D1D] border-rose-200 dark:border-rose-500/30 hover:border-rose-500/30 shadow-xs'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-rose-700 dark:text-rose-300">Prioritas Kritis</span>
                <Flame className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
              </div>
              <div className="text-2xl font-black text-rose-700 dark:text-rose-300 mt-1">{platformTicketsMetrics.critical}</div>
              <div className="text-[11px] text-rose-600 dark:text-rose-400 mt-0.5">Sistem utama terhenti</div>
            </div>
          </div>

          {/* Search & Filter Bar */}
          <div className="bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-800 rounded-2xl p-4 shadow-sm space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
              {/* Search */}
              <div className="md:col-span-2 relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-600 dark:text-neutral-400" />
                <input
                  type="text"
                  placeholder="Cari nomor tiket (#SYS-...), nama mitra ISP, atau judul masalah..."
                  value={ticketSearchQuery}
                  onChange={(e) => setTicketSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs sm:text-sm text-neutral-950 dark:text-neutral-100 placeholder-slate-400 focus:bg-white dark:focus:bg-[#1D1D1D] focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                />
              </div>

              {/* Status */}
              <div>
                <select
                  value={ticketStatusFilter}
                  onChange={(e) => setTicketStatusFilter(e.target.value)}
                  className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs sm:text-sm font-semibold text-neutral-900 dark:text-neutral-200 focus:bg-white dark:focus:bg-[#1D1D1D] focus:outline-none focus:border-rose-500 cursor-pointer"
                >
                  <option value="ALL">Semua Status</option>
                  <option value={TicketStatus.OPEN}>1. Open (Baru)</option>
                  <option value={TicketStatus.IN_PROGRESS}>2. In Progress (Dikerjakan)</option>
                  <option value={TicketStatus.WAITING_RESPONSE}>3. Waiting Response</option>
                  <option value={TicketStatus.RESOLVED}>4. Resolved (Selesai)</option>
                </select>
              </div>

              {/* Priority */}
              <div>
                <select
                  value={ticketPriorityFilter}
                  onChange={(e) => setTicketPriorityFilter(e.target.value)}
                  className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs sm:text-sm font-semibold text-neutral-900 dark:text-neutral-200 focus:bg-white dark:focus:bg-[#1D1D1D] focus:outline-none focus:border-rose-500 cursor-pointer"
                >
                  <option value="ALL">Semua Prioritas</option>
                  <option value={TicketPriority.CRITICAL}>🔥 Kritis / Down</option>
                  <option value={TicketPriority.HIGH}>⚡ Tinggi</option>
                  <option value={TicketPriority.MEDIUM}>🔹 Sedang</option>
                  <option value={TicketPriority.LOW}>▫️ Rendah</option>
                </select>
              </div>

              {/* Tenant Filter */}
              <div>
                <select
                  value={ticketTenantFilter}
                  onChange={(e) => setTicketTenantFilter(e.target.value)}
                  className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs sm:text-sm font-semibold text-neutral-900 dark:text-neutral-200 focus:bg-white dark:focus:bg-[#1D1D1D] focus:outline-none focus:border-rose-500 cursor-pointer"
                >
                  <option value="ALL">Semua Mitra ISP</option>
                  {(tenantsData || dashboardData?.tenants || []).map((t: any) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.code})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Platform Tickets Table */}
          <div className="bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-800 rounded-2xl overflow-hidden shadow-sm">
            {loadingPlatformTickets ? (
              <div className="p-16 text-center text-neutral-600 dark:text-neutral-400 flex flex-col items-center justify-center gap-3">
                <RefreshCw className="h-6 w-6 animate-spin text-[#FC4C13]" />
                <span className="text-xs font-semibold">Memuat tiket bantuan platform dari para mitra ISP...</span>
              </div>
            ) : platformTicketsList.length === 0 ? (
              <div className="p-16 text-center text-neutral-600 dark:text-neutral-400 flex flex-col items-center justify-center gap-3">
                <div className="h-14 w-14 rounded-2xl bg-[#FC4C13]/10 text-[#FC4C13] flex items-center justify-center">
                  <LifeBuoy className="h-8 w-8 stroke-[1.75]" />
                </div>
                <div className="text-base font-bold text-neutral-950 dark:text-neutral-100">Tidak Ada Tiket Bantuan Platform</div>
                <p className="text-xs text-neutral-600 dark:text-neutral-400 max-w-sm leading-relaxed">
                  Semua sistem operasional dan tidak ada keluhan teknis aktif dari mitra ISP saat ini.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-neutral-900 dark:text-neutral-200">
                  <thead className="bg-neutral-50 dark:bg-[#242424] border-b border-neutral-200 dark:border-neutral-800 text-xs font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider">
                    <tr>
                      <th className="px-4 py-3.5">Nomor & Tanggal</th>
                      <th className="px-4 py-3.5">Mitra ISP</th>
                      <th className="px-4 py-3.5">Kategori & Masalah</th>
                      <th className="px-4 py-3.5">Prioritas</th>
                      <th className="px-4 py-3.5">Status Tiket</th>
                      <th className="px-4 py-3.5">Pelapor</th>
                      <th className="px-4 py-3.5 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
                    {platformTicketsList.map((t) => {
                      const isCritical = t.priority === TicketPriority.CRITICAL;
                      const isOpen = t.status === TicketStatus.OPEN;

                      return (
                        <tr
                          key={t.id}
                          onClick={() => setSelectedPlatformTicketId(t.id)}
                          className="hover:bg-neutral-50 dark:hover:bg-[#242424] cursor-pointer transition-colors"
                        >
                          {/* Number & Date */}
                          <td className="px-4 py-3.5">
                            <div className="font-mono font-bold text-[#FC4C13] dark:text-[#FF8259]">{t.ticketNumber}</div>
                            <div className="text-[11px] text-neutral-600 dark:text-neutral-400 flex items-center gap-1 mt-0.5 font-sans">
                              <Clock className="h-3 w-3 text-neutral-600 dark:text-neutral-400" />
                              <span>{formatDateTimeFull(t.createdAt)}</span>
                            </div>
                          </td>

                          {/* Tenant Info */}
                          <td className="px-4 py-3.5">
                            <div className="font-bold text-neutral-950 dark:text-white">{t.tenantName}</div>
                            <div className="text-xs text-neutral-600 dark:text-neutral-400 flex items-center gap-1.5 mt-0.5">
                              <span className="font-mono text-[11px] bg-neutral-100 dark:bg-[#262626] px-1.5 py-0.2 rounded font-bold">
                                {t.tenantCode}
                              </span>
                              <span>•</span>
                              <span className="text-[11px] font-semibold text-[#FC4C13] dark:text-[#FF8259]">{t.tenantPlanTier}</span>
                            </div>
                          </td>

                          {/* Category & Title */}
                          <td className="px-4 py-3.5 max-w-xs">
                            <div className="text-xs font-bold text-rose-700 dark:text-rose-300">{t.category}</div>
                            <div className="text-sm font-semibold text-neutral-950 dark:text-neutral-100 truncate mt-0.5" title={t.title}>
                              {t.title}
                            </div>
                          </td>

                          {/* Priority */}
                          <td className="px-4 py-3.5">
                            <span
                              className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] border font-bold ${
                                isCritical
                                  ? 'bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/30 animate-pulse'
                                  : t.priority === TicketPriority.HIGH
                                  ? 'bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-500/30'
                                  : 'bg-neutral-100 dark:bg-[#262626] text-neutral-900 dark:text-neutral-200 border-neutral-200 dark:border-neutral-800'
                              }`}
                            >
                              {t.priority}
                            </span>
                          </td>

                          {/* Status */}
                          <td className="px-4 py-3.5">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border ${
                                isOpen
                                  ? 'bg-sky-50 dark:bg-sky-500/10 text-sky-800 dark:text-sky-300 border-sky-200 dark:border-sky-500/30'
                                  : t.status === TicketStatus.IN_PROGRESS
                                  ? 'bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-500/30'
                                  : t.status === TicketStatus.WAITING_RESPONSE
                                  ? 'bg-[#FC4C13]/10 text-[#FC4C13] dark:text-[#FF8259] border-[#FC4C13]/30'
                                  : 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30'
                              }`}
                            >
                              {t.status}
                            </span>
                          </td>

                          {/* Reporter */}
                          <td className="px-4 py-3.5">
                            <div className="text-xs font-bold text-neutral-950 dark:text-white">{t.createdByName}</div>
                            <div className="text-[11px] text-neutral-600 dark:text-neutral-400">{t.createdByRole}</div>
                          </td>

                          {/* Action */}
                          <td className="px-4 py-3.5 text-right">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedPlatformTicketId(t.id);
                              }}
                              className="px-3.5 py-1.5 rounded-xl bg-[#FC4C13] hover:bg-[#e0400d] text-white font-bold text-xs shadow-xs transition cursor-pointer"
                            >
                              Tanggapi & Proses
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: DETAIL & KONTROL FSM TIKET BANTUAN PLATFORM (SUPER ADMIN) */}
      {/* ========================================================================= */}
      {selectedPlatformTicketId &&
        createPortal(
          <div className="fixed inset-0 z-[9999] flex items-center justify-center p-2 sm:p-4 bg-slate-950/60 dark:bg-black/80 backdrop-blur-md overflow-hidden">
            <div className="bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-800 rounded-3xl w-full max-w-5xl h-[92vh] flex flex-col shadow-2xl overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header (Matching Image 2 Reference) */}
            <div className="px-5 py-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between bg-white dark:bg-[#1D1D1D] flex-shrink-0">
              <div className="flex flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono font-black text-base text-[#FC4C13] dark:text-[#FF8259] tracking-tight">
                    {platformTicketDetail?.ticketNumber || 'MEMUAT...'}
                  </span>

                  {platformTicketDetail && (
                    <span
                      className={`px-2.5 py-0.5 rounded-md text-xs font-bold text-neutral-950 dark:text-white shadow-2xs ${
                        platformTicketDetail.status === TicketStatus.RESOLVED
                          ? 'bg-emerald-600'
                          : platformTicketDetail.status === TicketStatus.IN_PROGRESS
                          ? 'bg-amber-600'
                          : platformTicketDetail.status === TicketStatus.WAITING_RESPONSE
                          ? 'bg-[#FC4C13]'
                          : 'bg-blue-600'
                      }`}
                    >
                      {platformTicketDetail.status === TicketStatus.RESOLVED
                        ? 'Selesai'
                        : platformTicketDetail.status === TicketStatus.IN_PROGRESS
                        ? 'In Progress'
                        : platformTicketDetail.status === TicketStatus.WAITING_RESPONSE
                        ? 'Menunggu Respon'
                        : 'Baru'}
                    </span>
                  )}

                  {platformTicketDetail && (
                    <span className="px-2.5 py-0.5 rounded-md text-xs font-bold bg-neutral-100 dark:bg-[#2A2A2A] text-neutral-950 dark:text-neutral-100 border border-neutral-200 dark:border-neutral-700 flex items-center gap-1">
                      {platformTicketDetail.priority === TicketPriority.CRITICAL && (
                        <Flame className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
                      )}
                      {platformTicketDetail.priority}
                    </span>
                  )}

                  {platformTicketDetail?.tenantName && (
                    <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-[#FC4C13]/10 text-[#FC4C13] dark:text-[#FF8259] border border-[#FC4C13]/30">
                      {platformTicketDetail.tenantName} ({platformTicketDetail.tenantCode})
                    </span>
                  )}
                </div>

                <div className="text-xs text-neutral-600 dark:text-neutral-400 font-medium">
                  Kategori: <strong className="text-neutral-950 dark:text-neutral-100">{platformTicketDetail?.category || '-'}</strong>
                </div>
              </div>

              <button
                onClick={() => setSelectedPlatformTicketId(null)}
                className="p-1.5 rounded-lg text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-[#262626] transition-colors cursor-pointer"
                title="Tutup Jendela"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal Body: 2-Column Split Layout */}
            <div className="flex-1 flex flex-col md:flex-row overflow-y-auto md:overflow-hidden">
              {loadingPlatformTicketDetail || !platformTicketDetail ? (
                <div className="flex-1 py-20 text-center text-neutral-600 dark:text-neutral-400 flex flex-col items-center justify-center gap-2">
                  <RefreshCw className="h-6 w-6 animate-spin text-[#FC4C13]" />
                  <span className="text-xs font-semibold">Memuat detail tiket platform...</span>
                </div>
              ) : (
                <>
                  {/* LEFT COLUMN: Informasi Tiket, Aksi Super Admin, & Riwayat Log Status */}
                  <div className="w-full md:w-[350px] lg:w-[370px] border-b md:border-b-0 md:border-r border-neutral-200 dark:border-neutral-800 flex flex-col md:overflow-y-auto p-4 sm:p-5 space-y-5 bg-white dark:bg-[#1D1D1D] flex-shrink-0">
                    {/* Section 1: Informasi Tiket */}
                    <div className="space-y-3">
                      <h4 className="text-xs font-bold text-[#FC4C13] dark:text-[#FF8259] uppercase tracking-wider pb-1.5 border-b border-neutral-200 dark:border-neutral-800">
                        Informasi Tiket
                      </h4>

                      <div>
                        <div className="text-[11px] font-medium text-neutral-600 dark:text-neutral-400">Pelapor</div>
                        <div className="text-sm font-bold text-neutral-950 dark:text-white mt-0.5">{platformTicketDetail.createdByName}</div>
                        <div className="text-xs text-[#FC4C13] dark:text-[#FF8259] font-semibold mt-0.5">
                          {platformTicketDetail.createdByRole} {platformTicketDetail.createdByPhone ? `• ${platformTicketDetail.createdByPhone}` : ''}
                        </div>
                      </div>

                      <div>
                        <div className="text-[11px] font-medium text-neutral-600 dark:text-neutral-400">Mitra ISP Pelapor</div>
                        <div className="text-xs font-bold text-neutral-950 dark:text-neutral-100 mt-0.5">
                          {platformTicketDetail.tenantName} ({platformTicketDetail.tenantCode})
                        </div>
                        <div className="text-[11px] text-neutral-600 dark:text-neutral-400 font-medium mt-0.5">
                          Paket Lisensi: <span className="font-bold text-[#FC4C13] dark:text-[#FF8259]">{platformTicketDetail.tenantPlanTier}</span>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3 pt-1">
                        <div>
                          <div className="text-[11px] font-medium text-neutral-600 dark:text-neutral-400">Kategori</div>
                          <div className="text-xs font-bold text-neutral-950 dark:text-neutral-100 mt-0.5">
                            {platformTicketDetail.category}
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] font-medium text-neutral-600 dark:text-neutral-400">Prioritas</div>
                          <div className={`text-xs font-bold mt-0.5 ${
                            platformTicketDetail.priority === TicketPriority.CRITICAL ? 'text-rose-600 dark:text-rose-400 font-extrabold' :
                            platformTicketDetail.priority === TicketPriority.HIGH ? 'text-amber-600 dark:text-amber-400' : 'text-neutral-950 dark:text-neutral-100'
                          }`}>
                            {platformTicketDetail.priority}
                          </div>
                        </div>
                      </div>

                      <div className="pt-1">
                        <div className="text-[11px] font-medium text-neutral-600 dark:text-neutral-400">Waktu Pelaporan</div>
                        <div className="text-[11px] text-neutral-600 dark:text-neutral-400 font-mono mt-0.5">
                          {formatDateTimeFull(platformTicketDetail.createdAt)}
                        </div>
                      </div>
                    </div>

                    {/* Section 2: Aksi Petugas / Super Admin (Matching Image 2 Style) */}
                    <div className="space-y-2.5 pt-2">
                      <h4 className="text-xs font-bold text-[#FC4C13] dark:text-[#FF8259] uppercase tracking-wider pb-1.5 border-b border-neutral-200 dark:border-neutral-800">
                        Aksi Super Admin
                      </h4>

                      {platformTicketDetail.status === TicketStatus.OPEN && (
                        <button
                          onClick={() =>
                            setPlatformStatusChangeModal({
                              targetStatus: TicketStatus.IN_PROGRESS,
                              notes: 'Tim Super Admin mulai menginvestigasi keluhan sistem.'
                            })
                          }
                          className="w-full py-2.5 px-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-xs transition cursor-pointer"
                        >
                          <Clock className="h-4 w-4" />
                          <span>Mulai Tangani (In Progress)</span>
                        </button>
                      )}

                      {platformTicketDetail.status === TicketStatus.IN_PROGRESS && (
                        <>
                          <button
                            onClick={() =>
                              setPlatformStatusChangeModal({
                                targetStatus: TicketStatus.RESOLVED,
                                notes: 'Kendala platform telah diperbaiki dan sistem berjalan normal.'
                              })
                            }
                            className="w-full py-2.5 px-3 rounded-xl bg-neutral-200 dark:bg-[#303030] hover:bg-neutral-100 dark:hover:bg-[#2A2A2A] text-neutral-950 dark:text-neutral-100 border border-neutral-200 dark:border-neutral-700 font-bold text-xs flex items-center justify-center gap-2 shadow-xs transition cursor-pointer"
                          >
                            <Lock className="h-4 w-4" />
                            <span>Tutup Permanen / Selesaikan Tiket</span>
                          </button>

                          <button
                            onClick={() =>
                              setPlatformStatusChangeModal({
                                targetStatus: TicketStatus.WAITING_RESPONSE,
                                notes: 'Meminta informasi tambahan dari mitra ISP.'
                              })
                            }
                            className="w-full py-2 px-3 rounded-xl bg-[#FC4C13]/10 hover:bg-neutral-100 dark:hover:bg-[#262626] text-[#FC4C13] dark:text-[#FF8259] font-bold text-xs border border-[#FC4C13]/30 flex items-center justify-center gap-2 transition cursor-pointer"
                          >
                            <MessageSquare className="h-4 w-4" />
                            <span>Tanya Staf ISP (Waiting Response)</span>
                          </button>
                        </>
                      )}

                      {platformTicketDetail.status === TicketStatus.WAITING_RESPONSE && (
                        <>
                          <button
                            onClick={() =>
                              setPlatformStatusChangeModal({
                                targetStatus: TicketStatus.RESOLVED,
                                notes: 'Mitra ISP mengonfirmasi kendala platform telah beres.'
                              })
                            }
                            className="w-full py-2.5 px-3 rounded-xl bg-neutral-200 dark:bg-[#303030] hover:bg-neutral-100 dark:hover:bg-[#2A2A2A] text-neutral-950 dark:text-neutral-100 border border-neutral-200 dark:border-neutral-700 font-bold text-xs flex items-center justify-center gap-2 shadow-xs transition cursor-pointer"
                          >
                            <Lock className="h-4 w-4" />
                            <span>Tutup Permanen / Selesaikan Tiket</span>
                          </button>

                          <button
                            onClick={() =>
                              setPlatformStatusChangeModal({
                                targetStatus: TicketStatus.IN_PROGRESS,
                                notes: 'Melanjutkan pengerjaan teknis perbaikan platform.'
                              })
                            }
                            className="w-full py-2 px-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 hover:bg-amber-500/15 text-amber-800 dark:text-amber-300 font-bold text-xs border border-amber-200 dark:border-amber-500/30 flex items-center justify-center gap-2 transition cursor-pointer"
                          >
                            <RefreshCw className="h-4 w-4" />
                            <span>Lanjut Penanganan (In Progress)</span>
                          </button>
                        </>
                      )}

                      {platformTicketDetail.status === TicketStatus.RESOLVED && (
                        <button
                          onClick={() =>
                            setPlatformStatusChangeModal({
                              targetStatus: TicketStatus.IN_PROGRESS,
                              notes: 'Membuka kembali tiket karena kendala berulang.'
                            })
                          }
                          className="w-full py-2.5 px-3 rounded-xl bg-white dark:bg-[#1D1D1D] hover:bg-neutral-100 dark:hover:bg-[#141414] text-[#FC4C13] dark:text-[#FF8259] font-bold text-xs border border-[#FC4C13]/50 flex items-center justify-center gap-2 transition cursor-pointer shadow-xs"
                        >
                          <RefreshCw className="h-4 w-4" />
                          <span>Pulihkan / Buka Kembali Tiket</span>
                        </button>
                      )}
                    </div>

                    {/* Section 3: Riwayat Log Status (Matching Image 2 Vertical Timeline) */}
                    <div className="space-y-3 pt-2">
                      <h4 className="text-xs font-bold text-[#FC4C13] dark:text-[#FF8259] uppercase tracking-wider pb-1.5 border-b border-neutral-200 dark:border-neutral-800">
                        Riwayat Log Status
                      </h4>

                      <div className="relative pl-5 space-y-4 before:absolute before:left-1.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-neutral-200 dark:before:bg-[#303030]">
                        {platformTicketDetail.history && platformTicketDetail.history.length > 0 ? (
                          platformTicketDetail.history.map((h, i) => {
                            const isResolved = h.newStatus === TicketStatus.RESOLVED;
                            const isInProgress = h.newStatus === TicketStatus.IN_PROGRESS;
                            const isWaiting = h.newStatus === TicketStatus.WAITING_RESPONSE;
                            const dotColor = isResolved
                              ? 'bg-emerald-600'
                              : isInProgress
                              ? 'bg-amber-500/100'
                              : isWaiting
                              ? 'bg-[#FC4C13]'
                              : 'bg-blue-600';
                            const label = isResolved
                              ? 'Selesai'
                              : isInProgress
                              ? 'In Progress'
                              : isWaiting
                              ? 'Menunggu Respon'
                              : 'Dikirim';

                            return (
                              <div key={h.id || i} className="relative text-xs">
                                <div className={`absolute -left-5 top-1 h-3 w-3 rounded-full ring-4 ring-white dark:ring-[#1D1D1D] ${dotColor}`} />
                                <div className="font-bold text-neutral-950 dark:text-neutral-100">{label}</div>
                                <div className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-0.5">
                                  {formatDateTimeFull(h.changedAt || h.createdAt)} • oleh {h.changedByName}
                                </div>
                                {h.notes && (
                                  <div className="text-xs text-neutral-800 dark:text-neutral-300 mt-1 italic">
                                    "{h.notes}"
                                  </div>
                                )}
                              </div>
                            );
                          })
                        ) : (
                          <div className="text-xs text-neutral-600 dark:text-neutral-400 italic">Belum ada riwayat tercatat.</div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* RIGHT COLUMN: Deskripsi Lengkap & Feed Percakapan */}
                  <div className="flex-1 flex flex-col bg-neutral-50 dark:bg-[#191919] overflow-hidden">
                    {/* 1. Box Deskripsi Lengkap (Matching Image 2) */}
                    <div className="m-4 sm:m-5 p-4 bg-white dark:bg-[#1D1D1D] rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-2xs space-y-2 flex-shrink-0">
                      <div className="flex items-center justify-between text-xs font-bold text-neutral-900 dark:text-neutral-200">
                        <div className="flex items-center gap-1.5">
                          <FileText className="h-4 w-4 text-neutral-600 dark:text-neutral-400" />
                          <span>Deskripsi Lengkap</span>
                        </div>
                        <span className="text-[11px] text-neutral-600 dark:text-neutral-400 font-mono font-normal">
                          {formatDateTimeFull(platformTicketDetail.createdAt)}
                        </span>
                      </div>
                      <div className="text-sm font-bold text-neutral-950 dark:text-white">{platformTicketDetail.title}</div>
                      <div className="text-xs sm:text-sm text-neutral-900 dark:text-neutral-200 whitespace-pre-line leading-relaxed">
                        {platformTicketDetail.description}
                      </div>
                      {platformTicketDetail.attachmentUrl && (
                        <div className="pt-2 border-t border-neutral-200 dark:border-neutral-800">
                          <a
                            href={platformTicketDetail.attachmentUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 text-xs text-[#FC4C13] dark:text-[#FF8259] hover:text-neutral-950 dark:hover:text-neutral-100 font-semibold underline"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            <span>Lihat Lampiran Screenshot Kendala</span>
                          </a>
                        </div>
                      )}
                    </div>

                    {/* 2. Message Thread (Matching Image 2) */}
                    <div className="flex-1 overflow-y-auto px-4 sm:px-5 space-y-3 pb-4">
                      {platformTicketDetail.messages && platformTicketDetail.messages.length > 0 ? (
                        platformTicketDetail.messages.map((m) => {
                          const isSuperAdmin = m.senderType === 'SUPER_ADMIN';

                          return (
                            <div
                              key={m.id}
                              className="bg-white dark:bg-[#1D1D1D] p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-2xs space-y-1.5"
                            >
                              <div className="flex items-center justify-between text-xs">
                                <div className="flex items-center gap-2">
                                  <User className="h-4 w-4 text-neutral-600 dark:text-neutral-400" />
                                  <span className="font-bold text-neutral-950 dark:text-white">{m.senderName}</span>
                                  <span
                                    className={`text-[10px] px-2 py-0.5 rounded font-bold ${
                                      isSuperAdmin ? 'bg-[#FC4C13]/15 text-[#FC4C13] dark:text-[#FF8259] border border-[#FC4C13]/30' : 'bg-neutral-100 dark:bg-[#262626] text-neutral-900 dark:text-neutral-200'
                                    }`}
                                  >
                                    {isSuperAdmin ? 'Super Administrator' : `Staf ISP (${platformTicketDetail.tenantCode})`}
                                  </span>
                                </div>
                                <span className="text-[11px] text-neutral-600 dark:text-neutral-400 font-mono">
                                  {formatDateTimeFull(m.createdAt)}
                                </span>
                              </div>
                              <p className="text-xs sm:text-sm text-neutral-900 dark:text-neutral-200 whitespace-pre-line leading-relaxed font-sans">
                                {m.message}
                              </p>
                              {m.attachmentUrl && (
                                <div className="pt-2 border-t border-neutral-200 dark:border-neutral-800">
                                  <a
                                    href={m.attachmentUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1.5 text-xs text-[#FC4C13] dark:text-[#FF8259] hover:text-neutral-950 dark:hover:text-neutral-100 font-semibold underline"
                                  >
                                    <ExternalLink className="h-3.5 w-3.5" />
                                    <span>Lihat Lampiran Foto</span>
                                  </a>
                                </div>
                              )}
                            </div>
                          );
                        })
                      ) : (
                        <div className="text-center py-10 text-xs text-neutral-600 dark:text-neutral-400 italic">
                          Belum ada pesan balasan. Tuliskan pesan di bawah ini untuk menghubungi staf ISP pelapor.
                        </div>
                      )}
                    </div>

                    {/* 3. Bottom Fixed Reply Bar (Matching Image 2) */}
                    <div className="p-3.5 sm:p-4 bg-white dark:bg-[#1D1D1D] border-t border-neutral-200 dark:border-neutral-800 flex flex-col gap-2.5 flex-shrink-0 shadow-xs">
                      {/* Action helpers row */}
                      <div className="flex items-center gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() => setShowAdminAttachmentInput(!showAdminAttachmentInput)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border text-xs font-semibold transition cursor-pointer ${
                            showAdminAttachmentInput
                              ? 'bg-[#FC4C13]/10 border-[#FC4C13]/50 text-[#FC4C13] dark:text-[#FF8259]'
                              : 'bg-neutral-50 dark:bg-[#141414] border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-[#262626]'
                          }`}
                        >
                          <Paperclip className="h-3.5 w-3.5" />
                          <span>Lampirkan Link Foto</span>
                        </button>
                      </div>

                      {/* Optional attachment URL input */}
                      {showAdminAttachmentInput && (
                        <input
                          type="url"
                          value={adminReplyAttachment}
                          onChange={(e) => setAdminReplyAttachment(e.target.value)}
                          placeholder="Masukkan URL screenshot atau bukti pendukung (cth: https://imgur.com/...)"
                          className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs text-neutral-950 dark:text-neutral-100 focus:bg-white dark:focus:bg-[#1D1D1D] focus:outline-none focus:border-[#FC4C13]"
                        />
                      )}

                      {/* Textarea & Send Button */}
                      <div className="flex gap-2.5 items-end">
                        <textarea
                          rows={2}
                          value={adminReplyMessage}
                          onChange={(e) => setAdminReplyMessage(e.target.value)}
                          placeholder="Tulis balasan resmi ke mitra ISP..."
                          className="flex-1 px-3.5 py-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs sm:text-sm text-neutral-950 dark:text-neutral-100 placeholder-slate-400 focus:bg-white dark:focus:bg-[#1D1D1D] focus:outline-none focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13] resize-none"
                        />
                        <button
                          disabled={!adminReplyMessage.trim() || adminReplyMutation.isPending}
                          onClick={() => {
                            if (platformTicketDetail) {
                              adminReplyMutation.mutate({
                                id: platformTicketDetail.id,
                                message: adminReplyMessage,
                                attachmentUrl: adminReplyAttachment || undefined
                              });
                              setAdminReplyMessage('');
                              setAdminReplyAttachment('');
                              setShowAdminAttachmentInput(false);
                            }
                          }}
                          className="px-5 py-2.5 bg-[#FC4C13] hover:bg-[#e0400d] disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow-xs flex items-center justify-center gap-2 transition cursor-pointer h-[42px]"
                        >
                          <Send className="h-3.5 w-3.5" />
                          <span>Kirim</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL CONFIRM STATUS TRANSITION (SUPER ADMIN) */}
      {platformStatusChangeModal && selectedPlatformTicketId &&
        createPortal(
          <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-slate-950/60 dark:bg-black/80 backdrop-blur-md overflow-y-auto">
            <div className="bg-white dark:bg-[#1D1D1D] rounded-2xl max-w-md w-full p-6 shadow-2xl border border-neutral-200 dark:border-neutral-800 space-y-4 my-auto animate-in fade-in zoom-in-95 duration-150">
              <h3 className="text-base font-bold text-neutral-950 dark:text-white">Konfirmasi Transisi Status FSM</h3>
              <p className="text-xs text-neutral-800 dark:text-neutral-300">
                Apakah Anda yakin ingin memindahkan status tiket ini menjadi{' '}
                <strong className="text-[#FC4C13] dark:text-[#FF8259]">{platformStatusChangeModal.targetStatus}</strong>?
              </p>
              <div>
                <label className="block text-xs font-semibold text-neutral-900 dark:text-neutral-200 mb-1">
                  Catatan Penanganan / Alasan (Akan dicatat di log):
                </label>
                <textarea
                  rows={3}
                  value={platformStatusChangeModal.notes}
                  onChange={(e) =>
                    setPlatformStatusChangeModal({
                      ...platformStatusChangeModal,
                      notes: e.target.value
                    })
                  }
                  className="w-full px-3 py-2 border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs text-neutral-950 dark:text-neutral-100 focus:outline-none focus:border-[#FC4C13]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPlatformStatusChangeModal(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-white hover:bg-neutral-50 dark:hover:bg-neutral-200 text-neutral-950 cursor-pointer transition-colors"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={updatePlatformTicketStatusMutation.isPending}
                  onClick={() => {
                    updatePlatformTicketStatusMutation.mutate(
                      {
                        id: selectedPlatformTicketId,
                        status: platformStatusChangeModal.targetStatus,
                        notes: platformStatusChangeModal.notes
                      },
                      {
                        onSuccess: () => setPlatformStatusChangeModal(null)
                      }
                    );
                  }}
                  className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-[#FC4C13] hover:bg-[#e0400d] disabled:opacity-50"
                >
                  {updatePlatformTicketStatusMutation.isPending ? 'Menyimpan...' : 'Konfirmasi Transisi'}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* MODAL 1: CREATE TENANT (PROVISIONING) */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 dark:bg-black/75 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white dark:bg-[#1D1D1D] rounded-2xl shadow-2xl max-w-xl w-full p-6 md:p-8 border border-neutral-200 dark:border-neutral-800 my-8">
            <div className="flex items-center justify-between pb-4 border-b border-neutral-200 dark:border-neutral-800">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-[#FC4C13]/15 border border-[#FC4C13]/30 flex items-center justify-center text-[#FC4C13]">
                  <Building2 className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-neutral-950 dark:text-white">Provisioning Mitra ISP Baru</h3>
                  <p className="text-xs text-neutral-600 dark:text-neutral-400">Daftarkan ISP baru ke dalam platform SaaS</p>
                </div>
              </div>
              <button
                onClick={() => setIsCreateModalOpen(false)}
                className="text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-neutral-200 p-1.5 rounded-lg"
              >
                ✕
              </button>
            </div>

            {createError && (
              <div className="mt-4 p-3 bg-rose-100 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 rounded-xl text-xs flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 flex-shrink-0" />
                <span>{createError}</span>
              </div>
            )}

            <form
              autoComplete="off"
              onSubmit={(e) => {
                e.preventDefault();
                createMutation.mutate(createForm);
              }}
              className="mt-4 space-y-4 text-xs"
            >
              {/* ISP Brand & Code */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1">
                    Nama Legal / Usaha ISP *
                  </label>
                  <input
                    type="text"
                    required
                    value={createForm.name}
                    onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                    placeholder="misal: PT Cepat Fiber Nusantara"
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1">
                    Kode Unik Tenant *
                  </label>
                  <input
                    type="text"
                    required
                    value={createForm.code}
                    onChange={(e) =>
                      setCreateForm({
                        ...createForm,
                        code: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '')
                      })
                    }
                    placeholder="misal: cepatnet"
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl font-mono text-xs focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13]"
                  />
                </div>
              </div>

              {/* Plan Tier & Quota Limits */}
              <div className="p-3.5 bg-neutral-50 dark:bg-[#222222] border border-neutral-200 dark:border-neutral-700 rounded-xl space-y-3">
                <div>
                  <label className="block font-bold text-neutral-950 dark:text-neutral-100 uppercase tracking-wider mb-1">
                    Paket Langganan SaaS *
                  </label>
                  <select
                    value={createForm.planTier}
                    onChange={(e) => handleCreatePlanChange(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-[#1D1D1D] border border-[#FC4C13]/50 rounded-xl text-xs font-semibold text-neutral-950 dark:text-white focus:ring-2 focus:ring-[#FC4C13]/30"
                  >
                    {plans && plans.length > 0 ? (
                      plans.map((p) => (
                        <option key={p.id} value={p.code}>
                          {p.billingModel === 'PER_SUBSCRIBER'
                            ? `${p.name} (Unlimited Pelanggan, ${p.maxStaff} Staf - ${formatRupiah(p.pricePerSubscriber || p.price)}/plg)`
                            : `${p.name} (${p.maxCustomers.toLocaleString('id-ID')} Pelanggan, ${p.maxStaff} Staf - ${formatRupiah(p.price)}${p.billingCycle === 'YEARLY' ? '/thn' : '/bln'})`}
                        </option>
                      ))
                    ) : (
                      <>
                        <option value={SaasPlanTier.STARTER}>STARTER (100 Pelanggan, 2 Staf - Rp 150k/bln)</option>
                        <option value={SaasPlanTier.BUSINESS}>BUSINESS (500 Pelanggan, 10 Staf - Rp 450k/bln)</option>
                        <option value={SaasPlanTier.PRO}>PRO ENTERPRISE (2000 Pelanggan, 30 Staf - Rp 1.2M/bln)</option>
                        <option value={SaasPlanTier.PER_SUBSCRIBER}>KERJA SAMA (Unlimited Plg, 3 Staf - Rp 2.000/plg)</option>
                      </>
                    )}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="flex items-center gap-1 font-bold text-neutral-950 dark:text-neutral-100 uppercase tracking-wider mb-1 text-[11px]">
                      <Lock className="h-3 w-3 text-[#FC4C13]" />
                      <span>Kuota Pelanggan (Terkunci)</span>
                    </label>
                    {createForm.billingModel === 'PER_SUBSCRIBER' ? (
                      <div className="w-full px-3 py-2 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 rounded-xl text-xs font-bold text-emerald-700 dark:text-emerald-300 select-none">
                        Unlimited (Per-Subscriber)
                      </div>
                    ) : (
                      <input
                        type="number"
                        readOnly
                        tabIndex={-1}
                        value={createForm.maxCustomers}
                        className="w-full px-3 py-2 bg-neutral-100 dark:bg-[#262626] border border-[#FC4C13]/30 rounded-xl text-xs font-mono font-bold text-neutral-950 dark:text-white cursor-not-allowed select-none shadow-inner"
                      />
                    )}
                    <span className="text-[10px] text-[#FC4C13] mt-0.5 block font-medium">
                      {createForm.billingModel === 'PER_SUBSCRIBER'
                        ? 'Tanpa batas pelanggan (Aktif + Isolir ditagih)'
                        : `Otomatis sesuai paket ${createForm.planTier}`}
                    </span>
                  </div>
                  <div>
                    <label className="flex items-center gap-1 font-bold text-neutral-950 dark:text-neutral-100 uppercase tracking-wider mb-1 text-[11px]">
                      {createForm.billingModel !== 'PER_SUBSCRIBER' && <Lock className="h-3 w-3 text-[#FC4C13]" />}
                      <span>
                        {createForm.billingModel === 'PER_SUBSCRIBER' ? 'Maks Akun Staf (Default 3)' : 'Kuota Akun Staf (Terkunci)'}
                      </span>
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={200}
                      readOnly={createForm.billingModel !== 'PER_SUBSCRIBER'}
                      tabIndex={createForm.billingModel !== 'PER_SUBSCRIBER' ? -1 : undefined}
                      value={createForm.maxStaff}
                      onChange={(e) =>
                        createForm.billingModel === 'PER_SUBSCRIBER' &&
                        setCreateForm({ ...createForm, maxStaff: Number(e.target.value) })
                      }
                      className={`w-full px-3 py-2 rounded-xl text-xs font-mono font-bold text-neutral-950 dark:text-white ${
                        createForm.billingModel === 'PER_SUBSCRIBER'
                          ? 'bg-white dark:bg-[#1D1D1D] border border-[#FC4C13]/50 focus:ring-2 focus:ring-[#FC4C13]/30'
                          : 'bg-neutral-100 dark:bg-[#262626] border border-[#FC4C13]/30 cursor-not-allowed select-none shadow-inner'
                      }`}
                    />
                    <span className="text-[10px] text-[#FC4C13] mt-0.5 block font-medium">
                      {createForm.billingModel === 'PER_SUBSCRIBER'
                        ? 'Dapat disesuaikan per mitra kerja sama'
                        : `Otomatis sesuai paket ${createForm.planTier}`}
                    </span>
                  </div>
                </div>

                {createForm.billingModel === 'PER_SUBSCRIBER' && (
                  <div className="grid grid-cols-2 gap-3 pt-2 border-t border-neutral-200 dark:border-neutral-700">
                    <div>
                      <label className="block font-bold text-neutral-950 dark:text-neutral-100 uppercase tracking-wider mb-1 text-[11px]">
                        Biaya Per Pelanggan (Rp/bln) *
                      </label>
                      <input
                        type="number"
                        required
                        min={1500}
                        step={100}
                        value={createForm.pricePerSubscriber}
                        onChange={(e) =>
                          setCreateForm({ ...createForm, pricePerSubscriber: Number(e.target.value) })
                        }
                        className="w-full px-3 py-2 bg-white dark:bg-[#1D1D1D] border border-violet-400/50 rounded-xl text-xs font-mono font-bold text-neutral-950 dark:text-white"
                      />
                      <span className="text-[10px] text-neutral-600 dark:text-neutral-400 mt-0.5 block">
                        Minimal Rp 1.500 · kelipatan Rp 100
                      </span>
                    </div>
                    <div>
                      <label className="block font-bold text-neutral-950 dark:text-neutral-100 uppercase tracking-wider mb-1 text-[11px]">
                        Tanggal Penagihan (Tgl 1–28) *
                      </label>
                      <input
                        type="number"
                        required
                        min={1}
                        max={28}
                        value={createForm.partnershipBillingDay}
                        onChange={(e) =>
                          setCreateForm({
                            ...createForm,
                            partnershipBillingDay: Math.min(28, Math.max(1, Number(e.target.value) || 1))
                          })
                        }
                        className="w-full px-3 py-2 bg-white dark:bg-[#1D1D1D] border border-violet-400/50 rounded-xl text-xs font-mono font-bold text-neutral-950 dark:text-white"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Owner Account Details */}
              <div className="border-t border-neutral-200 dark:border-neutral-800 pt-3 space-y-3">
                <div className="font-bold text-neutral-950 dark:text-neutral-100 text-xs flex items-center gap-1.5">
                  <Crown className="h-4 w-4 text-[#FC4C13]" />
                  <span>Akun Pemilik (Owner ISP)</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1">
                      Nama Lengkap Pemilik *
                    </label>
                    <input
                      type="text"
                      required
                      autoComplete="off"
                      value={createForm.ownerName}
                      onChange={(e) => setCreateForm({ ...createForm, ownerName: e.target.value })}
                      placeholder="misal: Budi Santoso"
                      className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13]"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1">
                      No. WhatsApp Pemilik *
                    </label>
                    <input
                      type="tel"
                      required
                      autoComplete="off"
                      value={createForm.phone}
                      onChange={(e) =>
                        setCreateForm({
                          ...createForm,
                          phone: e.target.value.replace(/[^0-9]/g, '').slice(0, 15)
                        })
                      }
                      placeholder="misal: 081234567890"
                      className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs font-mono focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1">
                      Email Login Pemilik *
                    </label>
                    <input
                      type="email"
                      required
                      autoComplete="off"
                      value={createForm.email}
                      onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                      placeholder="owner@isp.id"
                      className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13]"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1">
                      Password Login Awal *
                    </label>
                    <input
                      type="password"
                      required
                      autoComplete="new-password"
                      value={createForm.password}
                      onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                      placeholder="Masukkan kata sandi awal"
                      className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs font-mono focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13]"
                    />
                  </div>
                </div>
              </div>

              {/* Office Address */}
              <div>
                <label className="block font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1">
                  Alamat Kantor Operasional (Opsional)
                </label>
                <input
                  type="text"
                  value={createForm.address}
                  onChange={(e) => setCreateForm({ ...createForm, address: e.target.value })}
                  placeholder="Jl. Raya Fiber No. 12, Kota..."
                  className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-neutral-200 dark:border-neutral-800">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2 border border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-300 rounded-xl font-semibold hover:bg-neutral-100 dark:hover:bg-[#141414] transition cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="px-5 py-2 bg-[#FC4C13] hover:bg-[#e0400d] text-white rounded-xl font-bold transition flex items-center gap-2 shadow-md cursor-pointer disabled:opacity-50"
                >
                  {createMutation.isPending ? 'Memproses...' : 'Daftarkan & Buat Tenant'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: EDIT TENANT & UPGRADE QUOTAS */}
      {editingTenant && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 dark:bg-black/75 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white dark:bg-[#1D1D1D] rounded-2xl shadow-2xl max-w-xl w-full p-6 md:p-8 border border-neutral-200 dark:border-neutral-800 my-8">
            <div className="flex items-center justify-between pb-4 border-b border-neutral-200 dark:border-neutral-800">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-[#FC4C13]/15 border border-[#FC4C13]/30 flex items-center justify-center text-[#FC4C13]">
                  <Sliders className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-neutral-950 dark:text-white">
                    Edit Detail & Upgrade Kuota: {editingTenant.name}
                  </h3>
                  <p className="text-xs text-neutral-600 dark:text-neutral-400 font-mono">Tenant Code: {editingTenant.code}</p>
                </div>
              </div>
              <button
                onClick={() => setEditingTenant(null)}
                className="text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-neutral-200 p-1.5 rounded-lg"
              >
                ✕
              </button>
            </div>

            {editError && (
              <div className="mt-4 p-3 bg-rose-100 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 rounded-xl text-xs flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 flex-shrink-0" />
                <span>{editError}</span>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                updateMutation.mutate({ id: editingTenant.id, data: editForm });
              }}
              className="mt-4 space-y-4 text-xs"
            >
              {/* Tenant Name & Status */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1">
                    Nama Usaha ISP
                  </label>
                  <input
                    type="text"
                    required
                    value={editForm.name}
                    onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs"
                  />
                </div>
                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1">
                    Status Layanan
                  </label>
                  <select
                    value={editForm.status}
                    onChange={(e) => setEditForm({ ...editForm, status: e.target.value as TenantStatus })}
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs font-semibold"
                  >
                    <option value={TenantStatus.ACTIVE}>Aktif (ACTIVE)</option>
                    <option value={TenantStatus.PENDING_CONFIRMATION}>Menunggu Konfirmasi (PENDING_CONFIRMATION)</option>
                    <option value={TenantStatus.SUSPENDED}>Ditangguhkan (SUSPENDED)</option>
                  </select>
                </div>
              </div>

              {/* Quota Management & Plan Upgrade */}
              <div className="p-3.5 bg-neutral-50 dark:bg-[#222222] border border-neutral-200 dark:border-neutral-700 rounded-xl space-y-3">
                <div>
                  <label className="block font-bold text-neutral-950 dark:text-neutral-100 uppercase tracking-wider mb-1">
                    Tingkat Paket SaaS
                  </label>
                  <select
                    value={editForm.planTier}
                    onChange={(e) => {
                      const newTier = e.target.value;
                      const matched = plans.find((p) => p.code.toUpperCase() === newTier.toUpperCase());
                      const bm = String(
                        matched?.billingModel || (newTier.toUpperCase() === 'PER_SUBSCRIBER' ? 'PER_SUBSCRIBER' : 'FLAT')
                      ).toUpperCase();
                      setEditForm((prev) => ({
                        ...prev,
                        planTier: newTier,
                        billingModel: bm,
                        ...(matched
                          ? {
                              maxCustomers: bm === 'PER_SUBSCRIBER' ? 0 : matched.maxCustomers,
                              maxStaff: matched.maxStaff || (bm === 'PER_SUBSCRIBER' ? 3 : prev.maxStaff),
                              ...(bm === 'PER_SUBSCRIBER'
                                ? { pricePerSubscriber: matched.pricePerSubscriber || matched.price || 2000 }
                                : {})
                            }
                          : bm === 'PER_SUBSCRIBER'
                          ? { maxCustomers: 0, maxStaff: 3 }
                          : {})
                      }));
                    }}
                    className="w-full px-3 py-2 bg-white dark:bg-[#1D1D1D] border border-[#FC4C13]/50 rounded-xl text-xs font-semibold text-neutral-950 dark:text-white"
                  >
                    {plans && plans.length > 0 ? (
                      plans.map((p) => (
                        <option key={p.id} value={p.code}>
                          {p.name} ({p.code})
                        </option>
                      ))
                    ) : (
                      <>
                        <option value={SaasPlanTier.STARTER}>STARTER</option>
                        <option value={SaasPlanTier.BUSINESS}>BUSINESS</option>
                        <option value={SaasPlanTier.PRO}>PRO ENTERPRISE</option>
                        <option value={SaasPlanTier.PER_SUBSCRIBER}>KERJA SAMA (PER_SUBSCRIBER)</option>
                      </>
                    )}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-neutral-950 dark:text-neutral-100 uppercase tracking-wider mb-1">
                      Batas Maks Pelanggan
                    </label>
                    {editForm.billingModel === 'PER_SUBSCRIBER' ? (
                      <div className="w-full px-3 py-2 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 rounded-xl text-xs font-bold text-emerald-700 dark:text-emerald-300">
                        Unlimited (Per-Subscriber)
                      </div>
                    ) : (
                      <input
                        type="number"
                        required
                        min={10}
                        max={20000}
                        value={editForm.maxCustomers}
                        onChange={(e) =>
                          setEditForm({ ...editForm, maxCustomers: Number(e.target.value) })
                        }
                        className="w-full px-3 py-2 bg-white dark:bg-[#1D1D1D] border border-[#FC4C13]/50 rounded-xl text-xs font-mono font-bold"
                      />
                    )}
                  </div>
                  <div>
                    <label className="block font-bold text-neutral-950 dark:text-neutral-100 uppercase tracking-wider mb-1">
                      Batas Maks Staf
                    </label>
                    <input
                      type="number"
                      required
                      min={1}
                      max={200}
                      value={editForm.maxStaff}
                      onChange={(e) =>
                        setEditForm({ ...editForm, maxStaff: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 bg-white dark:bg-[#1D1D1D] border border-[#FC4C13]/50 rounded-xl text-xs font-mono font-bold"
                    />
                  </div>
                </div>

                {editForm.billingModel === 'PER_SUBSCRIBER' && (
                  <div className="grid grid-cols-2 gap-3 pt-2 border-t border-neutral-200 dark:border-neutral-700">
                    <div>
                      <label className="block font-bold text-neutral-950 dark:text-neutral-100 uppercase tracking-wider mb-1 text-[11px]">
                        Biaya Per Pelanggan (Rp/bln)
                      </label>
                      <input
                        type="number"
                        required
                        min={1500}
                        step={100}
                        value={editForm.pricePerSubscriber}
                        onChange={(e) =>
                          setEditForm({ ...editForm, pricePerSubscriber: Number(e.target.value) })
                        }
                        className="w-full px-3 py-2 bg-white dark:bg-[#1D1D1D] border border-violet-400/50 rounded-xl text-xs font-mono font-bold"
                      />
                      <span className="text-[10px] text-neutral-600 dark:text-neutral-400 mt-0.5 block">
                        Minimal Rp 1.500 · kelipatan Rp 100
                      </span>
                    </div>
                    <div>
                      <label className="block font-bold text-neutral-950 dark:text-neutral-100 uppercase tracking-wider mb-1 text-[11px]">
                        Tanggal Penagihan (Tgl 1–28)
                      </label>
                      <input
                        type="number"
                        required
                        min={1}
                        max={28}
                        value={editForm.partnershipBillingDay}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            partnershipBillingDay: Math.min(28, Math.max(1, Number(e.target.value) || 1))
                          })
                        }
                        className="w-full px-3 py-2 bg-white dark:bg-[#1D1D1D] border border-violet-400/50 rounded-xl text-xs font-mono font-bold"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Owner Edit */}
              <div className="border-t border-neutral-200 dark:border-neutral-800 pt-3 space-y-3">
                <div className="font-bold text-neutral-950 dark:text-neutral-100 text-xs">Penanggung Jawab / Pemilik</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1">
                      Nama Owner
                    </label>
                    <input
                      type="text"
                      value={editForm.ownerName}
                      onChange={(e) => setEditForm({ ...editForm, ownerName: e.target.value })}
                      className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1">
                      No. WhatsApp Owner
                    </label>
                    <input
                      type="tel"
                      value={editForm.ownerPhone}
                      onChange={(e) =>
                        setEditForm({
                          ...editForm,
                          ownerPhone: e.target.value.replace(/[^0-9]/g, '').slice(0, 15)
                        })
                      }
                      className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs font-mono"
                    />
                  </div>
                </div>

                {/* Reset Password */}
                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1">
                    Reset Password Owner (Biarkan kosong jika tidak diubah)
                  </label>
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={editForm.resetPassword}
                    onChange={(e) => setEditForm({ ...editForm, resetPassword: e.target.value })}
                    placeholder="Masukkan password baru minimal 6 karakter..."
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs font-mono"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-neutral-200 dark:border-neutral-800">
                <button
                  type="button"
                  onClick={() => setEditingTenant(null)}
                  className="px-4 py-2 border border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-300 rounded-xl font-semibold hover:bg-neutral-100 dark:hover:bg-[#141414] transition cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={updateMutation.isPending}
                  className="px-5 py-2 bg-[#FC4C13] hover:bg-[#e0400d] text-white rounded-xl font-bold transition flex items-center gap-2 shadow-md cursor-pointer disabled:opacity-50"
                >
                  {updateMutation.isPending ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: STATUS CHANGE CONFIRMATION (SUSPEND / ACTIVATE) */}
      {statusChangeTenant && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 dark:bg-black/75 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#1D1D1D] rounded-2xl shadow-2xl max-w-md w-full p-6 border border-neutral-200 dark:border-neutral-800">
            <div className="flex items-center gap-3 mb-4">
              <div
                className={`h-10 w-10 rounded-xl flex items-center justify-center ${
                  statusChangeTenant.newStatus === TenantStatus.SUSPENDED
                    ? 'bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300'
                    : 'bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                }`}
              >
                {statusChangeTenant.newStatus === TenantStatus.SUSPENDED ? (
                  <AlertTriangle className="h-5 w-5" />
                ) : (
                  <CheckCircle2 className="h-5 w-5" />
                )}
              </div>
              <div>
                <h3 className="font-bold text-neutral-950 dark:text-white text-base">
                  {statusChangeTenant.newStatus === TenantStatus.SUSPENDED
                    ? 'Tangguhkan ISP (Suspend)?'
                    : 'Aktifkan Kembali ISP?'}
                </h3>
                <p className="text-xs text-neutral-600 dark:text-neutral-400 font-mono">{statusChangeTenant.tenant.name}</p>
              </div>
            </div>

            <p className="text-xs text-neutral-800 dark:text-neutral-300 leading-relaxed mb-4">
              {statusChangeTenant.newStatus === TenantStatus.SUSPENDED
                ? 'Semua staf dan pelanggan dari ISP ini tidak akan dapat login ke dalam sistem hingga status diaktifkan kembali.'
                : 'Layanan ISP akan kembali normal dan seluruh pengguna dapat login kembali.'}
            </p>

            {statusChangeTenant.newStatus === TenantStatus.SUSPENDED && (
              <div className="mb-4">
                <label className="block text-xs font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1">
                  Alasan Penangguhan (Opsional)
                </label>
                <input
                  type="text"
                  value={suspendReason}
                  onChange={(e) => setSuspendReason(e.target.value)}
                  placeholder="misal: Menunggak pembayaran tagihan SaaS bulanan..."
                  className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs"
                />
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-neutral-200 dark:border-neutral-800 text-xs">
              <button
                type="button"
                onClick={() => setStatusChangeTenant(null)}
                className="px-4 py-2 border border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-300 rounded-xl font-semibold hover:bg-neutral-100 dark:hover:bg-[#141414] transition cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() =>
                  statusMutation.mutate({
                    id: statusChangeTenant.tenant.id,
                    status: statusChangeTenant.newStatus,
                    reason: suspendReason
                  })
                }
                disabled={statusMutation.isPending}
                className={`px-4 py-2 text-neutral-950 dark:text-white rounded-xl font-bold transition flex items-center gap-1.5 shadow-md cursor-pointer disabled:opacity-50 ${
                  statusChangeTenant.newStatus === TenantStatus.SUSPENDED
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-[#FC4C13] hover:bg-[#e0400d]'
                }`}
              >
                {statusMutation.isPending
                  ? 'Menyimpan...'
                  : statusChangeTenant.newStatus === TenantStatus.SUSPENDED
                  ? 'Ya, Tangguhkan'
                  : 'Ya, Aktifkan Kembali'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: CREATE SAAS PLAN */}
      {isCreatePlanModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 dark:bg-black/75 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white dark:bg-[#1D1D1D] rounded-2xl shadow-2xl max-w-xl w-full p-6 md:p-8 border border-neutral-200 dark:border-neutral-800 my-8">
            <div className="flex items-center justify-between pb-4 border-b border-neutral-200 dark:border-neutral-800">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-[#FC4C13]/15 border border-[#FC4C13]/30 flex items-center justify-center text-[#FC4C13]">
                  <Crown className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-neutral-950 dark:text-white">Tambah Skema Paket SaaS Baru</h3>
                  <p className="text-xs text-neutral-600 dark:text-neutral-400">Buat skema lisensi baru untuk mitra ISP pada platform</p>
                </div>
              </div>
              <button
                onClick={() => setIsCreatePlanModalOpen(false)}
                className="text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-neutral-200 p-1.5 rounded-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            {createPlanError && (
              <div className="mt-4 p-3 bg-rose-100 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 rounded-xl text-xs flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 flex-shrink-0" />
                <span>{createPlanError}</span>
              </div>
            )}

            <form
              autoComplete="off"
              onSubmit={(e) => {
                e.preventDefault();
                createPlanMutation.mutate(createPlanForm);
              }}
              className="mt-4 space-y-4 text-xs"
            >
              {/* Billing Model Selector */}
              <div className="p-3 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl">
                <label className="block font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1.5">
                  Model Penagihan Lisensi *
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setCreatePlanForm((prev) => ({
                        ...prev,
                        billingModel: 'FLAT',
                        isUnlimitedCustomers: false,
                        maxCustomers: prev.maxCustomers > 0 ? prev.maxCustomers : 250
                      }))
                    }
                    className={`px-3 py-2 rounded-lg text-xs font-semibold border text-left cursor-pointer transition ${
                      createPlanForm.billingModel !== 'PER_SUBSCRIBER'
                        ? 'bg-[#FC4C13]/10 border-[#FC4C13] text-[#FC4C13]'
                        : 'bg-white dark:bg-[#1D1D1D] border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300'
                    }`}
                  >
                    <div>Paket Tetap (Flat / Bulan)</div>
                    <div className="text-[10px] opacity-75 font-normal">Kuota user tetap, tagihan bulanan tetap</div>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setCreatePlanForm((prev) => ({
                        ...prev,
                        billingModel: 'PER_SUBSCRIBER',
                        isUnlimitedCustomers: true,
                        code: prev.code || 'PER_SUBSCRIBER',
                        name: prev.name || 'KERJA SAMA',
                        pricePerSubscriber: prev.pricePerSubscriber || 2000,
                        price: prev.pricePerSubscriber || 2000,
                        maxCustomers: 0,
                        maxStaff: 3,
                        description: 'Model Kerja Sama (Bayar Per Pelanggan)',
                        featuresText:
                          'Unlimited Pelanggan Aktif & Isolir\nMaksimal 3 Akun Staf (Default)\nTagihan Bulanan Sesuai Tanggal Kerja Sama\nPelanggan Nonaktif Tidak Dihitung'
                      }))
                    }
                    className={`px-3 py-2 rounded-lg text-xs font-semibold border text-left cursor-pointer transition ${
                      createPlanForm.billingModel === 'PER_SUBSCRIBER'
                        ? 'bg-violet-500/15 border-violet-500 text-violet-700 dark:text-violet-300'
                        : 'bg-white dark:bg-[#1D1D1D] border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300'
                    }`}
                  >
                    <div>Kerja Sama (Per-Subscriber)</div>
                    <div className="text-[10px] opacity-75 font-normal">Unlimited user · bayar per pelanggan aktif+isolir</div>
                  </button>
                </div>
              </div>

              {/* Code & Name */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1">
                    Kode Unik Paket *
                  </label>
                  <input
                    type="text"
                    required
                    value={createPlanForm.code}
                    onChange={(e) =>
                      setCreatePlanForm({
                        ...createPlanForm,
                        code: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '')
                      })
                    }
                    placeholder="misal: ULTRA / PER_SUBSCRIBER"
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl font-mono text-xs focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13]"
                  />
                  <span className="text-[10px] text-neutral-600 dark:text-neutral-400 mt-0.5 block">Hanya huruf besar, angka, strip</span>
                </div>
                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1">
                    Nama Paket *
                  </label>
                  <input
                    type="text"
                    required
                    value={createPlanForm.name}
                    onChange={(e) => setCreatePlanForm({ ...createPlanForm, name: e.target.value })}
                    placeholder="misal: Kerja Sama / Ultra Enterprise"
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13]"
                  />
                </div>
              </div>

              {/* Price & Description */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1">
                    {createPlanForm.billingModel === 'PER_SUBSCRIBER'
                      ? 'Tarif Per Pelanggan (Rp / bulan) *'
                      : 'Harga Langganan (Rp / bulan) *'}
                  </label>
                  <input
                    type="number"
                    required
                    min={createPlanForm.billingModel === 'PER_SUBSCRIBER' ? 1500 : 0}
                    step={createPlanForm.billingModel === 'PER_SUBSCRIBER' ? 100 : 10000}
                    value={
                      createPlanForm.billingModel === 'PER_SUBSCRIBER'
                        ? createPlanForm.pricePerSubscriber
                        : createPlanForm.price
                    }
                    onChange={(e) =>
                      createPlanForm.billingModel === 'PER_SUBSCRIBER'
                        ? setCreatePlanForm({ ...createPlanForm, pricePerSubscriber: Number(e.target.value) })
                        : setCreatePlanForm({ ...createPlanForm, price: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl font-mono text-xs focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13]"
                  />
                  <span className="text-[10px] text-neutral-600 dark:text-neutral-400 mt-0.5 block">
                    {createPlanForm.billingModel === 'PER_SUBSCRIBER'
                      ? `${formatRupiah(createPlanForm.pricePerSubscriber)} / pelanggan aktif+isolir / bulan`
                      : `${formatRupiah(createPlanForm.price)} / bulan`}
                  </span>
                </div>
                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1">
                    Deskripsi / Target Pengguna
                  </label>
                  <input
                    type="text"
                    value={createPlanForm.description}
                    onChange={(e) => setCreatePlanForm({ ...createPlanForm, description: e.target.value })}
                    placeholder="misal: Untuk ISP Skala Menengah"
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13]"
                  />
                </div>
              </div>

              {/* Quotas */}
              <div className="p-3.5 bg-neutral-50 dark:bg-[#222222] border border-neutral-200 dark:border-neutral-700 rounded-xl space-y-3">
                <div className="font-bold text-neutral-950 dark:text-neutral-100 text-xs flex items-center gap-1.5">
                  <Sliders className="h-4 w-4 text-[#FC4C13]" />
                  <span>Alokasi Batas Kuota Paket</span>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-neutral-950 dark:text-neutral-100 uppercase tracking-wider mb-1 text-[11px]">
                      Maks Pelanggan *
                    </label>
                    {createPlanForm.billingModel === 'PER_SUBSCRIBER' ? (
                      <div className="w-full px-3 py-2 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 rounded-xl text-xs font-bold text-emerald-700 dark:text-emerald-300">
                        Unlimited
                      </div>
                    ) : (
                      <input
                        type="number"
                        required
                        min={1}
                        value={createPlanForm.maxCustomers}
                        onChange={(e) =>
                          setCreatePlanForm({ ...createPlanForm, maxCustomers: Number(e.target.value) })
                        }
                        className="w-full px-3 py-2 bg-white dark:bg-[#1D1D1D] border border-[#FC4C13]/50 rounded-xl text-xs font-mono font-bold text-neutral-950 dark:text-white focus:ring-2 focus:ring-[#FC4C13]/30"
                      />
                    )}
                  </div>
                  <div>
                    <label className="block font-bold text-neutral-950 dark:text-neutral-100 uppercase tracking-wider mb-1 text-[11px]">
                      Maks Akun Staf *
                    </label>
                    <input
                      type="number"
                      required
                      min={1}
                      value={createPlanForm.maxStaff}
                      onChange={(e) =>
                        setCreatePlanForm({ ...createPlanForm, maxStaff: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 bg-white dark:bg-[#1D1D1D] border border-[#FC4C13]/50 rounded-xl text-xs font-mono font-bold text-neutral-950 dark:text-white focus:ring-2 focus:ring-[#FC4C13]/30"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-neutral-950 dark:text-neutral-100 uppercase tracking-wider mb-1 text-[11px]">
                      Maks Router
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={createPlanForm.maxRouters}
                      onChange={(e) =>
                        setCreatePlanForm({ ...createPlanForm, maxRouters: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 bg-white dark:bg-[#1D1D1D] border border-[#FC4C13]/50 rounded-xl text-xs font-mono font-bold text-neutral-950 dark:text-white focus:ring-2 focus:ring-[#FC4C13]/30"
                    />
                  </div>
                </div>
              </div>

              {/* Badge & Popular Toggle */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1">
                    Label Badge Khusus (Opsional)
                  </label>
                  <input
                    type="text"
                    value={createPlanForm.badgeText}
                    onChange={(e) => setCreatePlanForm({ ...createPlanForm, badgeText: e.target.value })}
                    placeholder="misal: PALING POPULER / BEST VALUE"
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs"
                  />
                </div>
                <div className="pt-4">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={createPlanForm.isPopular}
                      onChange={(e) => setCreatePlanForm({ ...createPlanForm, isPopular: e.target.checked })}
                      className="h-4 w-4 rounded text-[#FC4C13] focus:ring-[#FC4C13]/40 border-neutral-200 dark:border-neutral-700 cursor-pointer"
                    />
                    <span className="text-xs font-bold text-neutral-900 dark:text-neutral-200">Tandai sebagai Paket Populer</span>
                  </label>
                </div>
              </div>

              {/* Features List Textarea */}
              <div>
                <label className="block font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1">
                  Daftar Fitur Unggulan (1 baris per fitur)
                </label>
                <textarea
                  rows={4}
                  value={createPlanForm.featuresText}
                  onChange={(e) => setCreatePlanForm({ ...createPlanForm, featuresText: e.target.value })}
                  placeholder="Multi Router MikroTik & OLT&#10;Notifikasi WhatsApp Billing&#10;Laporan Keuangan Otomatis"
                  className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs font-sans leading-relaxed"
                />
                <span className="text-[10px] text-neutral-600 dark:text-neutral-400 mt-0.5 block">
                  Setiap baris akan otomatis ditampilkan dengan tanda centang di kartu paket.
                </span>
              </div>

              {/* Template QRIS Dinamis Paket SaaS */}
              <div className="p-3 rounded-xl bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 space-y-2">
                <label className="font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider flex items-center gap-1.5">
                  <QrCode className="h-3.5 w-3.5 text-[#FC4C13]" />
                  <span>Template QRIS Dinamis Paket (Opsional)</span>
                </label>
                <p className="text-[11px] text-neutral-600 dark:text-neutral-400">
                  Upload QRIS khusus nominal paket ini. Jika kosong, Owner akan diarahkan ke QRIS Statis metode pembayaran platform.
                </p>
                <div className="flex items-center gap-3">
                  {createPlanForm.qrisImageUrl && (
                    <div className="relative h-16 w-16 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white overflow-hidden flex-shrink-0">
                      <img src={createPlanForm.qrisImageUrl} alt="QR Dinamis Paket" className="h-full w-full object-contain" />
                      <button
                        type="button"
                        onClick={() => setCreatePlanForm({ ...createPlanForm, qrisImageUrl: '' })}
                        className="absolute top-0.5 right-0.5 bg-black/75 text-white rounded-full p-0.5 cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 bg-white dark:bg-[#222222] hover:bg-neutral-100 dark:hover:bg-[#2a2a2a] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs font-semibold cursor-pointer">
                    <Upload className="h-3.5 w-3.5 text-[#FC4C13]" />
                    <span>{uploadingCreatePlanQr ? 'Mengunggah...' : 'Upload QRIS Dinamis'}</span>
                    <input
                      type="file"
                      accept={UPLOAD_RULES.PACKAGE_QRIS.acceptAttr}
                      onChange={(e) => handleSaasQrUpload(e, 'createPlan')}
                      disabled={uploadingCreatePlanQr}
                      className="hidden"
                    />
                  </label>
                </div>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                  {UPLOAD_RULES.PACKAGE_QRIS.hintText}
                </p>
              </div>

              {/* Submit Buttons */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-neutral-200 dark:border-neutral-800">
                <button
                  type="button"
                  onClick={() => setIsCreatePlanModalOpen(false)}
                  className="px-4 py-2 border border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-300 rounded-xl font-semibold hover:bg-neutral-100 dark:hover:bg-[#141414] transition cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={createPlanMutation.isPending}
                  className="px-5 py-2 bg-[#FC4C13] hover:bg-[#e0400d] text-white rounded-xl font-bold transition flex items-center gap-2 shadow-md cursor-pointer disabled:opacity-50"
                >
                  {createPlanMutation.isPending ? 'Menyimpan...' : 'Simpan & Buat Paket SaaS'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 5: EDIT SAAS PLAN */}
      {editingPlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 dark:bg-black/75 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white dark:bg-[#1D1D1D] rounded-2xl shadow-2xl max-w-xl w-full p-6 md:p-8 border border-neutral-200 dark:border-neutral-800 my-8">
            <div className="flex items-center justify-between pb-4 border-b border-neutral-200 dark:border-neutral-800">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-[#FC4C13]/15 border border-[#FC4C13]/30 flex items-center justify-center text-[#FC4C13]">
                  <Edit3 className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-neutral-950 dark:text-white">
                    Edit Skema Paket: {editingPlan.name}
                  </h3>
                  <p className="text-xs text-neutral-600 dark:text-neutral-400 font-mono">
                    Kode: {editingPlan.code} • Digunakan oleh {editingPlan.tenantCount} ISP
                  </p>
                </div>
              </div>
              <button
                onClick={() => setEditingPlan(null)}
                className="text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-neutral-200 p-1.5 rounded-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            {editPlanError && (
              <div className="mt-4 p-3 bg-rose-100 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 rounded-xl text-xs flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 flex-shrink-0" />
                <span>{editPlanError}</span>
              </div>
            )}

            <form
              autoComplete="off"
              onSubmit={(e) => {
                e.preventDefault();
                updatePlanMutation.mutate({ id: editingPlan.id, data: editPlanForm });
              }}
              className="mt-4 space-y-4 text-xs"
            >
              {/* Name & Price */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1">
                    Nama Paket *
                  </label>
                  <input
                    type="text"
                    required
                    value={editPlanForm.name}
                    onChange={(e) => setEditPlanForm({ ...editPlanForm, name: e.target.value })}
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1">
                    {editPlanForm.billingModel === 'PER_SUBSCRIBER'
                      ? 'Tarif Per Pelanggan (Rp / bulan) *'
                      : 'Harga Langganan (Rp / bulan) *'}
                  </label>
                  <input
                    type="number"
                    required
                    min={editPlanForm.billingModel === 'PER_SUBSCRIBER' ? 1500 : 0}
                    step={editPlanForm.billingModel === 'PER_SUBSCRIBER' ? 100 : 10000}
                    value={
                      editPlanForm.billingModel === 'PER_SUBSCRIBER'
                        ? editPlanForm.pricePerSubscriber
                        : editPlanForm.price
                    }
                    onChange={(e) =>
                      editPlanForm.billingModel === 'PER_SUBSCRIBER'
                        ? setEditPlanForm({ ...editPlanForm, pricePerSubscriber: Number(e.target.value) })
                        : setEditPlanForm({ ...editPlanForm, price: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl font-mono text-xs focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13]"
                  />
                  <span className="text-[10px] text-neutral-600 dark:text-neutral-400 mt-0.5 block">
                    {editPlanForm.billingModel === 'PER_SUBSCRIBER'
                      ? `${formatRupiah(editPlanForm.pricePerSubscriber)} / pelanggan aktif+isolir / bulan`
                      : `${formatRupiah(editPlanForm.price)} / bulan`}
                  </span>
                </div>
              </div>

              {/* Target & Description */}
              <div>
                <label className="block font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1">
                  Deskripsi / Target Pengguna
                </label>
                <input
                  type="text"
                  value={editPlanForm.description}
                  onChange={(e) => setEditPlanForm({ ...editPlanForm, description: e.target.value })}
                  placeholder="misal: Untuk ISP Berkembang"
                  className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs"
                />
              </div>

              {/* Quotas */}
              <div className="p-3.5 bg-neutral-50 dark:bg-[#222222] border border-neutral-200 dark:border-neutral-700 rounded-xl space-y-3">
                <div className="font-bold text-neutral-950 dark:text-neutral-100 text-xs flex items-center gap-1.5">
                  <Sliders className="h-4 w-4 text-[#FC4C13]" />
                  <span>Alokasi Batas Kuota Paket</span>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-neutral-950 dark:text-neutral-100 uppercase tracking-wider mb-1 text-[11px]">
                      Maks Pelanggan *
                    </label>
                    {editPlanForm.billingModel === 'PER_SUBSCRIBER' ? (
                      <div className="w-full px-3 py-2 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 rounded-xl text-xs font-bold text-emerald-700 dark:text-emerald-300">
                        Unlimited
                      </div>
                    ) : (
                      <input
                        type="number"
                        required
                        min={1}
                        value={editPlanForm.maxCustomers}
                        onChange={(e) =>
                          setEditPlanForm({ ...editPlanForm, maxCustomers: Number(e.target.value) })
                        }
                        className="w-full px-3 py-2 bg-white dark:bg-[#1D1D1D] border border-[#FC4C13]/50 rounded-xl text-xs font-mono font-bold text-neutral-950 dark:text-white focus:ring-2 focus:ring-[#FC4C13]/30"
                      />
                    )}
                  </div>
                  <div>
                    <label className="block font-bold text-neutral-950 dark:text-neutral-100 uppercase tracking-wider mb-1 text-[11px]">
                      Maks Akun Staf *
                    </label>
                    <input
                      type="number"
                      required
                      min={1}
                      value={editPlanForm.maxStaff}
                      onChange={(e) =>
                        setEditPlanForm({ ...editPlanForm, maxStaff: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 bg-white dark:bg-[#1D1D1D] border border-[#FC4C13]/50 rounded-xl text-xs font-mono font-bold text-neutral-950 dark:text-white focus:ring-2 focus:ring-[#FC4C13]/30"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-neutral-950 dark:text-neutral-100 uppercase tracking-wider mb-1 text-[11px]">
                      Maks Router MikroTik
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={editPlanForm.maxRouters}
                      onChange={(e) =>
                        setEditPlanForm({ ...editPlanForm, maxRouters: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 bg-white dark:bg-[#1D1D1D] border border-[#FC4C13]/50 rounded-xl text-xs font-mono font-bold text-neutral-950 dark:text-white focus:ring-2 focus:ring-[#FC4C13]/30"
                    />
                  </div>
                </div>
              </div>

              {/* Badge & Popular Toggle */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1">
                    Label Badge Khusus (Opsional)
                  </label>
                  <input
                    type="text"
                    value={editPlanForm.badgeText}
                    onChange={(e) => setEditPlanForm({ ...editPlanForm, badgeText: e.target.value })}
                    placeholder="misal: PALING POPULER"
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs"
                  />
                </div>
                <div className="pt-4">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={editPlanForm.isPopular}
                      onChange={(e) => setEditPlanForm({ ...editPlanForm, isPopular: e.target.checked })}
                      className="h-4 w-4 rounded text-[#FC4C13] focus:ring-[#FC4C13]/40 border-neutral-200 dark:border-neutral-700 cursor-pointer"
                    />
                    <span className="text-xs font-bold text-neutral-900 dark:text-neutral-200">Tandai sebagai Paket Populer</span>
                  </label>
                </div>
              </div>

              {/* Features List Textarea */}
              <div>
                <label className="block font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1">
                  Daftar Fitur Unggulan (1 baris per fitur)
                </label>
                <textarea
                  rows={4}
                  value={editPlanForm.featuresText}
                  onChange={(e) => setEditPlanForm({ ...editPlanForm, featuresText: e.target.value })}
                  className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs font-sans leading-relaxed"
                />
              </div>

              {/* Template QRIS Dinamis Paket SaaS */}
              <div className="p-3 rounded-xl bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 space-y-2">
                <label className="font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider flex items-center gap-1.5">
                  <QrCode className="h-3.5 w-3.5 text-[#FC4C13]" />
                  <span>Template QRIS Dinamis Paket (Opsional)</span>
                </label>
                <p className="text-[11px] text-neutral-600 dark:text-neutral-400">
                  Upload QRIS khusus nominal paket ini. Jika kosong, Owner akan diarahkan ke QRIS Statis metode pembayaran platform.
                </p>
                <div className="flex items-center gap-3">
                  {editPlanForm.qrisImageUrl && (
                    <div className="relative h-16 w-16 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white overflow-hidden flex-shrink-0">
                      <img src={editPlanForm.qrisImageUrl} alt="QR Dinamis Paket" className="h-full w-full object-contain" />
                      <button
                        type="button"
                        onClick={() => setEditPlanForm({ ...editPlanForm, qrisImageUrl: '' })}
                        className="absolute top-0.5 right-0.5 bg-black/75 text-white rounded-full p-0.5 cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 bg-white dark:bg-[#222222] hover:bg-neutral-100 dark:hover:bg-[#2a2a2a] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs font-semibold cursor-pointer">
                    <Upload className="h-3.5 w-3.5 text-[#FC4C13]" />
                    <span>{uploadingEditPlanQr ? 'Mengunggah...' : 'Upload / Ganti QRIS Dinamis'}</span>
                    <input
                      type="file"
                      accept={UPLOAD_RULES.PACKAGE_QRIS.acceptAttr}
                      onChange={(e) => handleSaasQrUpload(e, 'editPlan')}
                      disabled={uploadingEditPlanQr}
                      className="hidden"
                    />
                  </label>
                </div>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                  {UPLOAD_RULES.PACKAGE_QRIS.hintText}
                </p>
              </div>

              {/* Submit Buttons */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-neutral-200 dark:border-neutral-800">
                <button
                  type="button"
                  onClick={() => setEditingPlan(null)}
                  className="px-4 py-2 border border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-300 rounded-xl font-semibold hover:bg-neutral-100 dark:hover:bg-[#141414] transition cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={updatePlanMutation.isPending}
                  className="px-5 py-2 bg-[#FC4C13] hover:bg-[#e0400d] text-white rounded-xl font-bold transition flex items-center gap-2 shadow-md cursor-pointer disabled:opacity-50"
                >
                  {updatePlanMutation.isPending ? 'Menyimpan...' : 'Simpan Perubahan Paket'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 6: CREATE SAAS INVOICE */}
      {isCreateInvoiceModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 dark:bg-black/75 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white dark:bg-[#1D1D1D] rounded-2xl shadow-2xl max-w-lg w-full p-6 md:p-8 border border-neutral-200 dark:border-neutral-800 my-8">
            <div className="flex items-center justify-between pb-4 border-b border-neutral-200 dark:border-neutral-800">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-emerald-100 dark:bg-emerald-500/15 flex items-center justify-center text-emerald-800 dark:text-emerald-300">
                  <Receipt className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-neutral-950 dark:text-white">Terbitkan Faktur Tagihan SaaS</h3>
                  <p className="text-xs text-neutral-600 dark:text-neutral-400">Kirimkan tagihan iuran lisensi langganan ke mitra ISP</p>
                </div>
              </div>
              <button
                onClick={() => setIsCreateInvoiceModalOpen(false)}
                className="text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-neutral-200 p-1.5 rounded-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            {createInvoiceError && (
              <div className="mt-4 p-3 bg-rose-100 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 rounded-xl text-xs flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 flex-shrink-0" />
                <span>{createInvoiceError}</span>
              </div>
            )}

            <form
              autoComplete="off"
              onSubmit={(e) => {
                e.preventDefault();
                createInvoiceMutation.mutate(createInvoiceForm);
              }}
              className="mt-4 space-y-4 text-xs"
            >
              {/* Tenant Selection */}
              <div>
                <label className="block font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1">
                  Pilih Mitra ISP *
                </label>
                <select
                  required
                  value={createInvoiceForm.tenantId}
                  onChange={async (e) => {
                    const selId = e.target.value;
                    const matchedTenant = tenantsData?.find((t) => t.id === selId);
                    const matchedPlan = plans.find((p) => p.code === matchedTenant?.planTier);
                    setManualInvoiceBreakdown(null);
                    setCreateInvoiceForm((prev) => ({
                      ...prev,
                      tenantId: selId,
                      planCode: matchedTenant?.planTier || prev.planCode,
                      amount: matchedPlan ? matchedPlan.price : prev.amount
                    }));
                    if (
                      matchedTenant &&
                      (matchedTenant.billingModel === 'PER_SUBSCRIBER' ||
                        String(matchedTenant.planTier) === 'PER_SUBSCRIBER')
                    ) {
                      try {
                        const prevRes = await api.get(`/superadmin/tenants/${selId}/per-subscriber-preview`, {
                          params: { planCode: matchedTenant.planTier }
                        });
                        const snap = prevRes.data?.data;
                        if (snap) {
                          setCreateInvoiceForm((prev) => ({ ...prev, amount: snap.amount }));
                          setManualInvoiceBreakdown(snap.breakdown);
                        }
                      } catch {
                        // ignore preview error
                      }
                    }
                  }}
                  className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs font-semibold text-neutral-950 dark:text-neutral-100 focus:ring-2 focus:ring-[#FC4C13]/30"
                >
                  <option value="" disabled>-- Pilih Mitra ISP --</option>
                  {tenantsData?.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.code}) - {t.planTier}
                    </option>
                  ))}
                </select>
                {manualInvoiceBreakdown && (
                  <div className="mt-2 p-2.5 rounded-lg bg-violet-50 dark:bg-violet-500/10 border border-violet-200 dark:border-violet-500/30 text-[11px] font-semibold text-violet-700 dark:text-violet-300">
                    Kalkulasi Per-Subscriber: {manualInvoiceBreakdown}
                  </div>
                )}
              </div>

              {/* Plan & Amount */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1">
                    Paket Lisensi SaaS *
                  </label>
                  <select
                    value={createInvoiceForm.planCode}
                    onChange={(e) => {
                      const selCode = e.target.value;
                      const matchedPlan = plans.find((p) => p.code === selCode);
                      setCreateInvoiceForm((prev) => ({
                        ...prev,
                        planCode: selCode,
                        amount: matchedPlan ? matchedPlan.price : prev.amount
                      }));
                    }}
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs font-semibold text-neutral-950 dark:text-neutral-100 focus:ring-2 focus:ring-[#FC4C13]/30"
                  >
                    {plans.map((p) => (
                      <option key={p.id} value={p.code}>
                        {p.name} ({formatRupiah(p.price)})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1">
                    Nominal Tagihan (Rp) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    required
                    value={createInvoiceForm.amount}
                    onChange={(e) => setCreateInvoiceForm({ ...createInvoiceForm, amount: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs font-mono font-bold text-neutral-950 dark:text-white focus:ring-2 focus:ring-[#FC4C13]/30"
                  />
                </div>
              </div>

              {/* Period & Due Date */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1">
                    Periode Tagihan (YYYY-MM) *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="2026-11"
                    pattern="[0-9]{4}-[0-9]{2}"
                    value={createInvoiceForm.period}
                    onChange={(e) => setCreateInvoiceForm({ ...createInvoiceForm, period: e.target.value })}
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1">
                    Batas Jatuh Tempo *
                  </label>
                  <input
                    type="date"
                    required
                    value={createInvoiceForm.dueDate}
                    onChange={(e) => setCreateInvoiceForm({ ...createInvoiceForm, dueDate: e.target.value })}
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs font-mono"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-neutral-200 dark:border-neutral-800">
                <button
                  type="button"
                  onClick={() => setIsCreateInvoiceModalOpen(false)}
                  className="px-4 py-2 border border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-300 rounded-xl font-semibold hover:bg-neutral-100 dark:hover:bg-[#141414] transition cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={createInvoiceMutation.isPending || !createInvoiceForm.tenantId}
                  className="px-5 py-2 bg-[#FC4C13] hover:bg-[#e0400d] text-white rounded-xl font-bold transition flex items-center gap-2 shadow-md cursor-pointer disabled:opacity-50"
                >
                  {createInvoiceMutation.isPending ? 'Menerbitkan...' : 'Terbitkan Faktur'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 7: VIEW PAYMENT PROOF & VERIFICATION */}
      {viewingProofInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 dark:bg-black/75 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white dark:bg-[#1D1D1D] rounded-2xl shadow-2xl max-w-xl w-full p-6 md:p-8 border border-neutral-200 dark:border-neutral-800 my-8">
            <div className="flex items-center justify-between pb-4 border-b border-neutral-200 dark:border-neutral-800">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-sky-100 dark:bg-sky-500/15 flex items-center justify-center text-sky-800 dark:text-sky-300">
                  <Eye className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-neutral-950 dark:text-white">Verifikasi Bukti Transfer Pembayaran</h3>
                  <p className="text-xs text-neutral-600 dark:text-neutral-400">
                    Faktur: <span className="font-mono font-bold text-neutral-950 dark:text-neutral-100">{viewingProofInvoice.invoiceNumber}</span> ({viewingProofInvoice.tenantName})
                  </p>
                </div>
              </div>
              <button
                onClick={() => setViewingProofInvoice(null)}
                className="text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-neutral-200 p-1.5 rounded-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs">
              {/* Summary Pill */}
              <div className="p-3.5 bg-neutral-50 dark:bg-[#141414] rounded-xl border border-neutral-200 dark:border-neutral-800 space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[11px] text-neutral-600 dark:text-neutral-400 uppercase font-semibold">Nominal Tagihan</span>
                    <div className="text-base font-extrabold text-neutral-950 dark:text-white">
                      {formatRupiah(viewingProofInvoice.amount)}
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-[11px] text-neutral-600 dark:text-neutral-400 uppercase font-semibold">Status Saat Ini</span>
                    <div>{getInvoiceStatusBadge(viewingProofInvoice.status)}</div>
                  </div>
                </div>
                {viewingProofInvoice.billingBreakdown && (
                  <div className="pt-2 border-t border-neutral-200 dark:border-neutral-800 text-[11px] font-medium text-violet-700 dark:text-violet-300">
                    Rincian Tagihan: {viewingProofInvoice.billingBreakdown}
                  </div>
                )}
              </div>

              {/* Bank & Notes */}
              {(viewingProofInvoice.paymentMethodName || viewingProofInvoice.paymentNotes) && (
                <div className="p-3 bg-neutral-50 dark:bg-[#222222] rounded-xl border border-neutral-200 dark:border-neutral-800 text-neutral-950 dark:text-white space-y-1">
                  {viewingProofInvoice.paymentMethodName && (
                    <div className="font-bold flex items-center gap-1.5">
                      <CreditCard className="h-3.5 w-3.5 text-[#FC4C13] dark:text-[#FF8259]" />
                      <span>Metode Tujuan: {viewingProofInvoice.paymentMethodName}</span>
                    </div>
                  )}
                  {viewingProofInvoice.paymentNotes && (
                    <div className="text-[11px] text-[#FC4C13] dark:text-[#FF8259]">
                      Catatan Mitra: &ldquo;{viewingProofInvoice.paymentNotes}&rdquo;
                    </div>
                  )}
                </div>
              )}

              {/* Payment Proof Image Preview */}
              <div className="space-y-1.5">
                <span className="block font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider">
                  Foto / Tangkapan Layar Bukti Transfer:
                </span>
                <div className="border border-neutral-200 dark:border-neutral-800 rounded-xl overflow-hidden bg-neutral-50 dark:bg-[#141414] flex items-center justify-center max-h-96">
                  {viewingProofInvoice.paymentProofUrl ? (
                    <a
                      href={viewingProofInvoice.paymentProofUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="group relative flex items-center justify-center w-full"
                    >
                      <img
                        src={viewingProofInvoice.paymentProofUrl}
                        alt="Bukti Transfer"
                        className="max-h-96 w-auto object-contain transition group-hover:opacity-90"
                      />
                      <div className="absolute bottom-3 right-3 px-3 py-1.5 bg-slate-900/50 dark:bg-black/75 text-white text-[11px] font-bold rounded-lg flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition shadow">
                        <ExternalLink className="h-3 w-3" />
                        <span>Buka Ukuran Penuh</span>
                      </div>
                    </a>
                  ) : (
                    <div className="py-12 text-neutral-600 dark:text-neutral-400">Tidak ada bukti gambar</div>
                  )}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-between gap-3 pt-4 border-t border-neutral-200 dark:border-neutral-800">
                <button
                  type="button"
                  onClick={() => setViewingProofInvoice(null)}
                  className="px-4 py-2 border border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-300 rounded-xl font-semibold hover:bg-neutral-100 dark:hover:bg-[#141414] transition cursor-pointer"
                >
                  Tutup
                </button>
                {viewingProofInvoice.status !== 'PAID' && (
                  <button
                    type="button"
                    onClick={() => {
                      confirmPaymentMutation.mutate(viewingProofInvoice.id);
                    }}
                    disabled={confirmPaymentMutation.isPending}
                    className="px-5 py-2 bg-[#FC4C13] hover:bg-[#e0400d] text-white rounded-xl font-bold transition flex items-center gap-2 shadow-md cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>{confirmPaymentMutation.isPending ? 'Mengonfirmasi...' : 'Konfirmasi Lunas & Aktifkan Tenant'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 8: CREATE OR EDIT PLATFORM PAYMENT METHOD */}
      {isPaymentMethodModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 dark:bg-black/75 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white dark:bg-[#1D1D1D] rounded-2xl shadow-2xl max-w-lg w-full p-6 md:p-8 border border-neutral-200 dark:border-neutral-800 my-8">
            <div className="flex items-center justify-between pb-4 border-b border-neutral-200 dark:border-neutral-800">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-[#FC4C13]/15 border border-[#FC4C13]/30 flex items-center justify-center text-[#FC4C13]">
                  <CreditCard className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-neutral-950 dark:text-white">
                    {editingPaymentMethod ? 'Edit Rekening Pembayaran Platform' : 'Tambah Rekening Pembayaran Platform'}
                  </h3>
                  <p className="text-xs text-neutral-600 dark:text-neutral-400">Kanal transfer resmi untuk pembayaran tagihan SaaS</p>
                </div>
              </div>
              <button
                onClick={() => setIsPaymentMethodModalOpen(false)}
                className="text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-neutral-200 p-1.5 rounded-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            {paymentMethodError && (
              <div className="mt-4 p-3 bg-rose-100 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 rounded-xl text-xs flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 flex-shrink-0" />
                <span>{paymentMethodError}</span>
              </div>
            )}

            <form
              autoComplete="off"
              onSubmit={(e) => {
                e.preventDefault();
                if (
                  (paymentMethodForm.type === 'QRIS' || paymentMethodForm.type === 'QRIS_STATIC') &&
                  !paymentMethodForm.qrImageUrl.trim()
                ) {
                  setPaymentMethodError(
                    'Gambar QRIS Statis wajib diunggah sebagai backup metode pembayaran QRIS.'
                  );
                  return;
                }
                setPaymentMethodError(null);
                if (editingPaymentMethod) {
                  updatePaymentMethodMutation.mutate({
                    id: editingPaymentMethod.id,
                    data: paymentMethodForm
                  });
                } else {
                  createPaymentMethodMutation.mutate(paymentMethodForm);
                }
              }}
              className="mt-4 space-y-4 text-xs"
            >
              {/* Code & Name */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1">
                    Kode Unik Rekening *
                  </label>
                  <input
                    type="text"
                    required
                    disabled={!!editingPaymentMethod}
                    value={paymentMethodForm.code}
                    onChange={(e) =>
                      setPaymentMethodForm({
                        ...paymentMethodForm,
                        code: e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, '')
                      })
                    }
                    placeholder="misal: BCA, MANDIRI, QRIS"
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs font-mono uppercase focus:ring-2 focus:ring-[#FC4C13]/30 disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1">
                    Tipe Metode Pembayaran *
                  </label>
                  <select
                    value={paymentMethodForm.type}
                    onChange={(e) => setPaymentMethodForm({ ...paymentMethodForm, type: e.target.value })}
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-[#FC4C13]/30"
                  >
                    <option value="BANK_TRANSFER">Transfer Bank</option>
                    <option value="QRIS">QRIS Dinamis / Statis</option>
                    <option value="EWALLET">E-Wallet (OVO / GoPay / DANA)</option>
                  </select>
                </div>
              </div>

              {/* Name */}
              <div>
                <label className="block font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1">
                  Nama Bank / Saluran Pembayaran *
                </label>
                <input
                  type="text"
                  required
                  value={paymentMethodForm.name}
                  onChange={(e) => setPaymentMethodForm({ ...paymentMethodForm, name: e.target.value })}
                  placeholder="misal: Bank Central Asia (BCA)"
                  className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs focus:ring-2 focus:ring-[#FC4C13]/30"
                />
              </div>

              {/* Account Number & Account Name */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1">
                    {paymentMethodForm.type === 'QRIS' ? 'NMID / ID Merchant (Opsional)' : 'Nomor Rekening / ID Akun *'}
                  </label>
                  <input
                    type="text"
                    required={paymentMethodForm.type !== 'QRIS'}
                    value={paymentMethodForm.accountNumber}
                    onChange={(e) => setPaymentMethodForm({ ...paymentMethodForm, accountNumber: e.target.value })}
                    placeholder={paymentMethodForm.type === 'QRIS' ? 'misal: ID10200300400 (opsional)' : 'misal: 8735123456'}
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs font-mono focus:ring-2 focus:ring-[#FC4C13]/30"
                  />
                </div>
                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1">
                    Atas Nama Pemilik (A.n) *
                  </label>
                  <input
                    type="text"
                    required
                    value={paymentMethodForm.accountName}
                    onChange={(e) => setPaymentMethodForm({ ...paymentMethodForm, accountName: e.target.value })}
                    placeholder="misal: PT Neko Billing Indonesia"
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs focus:ring-2 focus:ring-[#FC4C13]/30"
                  />
                </div>
              </div>

              {/* QR Image Upload + Optional URL (Wajib untuk QRIS Statis Backup) */}
              <div className="p-3 rounded-xl bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 space-y-2.5">
                <label className="font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider flex items-center gap-1.5">
                  <QrCode className="h-3.5 w-3.5 text-[#FC4C13]" />
                  <span>
                    Upload Gambar QRIS Statis{' '}
                    {paymentMethodForm.type === 'QRIS' ? '(Wajib / Backup Paket) *' : '(Opsional)'}
                  </span>
                </label>

                <div className="flex items-center gap-3">
                  {paymentMethodForm.qrImageUrl && (
                    <div className="relative h-16 w-16 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white overflow-hidden flex-shrink-0">
                      <img src={paymentMethodForm.qrImageUrl} alt="QR Preview" className="h-full w-full object-contain" />
                      <button
                        type="button"
                        onClick={() => setPaymentMethodForm({ ...paymentMethodForm, qrImageUrl: '' })}
                        className="absolute top-0.5 right-0.5 bg-black/75 text-white rounded-full p-0.5 cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 bg-white dark:bg-[#222222] hover:bg-neutral-100 dark:hover:bg-[#2a2a2a] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs font-semibold cursor-pointer">
                    <Upload className="h-3.5 w-3.5 text-[#FC4C13]" />
                    <span>{uploadingMethodQr ? 'Mengunggah ke Cloudinary...' : 'Pilih File Gambar QRIS'}</span>
                    <input
                      type="file"
                      accept={UPLOAD_RULES.PAYMENT_METHOD_QRIS.acceptAttr}
                      onChange={(e) => handleSaasQrUpload(e, 'method')}
                      disabled={uploadingMethodQr}
                      className="hidden"
                    />
                  </label>
                </div>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                  {UPLOAD_RULES.PAYMENT_METHOD_QRIS.hintText}
                </p>

                <input
                  type="text"
                  value={paymentMethodForm.qrImageUrl}
                  onChange={(e) => setPaymentMethodForm({ ...paymentMethodForm, qrImageUrl: e.target.value })}
                  placeholder="Atau tempel URL gambar QRIS secara manual (https://...)"
                  className="w-full px-3 py-2 bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs focus:ring-2 focus:ring-[#FC4C13]/30"
                />
              </div>

              {/* Instructions */}
              <div>
                <label className="block font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1">
                  Petunjuk Pembayaran (Opsional)
                </label>
                <textarea
                  rows={2}
                  value={paymentMethodForm.instructions}
                  onChange={(e) => setPaymentMethodForm({ ...paymentMethodForm, instructions: e.target.value })}
                  placeholder="misal: Harap transfer tepat sesuai nominal dan sertakan kode invoice pada berita transfer."
                  className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs"
                />
              </div>

              {/* Active Toggle & Sort Order */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center pt-2">
                <div>
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={paymentMethodForm.isActive}
                      onChange={(e) => setPaymentMethodForm({ ...paymentMethodForm, isActive: e.target.checked })}
                      className="h-4 w-4 rounded text-[#FC4C13] focus:ring-[#FC4C13]/40 border-neutral-200 dark:border-neutral-700 cursor-pointer"
                    />
                    <span className="text-xs font-bold text-neutral-900 dark:text-neutral-200">Aktifkan Metode Ini</span>
                  </label>
                </div>
                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1">
                    Urutan Tampilan
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={paymentMethodForm.sortOrder}
                    onChange={(e) => setPaymentMethodForm({ ...paymentMethodForm, sortOrder: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs font-mono"
                  />
                </div>
              </div>

              {/* Submit Buttons */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-neutral-200 dark:border-neutral-800">
                <button
                  type="button"
                  onClick={() => setIsPaymentMethodModalOpen(false)}
                  className="px-4 py-2 border border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-300 rounded-xl font-semibold hover:bg-neutral-100 dark:hover:bg-[#141414] transition cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={createPaymentMethodMutation.isPending || updatePaymentMethodMutation.isPending}
                  className="px-5 py-2 bg-[#FC4C13] hover:bg-[#e0400d] text-white rounded-xl font-bold transition flex items-center gap-2 shadow-md cursor-pointer disabled:opacity-50"
                >
                  {createPaymentMethodMutation.isPending || updatePaymentMethodMutation.isPending
                    ? 'Menyimpan...'
                    : editingPaymentMethod
                    ? 'Simpan Perubahan'
                    : 'Tambah Rekening'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: CREATE / EDIT PLATFORM BROADCAST */}
      {isBroadcastModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 dark:bg-black/75 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white dark:bg-[#1D1D1D] rounded-2xl shadow-2xl max-w-2xl w-full p-6 md:p-8 border border-neutral-200 dark:border-neutral-800 my-8">
            <div className="flex items-center justify-between pb-4 border-b border-neutral-200 dark:border-neutral-800">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-amber-100 dark:bg-amber-500/15 flex items-center justify-center text-amber-800 dark:text-amber-300">
                  <Megaphone className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-neutral-950 dark:text-white">
                    {editingBroadcast ? 'Edit Pengumuman Platform' : 'Buat Broadcast Pengumuman Baru'}
                  </h3>
                  <p className="text-xs text-neutral-600 dark:text-neutral-400">
                    Siarkan informasi penting dan teknis ke seluruh atau target mitra ISP
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsBroadcastModalOpen(false)}
                className="text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-neutral-200 p-1.5 rounded-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            {broadcastError && (
              <div className="mt-4 p-3 bg-rose-100 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 rounded-xl text-xs flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 flex-shrink-0" />
                <span>{broadcastError}</span>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (editingBroadcast) {
                  updateBroadcastMutation.mutate({ id: editingBroadcast.id, payload: broadcastForm });
                } else {
                  createBroadcastMutation.mutate(broadcastForm);
                }
              }}
              className="mt-6 space-y-4"
            >
              {/* Judul Pengumuman */}
              <div>
                <label className="block text-xs font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1">
                  Judul Pengumuman *
                </label>
                <input
                  type="text"
                  required
                  value={broadcastForm.title}
                  onChange={(e) => setBroadcastForm({ ...broadcastForm, title: e.target.value })}
                  placeholder="misal: Pemeliharaan Database Server & Pembaruan Sistem NekoBill"
                  className="w-full px-3.5 py-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs sm:text-sm font-semibold focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                />
              </div>

              {/* Kategori, Prioritas & Tampilan */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1">
                    Kategori *
                  </label>
                  <select
                    value={broadcastForm.category}
                    onChange={(e) => setBroadcastForm({ ...broadcastForm, category: e.target.value as any })}
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs font-medium focus:ring-2 focus:ring-amber-500/20"
                  >
                    <option value="INFO">Informasi Biasa</option>
                    <option value="MAINTENANCE">Pemeliharaan (Maintenance)</option>
                    <option value="UPDATE">Update Fitur Baru</option>
                    <option value="WARNING">Peringatan</option>
                    <option value="CRITICAL">Kritis / Darurat</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1">
                    Prioritas *
                  </label>
                  <select
                    value={broadcastForm.priority}
                    onChange={(e) => setBroadcastForm({ ...broadcastForm, priority: e.target.value as any })}
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs font-medium focus:ring-2 focus:ring-amber-500/20"
                  >
                    <option value="NORMAL">Normal</option>
                    <option value="HIGH">Tinggi (High)</option>
                    <option value="URGENT">Sangat Mendesak (Urgent)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1">
                    Tampilan *
                  </label>
                  <select
                    value={broadcastForm.displayMode}
                    onChange={(e) => setBroadcastForm({ ...broadcastForm, displayMode: e.target.value as any })}
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs font-medium focus:ring-2 focus:ring-amber-500/20"
                  >
                    <option value="NORMAL">Daftar Lonceng Notifikasi</option>
                    <option value="BANNER">Pita Banner di Bagian Atas</option>
                    <option value="POPUP">Modal Pop-up Saat Login</option>
                  </select>
                </div>
              </div>

              {/* Target Penerima */}
              <div className="p-3.5 bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 rounded-xl space-y-3">
                <div className="font-bold text-amber-900 dark:text-amber-200 text-xs flex items-center gap-1.5">
                  <Radio className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                  <span>Target Penerima Pengumuman</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1">
                      Jenis Target
                    </label>
                    <select
                      value={broadcastForm.targetType}
                      onChange={(e) => setBroadcastForm({ ...broadcastForm, targetType: e.target.value as any })}
                      className="w-full px-3 py-2 bg-white dark:bg-[#1D1D1D] border border-amber-200 dark:border-amber-500/30 rounded-xl text-xs font-medium"
                    >
                      <option value="ALL_ISPS">Semua Mitra ISP</option>
                      <option value="PLAN_TIER">Berdasarkan Paket Lisensi</option>
                      <option value="SPECIFIC_TENANT">Spesifik 1 Tenant ISP</option>
                    </select>
                  </div>

                  {broadcastForm.targetType === 'PLAN_TIER' && (
                    <div>
                      <label className="block text-xs font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1">
                        Pilih Paket Lisensi
                      </label>
                      <select
                        value={broadcastForm.targetPlanTier}
                        onChange={(e) => setBroadcastForm({ ...broadcastForm, targetPlanTier: e.target.value })}
                        className="w-full px-3 py-2 bg-white dark:bg-[#1D1D1D] border border-amber-200 dark:border-amber-500/30 rounded-xl text-xs font-medium"
                      >
                        <option value="STARTER">STARTER</option>
                        <option value="BUSINESS">BUSINESS</option>
                        <option value="PRO">PRO ENTERPRISE</option>
                      </select>
                    </div>
                  )}

                  {broadcastForm.targetType === 'SPECIFIC_TENANT' && (
                    <div>
                      <label className="block text-xs font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1">
                        Pilih Mitra ISP
                      </label>
                      <select
                        value={broadcastForm.targetTenantId}
                        onChange={(e) => setBroadcastForm({ ...broadcastForm, targetTenantId: e.target.value })}
                        className="w-full px-3 py-2 bg-white dark:bg-[#1D1D1D] border border-amber-200 dark:border-amber-500/30 rounded-xl text-xs font-medium"
                      >
                        <option value="">-- Pilih Mitra ISP --</option>
                        {tenantsData?.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name} ({t.code})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              </div>

              {/* Status & Expiry */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1">
                    Status Pengumuman
                  </label>
                  <select
                    value={broadcastForm.status}
                    onChange={(e) => setBroadcastForm({ ...broadcastForm, status: e.target.value as any })}
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs font-medium"
                  >
                    <option value="PUBLISHED">Tayang Langsung (Published)</option>
                    <option value="DRAFT">Simpan Konsep (Draft)</option>
                    <option value="ARCHIVED">Arsipkan</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1">
                    Tanggal Kedaluwarsa (Opsional)
                  </label>
                  <input
                    type="datetime-local"
                    value={broadcastForm.expiresAt}
                    onChange={(e) => setBroadcastForm({ ...broadcastForm, expiresAt: e.target.value })}
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs font-medium"
                  />
                </div>
              </div>

              {/* Isi Konten */}
              <div>
                <label className="block text-xs font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1">
                  Isi Pesan Pengumuman *
                </label>
                <textarea
                  required
                  rows={5}
                  value={broadcastForm.content}
                  onChange={(e) => setBroadcastForm({ ...broadcastForm, content: e.target.value })}
                  placeholder="Tuliskan rincian pengumuman, panduan, atau jadwal pemeliharaan..."
                  className="w-full px-3.5 py-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs sm:text-sm font-sans focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 leading-relaxed"
                />
              </div>

              {/* Live Preview Box */}
              {broadcastForm.title && (
                <div className="p-3 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl">
                  <div className="text-[11px] font-bold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider mb-1">
                    Pratinjau Tampilan Pengumuman:
                  </div>
                  <div className="bg-white dark:bg-[#1D1D1D] p-3.5 rounded-lg border border-neutral-200 dark:border-neutral-800 text-xs space-y-1.5 shadow-xs">
                    <div className="font-bold text-neutral-950 dark:text-white text-sm flex items-center gap-2">
                      <Megaphone className="h-4 w-4 text-amber-500" />
                      <span>{broadcastForm.title}</span>
                    </div>
                    <div className="text-neutral-800 dark:text-neutral-300 whitespace-pre-line text-xs leading-relaxed">
                      {broadcastForm.content || '(Belum ada isi pesan)'}
                    </div>
                  </div>
                </div>
              )}

              {/* Actions */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-neutral-200 dark:border-neutral-800">
                <button
                  type="button"
                  onClick={() => setIsBroadcastModalOpen(false)}
                  className="px-4 py-2 border border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-300 rounded-xl font-semibold text-xs sm:text-sm hover:bg-neutral-100 dark:hover:bg-[#141414] transition cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={createBroadcastMutation.isPending || updateBroadcastMutation.isPending}
                  className="px-5 py-2 bg-[#FC4C13] hover:bg-[#e0400d] text-white rounded-xl font-bold text-xs sm:text-sm shadow-md transition disabled:opacity-50 cursor-pointer flex items-center gap-2"
                >
                  <Send className="h-4 w-4" />
                  <span>
                    {createBroadcastMutation.isPending || updateBroadcastMutation.isPending
                      ? 'Menyimpan...'
                      : editingBroadcast
                      ? 'Simpan Perubahan'
                      : 'Publikasikan Sekarang'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: TENANT DEEP DETAIL & ANALYTICS */}
      {detailTenantId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 dark:bg-black/80 backdrop-blur-xs overflow-y-auto"
          onClick={() => setDetailTenantId(null)}
        >
          <div
            className="bg-white dark:bg-[#1D1D1D] rounded-2xl shadow-2xl max-w-5xl w-full border border-neutral-200 dark:border-neutral-800 my-auto max-h-[92vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-3 bg-neutral-50/70 dark:bg-[#161616]">
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-11 w-11 rounded-xl bg-[#FC4C13]/15 border border-[#FC4C13]/30 flex items-center justify-center text-[#FC4C13] font-bold text-sm flex-shrink-0">
                  {tenantDetail?.profile.code ? tenantDetail.profile.code.slice(0, 2).toUpperCase() : 'ISP'}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-base sm:text-lg font-bold text-neutral-950 dark:text-white truncate">
                      {tenantDetail?.profile.name || 'Memuat Detail Mitra...'}
                    </h3>
                    {tenantDetail?.profile.planTier && getPlanBadge(tenantDetail.profile.planTier)}
                    {tenantDetail?.profile.status && getStatusBadge(tenantDetail.profile.status)}
                  </div>
                  <div className="text-xs text-neutral-600 dark:text-neutral-400 flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-0.5">
                    <span className="font-mono">Kode: {tenantDetail?.profile.code || '-'}</span>
                    {tenantDetail?.profile.createdAt && (
                      <span>
                        Bergabung: {new Date(tenantDetail.profile.createdAt).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric'
                        })}
                      </span>
                    )}
                    {tenantDetail?.profile.lastLoginAt && (
                      <span>
                        Login Terakhir:{' '}
                        {new Date(tenantDetail.profile.lastLoginAt).toLocaleString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {tenantDetail && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        const matched = tenantsData?.find((x) => x.id === tenantDetail.profile.id);
                        if (matched) {
                          setDetailTenantId(null);
                          openEditModal(matched);
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#262626] hover:bg-neutral-100 dark:hover:bg-[#333] border border-neutral-200 dark:border-neutral-700 text-xs font-semibold text-neutral-900 dark:text-neutral-100 flex items-center gap-1.5 cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5 text-sky-500" />
                      <span>Edit Kuota</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => impersonateMutation.mutate(tenantDetail.profile.id)}
                      disabled={impersonateMutation.isPending}
                      className="px-3 py-1.5 rounded-lg bg-[#FC4C13] hover:bg-[#e0400d] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>Masuk Panel ISP</span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => refetchTenantDetail()}
                  title="Segarkan Detail"
                  className="p-2 rounded-lg bg-white dark:bg-[#262626] hover:bg-neutral-100 dark:hover:bg-[#333] border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isTenantDetailLoading ? 'animate-spin' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={() => setDetailTenantId(null)}
                  className="p-1.5 rounded-lg text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white font-bold cursor-pointer"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="p-5 sm:p-6 overflow-y-auto space-y-5 text-xs">
              {isTenantDetailLoading || !tenantDetail ? (
                <div className="py-16 text-center text-neutral-600 dark:text-neutral-400">
                  Memuat analisis lengkap & profil tenant...
                </div>
              ) : (
                <>
                  {/* 1. Identity & Licensing Strip */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="p-4 rounded-xl bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 space-y-1.5">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-400">
                        Profil Pemilik & Kontak ISP
                      </div>
                      <div className="font-bold text-neutral-950 dark:text-white text-sm">
                        {tenantDetail.profile.owner?.name || 'Owner belum terdata'}
                      </div>
                      <div className="text-neutral-700 dark:text-neutral-300 flex items-center gap-1.5">
                        <Mail className="h-3.5 w-3.5 text-neutral-500" />
                        <span>{tenantDetail.profile.owner?.email || tenantDetail.profile.email}</span>
                      </div>
                      <div className="text-neutral-700 dark:text-neutral-300 flex items-center gap-1.5">
                        <Phone className="h-3.5 w-3.5 text-neutral-500" />
                        <span>{tenantDetail.profile.owner?.phone || tenantDetail.profile.phone}</span>
                      </div>
                      {tenantDetail.profile.address && (
                        <div className="text-neutral-600 dark:text-neutral-400 flex items-start gap-1.5 pt-0.5">
                          <MapPin className="h-3.5 w-3.5 text-neutral-500 mt-0.5 flex-shrink-0" />
                          <span>{tenantDetail.profile.address}</span>
                        </div>
                      )}
                    </div>

                    <div className="p-4 rounded-xl bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 space-y-1.5">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-400">
                        Skema Lisensi & Estimasi Tagihan SaaS
                      </div>
                      <div className="text-lg font-extrabold text-[#FC4C13] tabular-nums">
                        {formatRupiah(tenantDetail.profile.estimatedSaasBill)}
                        <span className="text-[11px] font-normal text-neutral-600 dark:text-neutral-400"> / bulan</span>
                      </div>
                      <div className="text-neutral-700 dark:text-neutral-300">
                        Model:{' '}
                        <strong>
                          {tenantDetail.profile.billingModel === 'PER_SUBSCRIBER'
                            ? 'Kerja Sama (Per-Pelanggan)'
                            : 'Flat Paket Bulanan'}
                        </strong>
                      </div>
                      {tenantDetail.profile.billingModel === 'PER_SUBSCRIBER' ? (
                        <div className="text-[11px] text-violet-700 dark:text-violet-300 font-semibold">
                          {tenantDetail.customerAnalytics.billableCustomers} Tertagih (Aktif + Isolir) ×{' '}
                          {formatRupiah(tenantDetail.profile.pricePerSubscriber)} · Tagih Tgl{' '}
                          {tenantDetail.profile.partnershipBillingDay}
                        </div>
                      ) : (
                        <div className="text-[11px] text-neutral-600 dark:text-neutral-400">
                          Kuota: {tenantDetail.customerAnalytics.activeCustomers} / {tenantDetail.profile.maxCustomers} Pelanggan
                        </div>
                      )}
                      <div className="text-[11px] text-neutral-600 dark:text-neutral-400">
                        Kuota Staf: {tenantDetail.staff.activeCount} / {tenantDetail.staff.maxStaff} Akun
                      </div>
                    </div>

                    <div className="p-4 rounded-xl bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 space-y-1.5">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-400">
                        Performa Keuangan ISP ({tenantDetail.financialAnalytics.currentBillingPeriod})
                      </div>
                      <div className="text-lg font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
                        {formatRupiah(tenantDetail.financialAnalytics.estimatedIspMrr)}
                        <span className="text-[11px] font-normal text-neutral-600 dark:text-neutral-400"> Est. MRR ISP</span>
                      </div>
                      <div className="flex items-center justify-between text-neutral-700 dark:text-neutral-300">
                        <span>Collection Rate Bulan Ini:</span>
                        <span className="font-bold">{tenantDetail.financialAnalytics.collectionRatePercent}%</span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-neutral-200 dark:bg-[#262626] overflow-hidden">
                        <div
                          className="h-full bg-emerald-500 rounded-full"
                          style={{ width: `${Math.min(tenantDetail.financialAnalytics.collectionRatePercent, 100)}%` }}
                        />
                      </div>
                      <div className="text-[11px] text-neutral-600 dark:text-neutral-400 flex items-center justify-between pt-0.5 tabular-nums">
                        <span>Masuk: {formatRupiah(tenantDetail.financialAnalytics.collectedThisMonth)}</span>
                        <span>ARPU: {formatRupiah(tenantDetail.financialAnalytics.arpu)}</span>
                      </div>
                    </div>
                  </div>

                  {/* 2. Customer Analytics & Monthly Growth Trend */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                    <div className="lg:col-span-5 p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#161616] space-y-3">
                      <div className="font-bold text-neutral-950 dark:text-white flex items-center justify-between">
                        <span className="flex items-center gap-1.5">
                          <Users className="h-4 w-4 text-[#FC4C13]" />
                          <span>Status & Mutasi Pelanggan</span>
                        </span>
                        <span className="text-[11px] font-semibold text-neutral-500">
                          Total: {tenantDetail.customerAnalytics.totalCustomers}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20">
                          <div className="text-[10px] text-emerald-700 dark:text-emerald-300 font-semibold uppercase">Aktif</div>
                          <div className="text-lg font-extrabold text-emerald-800 dark:text-emerald-200 tabular-nums">
                            {tenantDetail.customerAnalytics.activeCustomers}
                          </div>
                        </div>
                        <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20">
                          <div className="text-[10px] text-amber-700 dark:text-amber-300 font-semibold uppercase">
                            Isolir ({tenantDetail.customerAnalytics.isolatedRatePercent}%)
                          </div>
                          <div className="text-lg font-extrabold text-amber-800 dark:text-amber-200 tabular-nums">
                            {tenantDetail.customerAnalytics.isolatedCustomers}
                          </div>
                        </div>
                        <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20">
                          <div className="text-[10px] text-rose-700 dark:text-rose-300 font-semibold uppercase">Nonaktif</div>
                          <div className="text-lg font-extrabold text-rose-800 dark:text-rose-200 tabular-nums">
                            {tenantDetail.customerAnalytics.terminatedCustomers}
                          </div>
                        </div>
                        <div className="p-2.5 rounded-lg bg-sky-50 dark:bg-sky-500/10 border border-sky-200 dark:border-sky-500/20">
                          <div className="text-[10px] text-sky-700 dark:text-sky-300 font-semibold uppercase">Prospek/Pasang</div>
                          <div className="text-lg font-extrabold text-sky-800 dark:text-sky-200 tabular-nums">
                            {tenantDetail.customerAnalytics.pipelineCustomers}
                          </div>
                        </div>
                      </div>
                      <div className="pt-2 border-t border-neutral-200 dark:border-neutral-800 flex items-center justify-between text-[11px] tabular-nums">
                        <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                          Bulan ini: +{tenantDetail.customerAnalytics.newThisMonth} Baru
                        </span>
                        <span className="text-rose-600 dark:text-rose-400 font-bold">
                          -{tenantDetail.customerAnalytics.terminatedThisMonth} Nonaktif
                        </span>
                        <span className="font-bold text-neutral-950 dark:text-white">
                          Net: {tenantDetail.customerAnalytics.netGrowthThisMonth >= 0 ? `+${tenantDetail.customerAnalytics.netGrowthThisMonth}` : tenantDetail.customerAnalytics.netGrowthThisMonth}
                        </span>
                      </div>
                    </div>

                    {/* 6-Month Growth Trend */}
                    <div className="lg:col-span-7 p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#161616] space-y-3">
                      <div className="font-bold text-neutral-950 dark:text-white flex items-center justify-between">
                        <span className="flex items-center gap-1.5">
                          <TrendingUp className="h-4 w-4 text-[#FC4C13]" />
                          <span>Tren Pertumbuhan 6 Bulan Terakhir</span>
                        </span>
                        <div className="flex items-center gap-3 text-[10px]">
                          <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                            <span className="h-2 w-2 rounded-full bg-emerald-500 inline-block" /> Baru
                          </span>
                          <span className="flex items-center gap-1 text-rose-600 dark:text-rose-400 font-semibold">
                            <span className="h-2 w-2 rounded-full bg-rose-500 inline-block" /> Nonaktif
                          </span>
                        </div>
                      </div>
                      <div className="grid grid-cols-6 gap-2 items-end h-28 pt-2">
                        {(() => {
                          const maxVal = Math.max(
                            1,
                            ...tenantDetail.customerAnalytics.monthlyTrend.flatMap((m) => [m.newCount, m.terminatedCount])
                          );
                          return tenantDetail.customerAnalytics.monthlyTrend.map((m) => (
                            <div key={m.period} className="flex flex-col items-center gap-1 h-full justify-end">
                              <div className="flex items-end gap-1 h-20 w-full justify-center">
                                <div
                                  className="w-3 bg-emerald-500 rounded-t transition-all"
                                  style={{ height: `${Math.max(4, Math.round((m.newCount / maxVal) * 100))}%` }}
                                  title={`Pendaftar Baru: ${m.newCount}`}
                                />
                                <div
                                  className="w-3 bg-rose-500 rounded-t transition-all"
                                  style={{ height: `${Math.max(4, Math.round((m.terminatedCount / maxVal) * 100))}%` }}
                                  title={`Nonaktif: ${m.terminatedCount}`}
                                />
                              </div>
                              <span className="text-[10px] font-mono text-neutral-600 dark:text-neutral-400">
                                {m.period.slice(5)}
                              </span>
                            </div>
                          ));
                        })()}
                      </div>
                      {/* Network Infrastructure Mini-Bar */}
                      <div className="pt-2 border-t border-neutral-200 dark:border-neutral-800 grid grid-cols-4 gap-2 text-[11px]">
                        <div>
                          <span className="text-neutral-500 block">Wilayah / ODC</span>
                          <strong className="text-neutral-950 dark:text-white">
                            {tenantDetail.infrastructure.regionsCount} Wil / {tenantDetail.infrastructure.odcsCount} ODC
                          </strong>
                        </div>
                        <div>
                          <span className="text-neutral-500 block">ODP / Port</span>
                          <strong className="text-neutral-950 dark:text-white">
                            {tenantDetail.infrastructure.odpsCount} ODP ({tenantDetail.infrastructure.usedPorts}/{tenantDetail.infrastructure.totalPorts})
                          </strong>
                        </div>
                        <div>
                          <span className="text-neutral-500 block">Utilisasi Port</span>
                          <strong className="text-neutral-950 dark:text-white">
                            {tenantDetail.infrastructure.portUtilizationPercent}% Terpakai
                          </strong>
                        </div>
                        <div>
                          <span className="text-neutral-500 block">Tiket Terbuka</span>
                          <strong className="text-neutral-950 dark:text-white">
                            {tenantDetail.infrastructure.openSupportTickets} Tiket
                          </strong>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 3. Service Packages & Staff Members */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#161616] space-y-2.5">
                      <div className="font-bold text-neutral-950 dark:text-white flex items-center gap-1.5">
                        <Package className="h-4 w-4 text-[#FC4C13]" />
                        <span>Paket Layanan ISP ({tenantDetail.packages.length})</span>
                      </div>
                      {tenantDetail.packages.length > 0 ? (
                        <div className="divide-y divide-neutral-200 dark:divide-neutral-800 max-h-44 overflow-y-auto">
                          {tenantDetail.packages.map((pkg) => (
                            <div key={pkg.id} className="py-2 flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <div className="font-semibold text-neutral-950 dark:text-white truncate">{pkg.name}</div>
                                <div className="text-[11px] text-neutral-600 dark:text-neutral-400">
                                  {pkg.speedMbps} Mbps · {formatRupiah(pkg.monthlyFee)}/bln
                                </div>
                              </div>
                              <span className="px-2 py-0.5 rounded-full bg-neutral-100 dark:bg-[#262626] font-bold text-[11px] text-neutral-900 dark:text-neutral-100 flex-shrink-0">
                                {pkg.subscriberCount} Plg
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="text-neutral-500 py-4 text-center">Belum ada paket layanan dibuat tenant.</div>
                      )}
                    </div>

                    <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#161616] space-y-2.5">
                      <div className="font-bold text-neutral-950 dark:text-white flex items-center justify-between">
                        <span className="flex items-center gap-1.5">
                          <ShieldCheck className="h-4 w-4 text-[#FC4C13]" />
                          <span>Tim Staf Terdaftar</span>
                        </span>
                        <span className="text-[11px] text-neutral-500">
                          {tenantDetail.staff.activeCount} / {tenantDetail.staff.maxStaff} Slot
                        </span>
                      </div>
                      {tenantDetail.staff.members.length > 0 ? (
                        <div className="divide-y divide-neutral-200 dark:divide-neutral-800 max-h-44 overflow-y-auto">
                          {tenantDetail.staff.members.map((s) => (
                            <div key={s.id} className="py-2 flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <div className="font-semibold text-neutral-950 dark:text-white truncate">{s.fullName}</div>
                                <div className="text-[11px] text-neutral-600 dark:text-neutral-400 truncate">{s.email}</div>
                              </div>
                              <span className="px-2 py-0.5 rounded bg-sky-50 dark:bg-sky-500/10 text-sky-800 dark:text-sky-300 border border-sky-200 dark:border-sky-500/30 text-[10px] font-bold flex-shrink-0">
                                {s.subRole || s.role}
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="text-neutral-500 py-4 text-center">Hanya akun Owner (belum ada staf tambahan).</div>
                      )}
                    </div>
                  </div>

                  {/* 4. Recent SaaS Invoices & Activity Logs */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#161616] space-y-2.5">
                      <div className="font-bold text-neutral-950 dark:text-white flex items-center gap-1.5">
                        <Receipt className="h-4 w-4 text-[#FC4C13]" />
                        <span>Riwayat Tagihan SaaS Terakhir</span>
                      </div>
                      {tenantDetail.saasInvoices.length > 0 ? (
                        <div className="divide-y divide-neutral-200 dark:divide-neutral-800 max-h-44 overflow-y-auto">
                          {tenantDetail.saasInvoices.map((inv) => (
                            <div key={inv.id} className="py-2 flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <div className="font-mono font-bold text-neutral-950 dark:text-white">{inv.invoiceNumber}</div>
                                <div className="text-[11px] text-neutral-600 dark:text-neutral-400 truncate">
                                  {inv.period} {inv.billingBreakdown ? `· ${inv.billingBreakdown}` : ''}
                                </div>
                              </div>
                              <div className="text-right flex-shrink-0">
                                <div className="font-bold text-neutral-950 dark:text-white">{formatRupiah(inv.amount)}</div>
                                <div className="text-[10px]">{getInvoiceStatusBadge(inv.status)}</div>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="text-neutral-500 py-4 text-center">Belum ada riwayat faktur SaaS.</div>
                      )}
                    </div>

                    <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#161616] space-y-2.5">
                      <div className="font-bold text-neutral-950 dark:text-white flex items-center gap-1.5">
                        <HistoryIcon className="h-4 w-4 text-[#FC4C13]" />
                        <span>Aktivitas Terbaru Tenant</span>
                      </div>
                      {tenantDetail.recentActivities.length > 0 ? (
                        <div className="divide-y divide-neutral-200 dark:divide-neutral-800 max-h-44 overflow-y-auto">
                          {tenantDetail.recentActivities.map((act) => (
                            <div key={act.id} className="py-2 flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <div className="font-semibold text-neutral-950 dark:text-white truncate">
                                  [{act.action}] {act.entity}
                                </div>
                                <div className="text-[11px] text-neutral-600 dark:text-neutral-400 truncate">
                                  {act.actorName} ({act.actorRole})
                                </div>
                              </div>
                              <span className="text-[10px] font-mono text-neutral-500 flex-shrink-0">
                                {new Date(act.createdAt).toLocaleString('id-ID', {
                                  day: '2-digit',
                                  month: 'short',
                                  hour: '2-digit',
                                  minute: '2-digit'
                                })}
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="text-neutral-500 py-4 text-center">Belum ada log aktivitas tercatat.</div>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
