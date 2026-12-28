import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import {
  Search,
  UserPlus,
  ShieldAlert,
  CheckCircle2,
  XCircle,
  Phone,
  MapPin,
  Wifi,
  Pencil,
  Save,
  Clock,
  Network,
  Router,
  Trash2,
  AlertCircle,
  Layers,
  User,
  Package,
  Lock,
  Eye,
  EyeOff,
  Download,
  ChevronLeft,
  ChevronRight,
  MessageCircle,
  ExternalLink,
  Copy,
  Check,
  Receipt,
  CreditCard,
  RotateCcw,
  X,
  Mail
} from 'lucide-react';
import { CustomerStatus, ServiceType } from '@isp/shared';
import { useAuth } from '../../contexts/AuthContext';

const formatWaNumber = (phone?: string | null): string => {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits;
};

const csvEscape = (value: unknown): string => {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

export const CustomerListPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { staffUser } = useAuth();
  const isOwner = staffUser?.role === 'OWNER' || staffUser?.role === 'SUPER_ADMIN';
  const canRevealPppoe =
    isOwner || (staffUser?.role === 'STAFF' && staffUser?.subRole === 'TECHNICIAN');

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<string>('');
  const [selectedPackageId, setSelectedPackageId] = useState<string>('');
  const [selectedRegionId, setSelectedRegionId] = useState<string>('');
  const [selectedOdpId, setSelectedOdpId] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const [limit, setLimit] = useState<number>(15);
  const [isExportingCsv, setIsExportingCsv] = useState<boolean>(false);
  const [detailCustomerId, setDetailCustomerId] = useState<string | null>(null);
  const [detailPreviewCustomer, setDetailPreviewCustomer] = useState<any | null>(null);
  const [copiedDetailField, setCopiedDetailField] = useState<string | null>(null);
  const [revealedPppoe, setRevealedPppoe] = useState<{ customerId: string; password: string | null } | null>(null);
  const [loadingPppoeReveal, setLoadingPppoeReveal] = useState(false);
  const [showEditPppoePwd, setShowEditPppoePwd] = useState(false);

  const handleToggleRevealPppoe = async (customerId: string) => {
    if (revealedPppoe?.customerId === customerId) {
      setRevealedPppoe(null);
      return;
    }
    setLoadingPppoeReveal(true);
    try {
      const res = await api.get(`/customers/${customerId}/pppoe-secret`);
      setRevealedPppoe({
        customerId,
        password: res.data?.data?.pppoePassword || null
      });
    } catch (err: any) {
      alert(err.response?.data?.message || 'Gagal membuka password PPPoE');
    } finally {
      setLoadingPppoeReveal(false);
    }
  };
  const [activeCustomerForAction, setActiveCustomerForAction] = useState<any | null>(null);
  const [statusActionReason, setStatusActionReason] = useState('');

  // Quick Create Customer Modal State
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [createRegionId, setCreateRegionId] = useState('');
  const [createOdcId, setCreateOdcId] = useState('');
  const [createOdpSearch, setCreateOdpSearch] = useState('');
  const [createForm, setCreateForm] = useState({
    fullName: '',
    phone: '',
    altPhone: '',
    email: '',
    installationAddress: '',
    rtRw: '',
    village: '',
    district: '',
    regency: '',
    province: '',
    packageId: '',
    serviceType: ServiceType.HOME,
    initialStatus: CustomerStatus.WAITING_CONFIRMATION,
    odpId: '',
    odpPortId: '',
    pppoeUsername: '',
    pppoePassword: '',
    deviceModel: '',
    deviceSerialNumber: '',
    cableDetails: '',
    notes: '',
    portalPassword: '',
    confirmPortalPassword: ''
  });
  const [createError, setCreateError] = useState<string | null>(null);
  const [showCreatePwd, setShowCreatePwd] = useState(false);
  const [showCreateConfirmPwd, setShowCreateConfirmPwd] = useState(false);
  const [createdCredentialBanner, setCreatedCredentialBanner] = useState<{
    fullName: string;
    customerNumber: string;
    phone: string;
    password: string;
  } | null>(null);

  // Edit Customer State
  const [editingCustomer, setEditingCustomer] = useState<any | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [showEditPwd, setShowEditPwd] = useState(false);
  const [showEditConfirmPwd, setShowEditConfirmPwd] = useState(false);
  const [editRegionId, setEditRegionId] = useState('');
  const [editOdcId, setEditOdcId] = useState('');
  const [editOdpSearch, setEditOdpSearch] = useState('');
  const [editForm, setEditForm] = useState({
    fullName: '',
    phone: '',
    altPhone: '',
    email: '',
    installationAddress: '',
    rtRw: '',
    village: '',
    district: '',
    packageId: '',
    notes: '',
    odpId: '',
    odpPortId: '',
    pppoeUsername: '',
    pppoePassword: '',
    deviceModel: '',
    deviceSerialNumber: '',
    cableDetails: '',
    newPassword: '',
    confirmNewPassword: ''
  });

  // Fetch customers
  const { data, isLoading } = useQuery({
    queryKey: [
      'customers',
      searchTerm,
      selectedStatus,
      selectedPackageId,
      selectedRegionId,
      selectedOdpId,
      page,
      limit
    ],
    queryFn: async () => {
      const res = await api.get('/customers', {
        params: {
          search: searchTerm || undefined,
          status: selectedStatus || undefined,
          packageId: selectedPackageId || undefined,
          regionId: selectedRegionId || undefined,
          odpId: selectedOdpId || undefined,
          page,
          limit
        }
      });
      return res.data;
    }
  });

  // Fetch single customer detail when detail modal is open
  const { data: customerDetailData, isLoading: isLoadingDetail } = useQuery({
    queryKey: ['customer-detail', detailCustomerId],
    queryFn: async () => {
      if (!detailCustomerId) return null;
      const res = await api.get(`/customers/${detailCustomerId}`);
      return res.data.data;
    },
    enabled: !!detailCustomerId
  });

  // Fetch active packages
  const { data: packages } = useQuery({
    queryKey: ['packages', 'active'],
    queryFn: async () => (await api.get('/packages', { params: { active: 'true' } })).data.data
  });

  // Fetch regions for hierarchical filtering
  const { data: regionsData } = useQuery({
    queryKey: ['network-regions'],
    queryFn: async () => (await api.get('/network/regions')).data.data
  });

  // Fetch ODCs for hierarchical filtering
  const { data: odcsData } = useQuery({
    queryKey: ['network-odcs'],
    queryFn: async () => (await api.get('/network/odcs')).data.data
  });

  // Fetch ODPs for network port assignment
  const { data: odpsData } = useQuery({
    queryKey: ['network-odps'],
    queryFn: async () => (await api.get('/network/odps')).data.data
  });

  // Filtered ODCs & ODPs for Create Modal
  const filteredOdcsForCreate = createRegionId
    ? odcsData?.filter((odc: any) => odc.regionId === createRegionId || odc.region?.id === createRegionId)
    : odcsData;

  const filteredOdpsForCreate = (odpsData || []).filter((odp: any) => {
    if (createRegionId && odp.odc?.region?.id !== createRegionId && odp.odc?.regionId !== createRegionId) {
      return false;
    }
    if (createOdcId && odp.odcId !== createOdcId && odp.odc?.id !== createOdcId) {
      return false;
    }
    if (createOdpSearch.trim()) {
      const q = createOdpSearch.toLowerCase();
      const matchCode = odp.code?.toLowerCase().includes(q);
      const matchName = odp.name?.toLowerCase().includes(q);
      return matchCode || matchName;
    }
    return true;
  });

  const selectedCreateOdp = odpsData?.find((o: any) => o.id === createForm.odpId);

  // Filtered ODCs & ODPs for Edit Modal
  const filteredOdcsForEdit = editRegionId
    ? odcsData?.filter((odc: any) => odc.regionId === editRegionId || odc.region?.id === editRegionId)
    : odcsData;

  const filteredOdpsForEdit = (odpsData || []).filter((odp: any) => {
    if (editRegionId && odp.odc?.region?.id !== editRegionId && odp.odc?.regionId !== editRegionId) {
      return false;
    }
    if (editOdcId && odp.odcId !== editOdcId && odp.odc?.id !== editOdcId) {
      return false;
    }
    if (editOdpSearch.trim()) {
      const q = editOdpSearch.toLowerCase();
      const matchCode = odp.code?.toLowerCase().includes(q);
      const matchName = odp.name?.toLowerCase().includes(q);
      return matchCode || matchName;
    }
    return true;
  });

  const selectedEditOdp = odpsData?.find((o: any) => o.id === editForm.odpId);

  // Status Change Mutation
  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status, reason }: { id: string; status: CustomerStatus; reason?: string }) => {
      await api.patch(`/customers/${id}/status`, { status, reason });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      queryClient.invalidateQueries({ queryKey: ['customer-detail'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      queryClient.invalidateQueries({ queryKey: ['network-odps'] });
      setActiveCustomerForAction(null);
      setStatusActionReason('');
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || err.message || 'Gagal mengubah status');
    }
  });

  // Update Customer Mutation
  const updateCustomerMutation = useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: any }) => {
      await api.put(`/customers/${id}`, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      queryClient.invalidateQueries({ queryKey: ['customer-detail'] });
      queryClient.invalidateQueries({ queryKey: ['network-odps'] });
      setEditError(null);
      setEditingCustomer(null);
    },
    onError: (err: any) => {
      setEditError(err.response?.data?.message || err.message || 'Gagal menyimpan perubahan');
    }
  });

  // Create Customer Mutation
  const createCustomerMutation = useMutation({
    mutationFn: async (payload: any) => {
      const res = await api.post('/customers/register', payload);
      return res.data;
    },
    onSuccess: (res: any) => {
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      queryClient.invalidateQueries({ queryKey: ['network-odps'] });
      if (res?.data?.customer) {
        setCreatedCredentialBanner({
          fullName: res.data.customer.fullName,
          customerNumber: res.data.customer.customerNumber,
          phone: res.data.customer.phone,
          password: res.data.defaultPortalPassword || createForm.portalPassword
        });
      }
      setIsCreateModalOpen(false);
      resetCreateForm();
    },
    onError: (err: any) => {
      setCreateError(err.response?.data?.message || err.message || 'Gagal mendaftarkan pelanggan baru');
    }
  });

  // Delete Customer Mutation
  const deleteCustomerMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/customers/${id}`);
    },
    onSuccess: (_res, deletedId) => {
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      queryClient.invalidateQueries({ queryKey: ['customer-detail'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      queryClient.invalidateQueries({ queryKey: ['network-odps'] });
      if (detailCustomerId === deletedId) {
        setDetailCustomerId(null);
        setDetailPreviewCustomer(null);
      }
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || err.message || 'Gagal menghapus data pelanggan');
    }
  });

  const resetCreateForm = () => {
    setCreateForm({
      fullName: '',
      phone: '',
      altPhone: '',
      email: '',
      installationAddress: '',
      rtRw: '',
      village: '',
      district: '',
      regency: '',
      province: '',
      packageId: packages?.[0]?.id || '',
      serviceType: ServiceType.HOME,
      initialStatus: CustomerStatus.WAITING_CONFIRMATION,
      odpId: '',
      odpPortId: '',
      pppoeUsername: '',
      pppoePassword: '',
      deviceModel: '',
      deviceSerialNumber: '',
      cableDetails: '',
      notes: '',
      portalPassword: '',
      confirmPortalPassword: ''
    });
    setShowCreatePwd(false);
    setShowCreateConfirmPwd(false);
    setCreateRegionId('');
    setCreateOdcId('');
    setCreateOdpSearch('');
    setCreateError(null);
  };

  const openCreateModal = () => {
    resetCreateForm();
    setIsCreateModalOpen(true);
  };

  const openEditModal = (c: any) => {
    setEditingCustomer(c);
    setEditError(null);
    setShowEditPwd(false);
    setShowEditConfirmPwd(false);
    setShowEditPppoePwd(false);
    const existingOdpId = c.activeService?.odpId || '';
    const existingOdp = odpsData?.find((o: any) => o.id === existingOdpId);
    if (existingOdp) {
      setEditRegionId(existingOdp.odc?.region?.id || '');
      setEditOdcId(existingOdp.odcId || existingOdp.odc?.id || '');
    } else {
      setEditRegionId('');
      setEditOdcId('');
    }
    setEditOdpSearch('');
    setEditForm({
      fullName: c.fullName || '',
      phone: c.phone || '',
      altPhone: c.altPhone || '',
      email: c.email || '',
      installationAddress: c.installationAddress || '',
      rtRw: c.rtRw || '',
      village: c.village || '',
      district: c.district || '',
      packageId: c.activeService?.packageId || c.services?.[0]?.packageId || '',
      notes: c.notes || '',
      odpId: existingOdpId,
      odpPortId: c.activeService?.odpPortId || '',
      pppoeUsername: c.activeService?.pppoeUsername ?? c.services?.[0]?.pppoeUsername ?? '',
      pppoePassword: '',
      deviceModel: c.devices?.[0]?.brandModel || '',
      deviceSerialNumber: c.devices?.[0]?.serialNumber || '',
      cableDetails: c.devices?.[0]?.cableDetails || '',
      newPassword: '',
      confirmNewPassword: ''
    });
  };

  const handlePhoneInput = (val: string, field: 'phone' | 'altPhone', isCreate = false) => {
    let cleaned = val.replace(/[^\d+]/g, '');
    if (cleaned.includes('+')) {
      cleaned = '+' + cleaned.replace(/\+/g, '');
    }
    cleaned = cleaned.slice(0, 16);
    if (isCreate) {
      setCreateForm((prev) => ({ ...prev, [field]: cleaned }));
    } else {
      setEditForm((prev) => ({ ...prev, [field]: cleaned }));
    }
  };

  const getStatusBadge = (status: CustomerStatus) => {
    switch (status) {
      case CustomerStatus.WAITING_CONFIRMATION:
        return (
          <span className="px-2.5 py-1 bg-amber-100 dark:bg-amber-500/15 text-amber-900 dark:text-amber-200 border border-amber-200 dark:border-amber-500/30 rounded-full text-xs font-bold inline-flex items-center gap-1.5 shadow-xs">
            <span className="h-2 w-2 rounded-full bg-amber-500/100 animate-pulse" />
            <span>Menunggu Konfirmasi Owner</span>
          </span>
        );
      case CustomerStatus.ACTIVE:
        return (
          <span className="px-2.5 py-1 bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 rounded-full text-xs font-semibold inline-flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500/100" />
            <span>Aktif</span>
          </span>
        );
      case CustomerStatus.ISOLATED:
        return <span className="px-2.5 py-1 bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 rounded-full text-xs font-semibold">Terisolir</span>;
      case CustomerStatus.SURVEY_PENDING:
        return <span className="px-2.5 py-1 bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30 rounded-full text-xs font-semibold">Menunggu Survei</span>;
      case CustomerStatus.SCHEDULED:
        return <span className="px-2.5 py-1 bg-sky-100 dark:bg-sky-500/15 text-sky-800 dark:text-sky-300 border border-[#FC4C13]/30 rounded-full text-xs font-semibold">Terjadwal</span>;
      case CustomerStatus.TERMINATED:
        return <span className="px-2.5 py-1 bg-neutral-200 dark:bg-[#303030] text-neutral-900 dark:text-neutral-200 rounded-full text-xs font-semibold">Berhenti</span>;
      default:
        return <span className="px-2.5 py-1 bg-neutral-100 dark:bg-[#262626] text-neutral-900 dark:text-neutral-200 rounded-full text-xs font-semibold">{status}</span>;
    }
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);

    if (!createForm.portalPassword || createForm.portalPassword.length < 6) {
      setCreateError('Password login portal pelanggan wajib diisi minimal 6 karakter');
      return;
    }

    if (createForm.portalPassword !== createForm.confirmPortalPassword) {
      setCreateError('Konfirmasi password tidak identik dengan password portal pelanggan');
      return;
    }

    if (!createForm.packageId) {
      setCreateError('Pilih paket layanan internet terlebih dahulu');
      return;
    }

    createCustomerMutation.mutate({
      ...createForm,
      village: createForm.village || 'Pusat',
      district: createForm.district || 'Kota',
      regency: createForm.regency || 'Wilayah ISP',
      province: createForm.province || 'Jawa Barat',
      serviceType: createForm.serviceType || ServiceType.HOME,
      odpPortId: createForm.odpPortId || undefined,
      consentAgreed: true
    });
  };

  // Filtered ODP options in main table filter bar (respects selectedRegionId)
  const filteredOdpsForFilter = (odpsData || []).filter((odp: any) => {
    if (!selectedRegionId) return true;
    return odp.odc?.region?.id === selectedRegionId || odp.odc?.regionId === selectedRegionId;
  });

  const hasActiveFilters = Boolean(
    searchTerm.trim() || selectedStatus || selectedPackageId || selectedRegionId || selectedOdpId
  );

  const resetFilters = () => {
    setSearchTerm('');
    setSelectedStatus('');
    setSelectedPackageId('');
    setSelectedRegionId('');
    setSelectedOdpId('');
    setPage(1);
  };

  const openDetailModal = (c: any) => {
    setDetailPreviewCustomer(c);
    setDetailCustomerId(c.id);
    setCopiedDetailField(null);
    setRevealedPppoe(null);
  };

  const copyDetailText = async (fieldKey: string, val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedDetailField(fieldKey);
      window.setTimeout(() => {
        setCopiedDetailField((curr) => (curr === fieldKey ? null : curr));
      }, 2000);
    } catch {
      // ignore clipboard error
    }
  };

  const handleExportCsv = async () => {
    setIsExportingCsv(true);
    try {
      const res = await api.get('/customers', {
        params: {
          search: searchTerm || undefined,
          status: selectedStatus || undefined,
          packageId: selectedPackageId || undefined,
          regionId: selectedRegionId || undefined,
          odpId: selectedOdpId || undefined,
          page: 1,
          limit: 2000
        }
      });
      const rows: any[] = res.data?.data || [];
      if (rows.length === 0) {
        alert('Tidak ada data pelanggan yang sesuai filter untuk diekspor.');
        return;
      }

      const headers = [
        'No. Pelanggan',
        'Nama Lengkap',
        'No. WhatsApp',
        'Email',
        'Alamat Pemasangan',
        'Kelurahan',
        'Kecamatan',
        'Wilayah',
        'Paket Layanan',
        'Kecepatan (Mbps)',
        'Tarif Bulanan (Rp)',
        'ODP',
        'Port',
        'Perangkat ONT',
        'Serial Number',
        'Status',
        'Tanggal Terdaftar'
      ];

      const lines = [
        headers.map(csvEscape).join(','),
        ...rows.map((r: any) =>
          [
            r.customerNumber,
            r.fullName,
            r.phone,
            r.email || '',
            r.installationAddress || '',
            r.village || '',
            r.district || '',
            r.activeService?.regionName || '',
            r.activeService?.packageName || '',
            r.activeService?.speedMbps ?? '',
            r.activeService?.monthlyFee ?? '',
            r.activeService?.odpCode || '',
            r.activeService?.portNumber ?? '',
            r.devices?.[0]?.brandModel || '',
            r.devices?.[0]?.serialNumber || '',
            r.status,
            r.createdAt ? new Date(r.createdAt).toISOString().slice(0, 10) : ''
          ]
            .map(csvEscape)
            .join(',')
        )
      ];

      const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `data-pelanggan-ftth_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err: any) {
      alert(err.response?.data?.message || err.message || 'Gagal mengekspor data pelanggan ke CSV.');
    } finally {
      setIsExportingCsv(false);
    }
  };

  const pagination = data?.pagination || { page, limit, total: data?.data?.length || 0, totalPages: 1 };
  const startItem = pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
  const endItem = Math.min(pagination.page * pagination.limit, pagination.total);

  return (
    <div className="space-y-4">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-neutral-200 dark:border-neutral-800">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#FC4C13]">
            Data Pelanggan
          </p>
          <h2 className="text-2xl font-semibold tracking-tight text-neutral-950 dark:text-white mt-0.5">
            Manajemen Pelanggan FTTH
          </h2>
          <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-0.5">
            Daftar seluruh pelanggan, penetapan ODP port distribusi, dan persetujuan aktivasi layanan.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={isExportingCsv || isLoading}
            className="inline-flex items-center gap-2 px-3.5 py-2 bg-white dark:bg-[#1D1D1D] hover:bg-neutral-50 dark:hover:bg-[#262626] text-neutral-800 dark:text-neutral-200 border border-neutral-200 dark:border-neutral-800 rounded-lg text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            <span>{isExportingCsv ? 'Mengekspor...' : 'Ekspor CSV'}</span>
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#FC4C13] hover:bg-[#e0400d] text-white rounded-lg text-xs font-medium transition-colors cursor-pointer"
          >
            <UserPlus className="h-4 w-4" />
            <span>Tambah Pelanggan</span>
          </button>
        </div>
      </div>

      {/* Created Customer Credential Banner */}
      {createdCredentialBanner && (
        <div className="p-4 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 rounded-xl text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="font-bold text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <span>Pelanggan Baru Berhasil Didaftarkan — Kredensial Portal</span>
            </div>
            <div className="text-emerald-800 dark:text-emerald-300 font-mono">
              Nama: <strong>{createdCredentialBanner.fullName}</strong> · ID:{' '}
              <strong>{createdCredentialBanner.customerNumber}</strong> · HP:{' '}
              <strong>{createdCredentialBanner.phone}</strong> · Password Portal:{' '}
              <strong className="bg-white dark:bg-[#141414] px-2 py-0.5 rounded border border-emerald-200 dark:border-emerald-500/30">
                {createdCredentialBanner.password}
              </strong>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setCreatedCredentialBanner(null)}
            className="text-xs font-semibold text-emerald-800 dark:text-emerald-300 hover:underline self-start sm:self-center cursor-pointer"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="bg-white dark:bg-[#1D1D1D] p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 flex flex-col xl:flex-row xl:items-center gap-2.5">
        <div className="flex-1 relative min-w-[200px]">
          <Search className="h-4 w-4 absolute left-3.5 top-2.5 text-neutral-600 dark:text-neutral-400" />
          <input
            type="text"
            placeholder="Cari nama, ID pelanggan, username PPPoE, nomor WhatsApp, atau alamat..."
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setPage(1);
            }}
            className="w-full h-9 pl-9 pr-4 bg-neutral-50 dark:bg-[#242424] border border-neutral-200 dark:border-neutral-800 rounded-lg text-xs text-neutral-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13]"
          />
        </div>

        <div className="flex flex-wrap xl:flex-nowrap items-center gap-2">
          <select
            value={selectedStatus}
            onChange={(e) => {
              setSelectedStatus(e.target.value);
              setPage(1);
            }}
            className="h-9 px-3 bg-neutral-50 dark:bg-[#242424] border border-neutral-200 dark:border-neutral-800 rounded-lg text-xs font-medium text-neutral-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13] max-w-[190px]"
          >
            <option value="">Semua Status</option>
            <option value={CustomerStatus.WAITING_CONFIRMATION}>Menunggu Konfirmasi Owner</option>
            <option value={CustomerStatus.ACTIVE}>Aktif</option>
            <option value={CustomerStatus.ISOLATED}>Terisolir</option>
            <option value={CustomerStatus.SURVEY_PENDING}>Menunggu Survei</option>
            <option value={CustomerStatus.SCHEDULED}>Terjadwal</option>
            <option value={CustomerStatus.TERMINATED}>Berhenti</option>
          </select>

          <select
            value={selectedPackageId}
            onChange={(e) => {
              setSelectedPackageId(e.target.value);
              setPage(1);
            }}
            className="h-9 px-3 bg-neutral-50 dark:bg-[#242424] border border-neutral-200 dark:border-neutral-800 rounded-lg text-xs font-medium text-neutral-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13] max-w-[175px]"
          >
            <option value="">Semua Paket</option>
            {(packages || []).map((pkg: any) => (
              <option key={pkg.id} value={pkg.id}>
                {pkg.name} ({pkg.speedMbps} Mbps)
              </option>
            ))}
          </select>

          <select
            value={selectedRegionId}
            onChange={(e) => {
              setSelectedRegionId(e.target.value);
              setSelectedOdpId('');
              setPage(1);
            }}
            className="h-9 px-3 bg-neutral-50 dark:bg-[#242424] border border-neutral-200 dark:border-neutral-800 rounded-lg text-xs font-medium text-neutral-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13] max-w-[155px]"
          >
            <option value="">Semua Wilayah</option>
            {(regionsData || []).map((reg: any) => (
              <option key={reg.id} value={reg.id}>
                {reg.name}
              </option>
            ))}
          </select>

          <select
            value={selectedOdpId}
            onChange={(e) => {
              setSelectedOdpId(e.target.value);
              setPage(1);
            }}
            className="h-9 px-3 bg-neutral-50 dark:bg-[#242424] border border-neutral-200 dark:border-neutral-800 rounded-lg text-xs font-medium text-neutral-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13] max-w-[165px]"
          >
            <option value="">Semua ODP</option>
            <option value="UNASSIGNED">Belum Terhubung ODP</option>
            {filteredOdpsForFilter.map((odp: any) => (
              <option key={odp.id} value={odp.id}>
                {odp.code} — {odp.name}
              </option>
            ))}
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              title="Reset Semua Filter"
              className="h-9 shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-3 bg-neutral-100 dark:bg-[#262626] hover:bg-neutral-200 dark:hover:bg-[#303030] text-neutral-800 dark:text-neutral-200 border border-neutral-200 dark:border-neutral-700 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Customer Table */}
      <div className="bg-white dark:bg-[#1D1D1D] rounded-xl border border-neutral-200 dark:border-neutral-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-neutral-50 dark:bg-[#242424] text-neutral-600 dark:text-neutral-400 font-medium text-xs border-b border-neutral-200 dark:border-neutral-800">
              <tr>
                <th className="py-3 px-4">No. Pelanggan</th>
                <th className="py-3 px-4">Nama Pelanggan</th>
                <th className="py-3 px-4">Paket & Layanan</th>
                <th className="py-3 px-4">ODP & Port</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-neutral-600 dark:text-neutral-400 text-xs">
                    Memuat data pelanggan...
                  </td>
                </tr>
              ) : data?.data && data.data.length > 0 ? (
                data.data.map((c: any) => {
                  const waDigits = formatWaNumber(c.phone);
                  const shortLocation =
                    c.activeService?.regionName ||
                    [c.village, c.district].filter(Boolean).join(', ') ||
                    c.installationAddress ||
                    '-';
                  const fullAddressTooltip = [
                    c.installationAddress,
                    c.rtRw ? `RT/RW ${c.rtRw}` : '',
                    c.village ? `Kel. ${c.village}` : '',
                    c.district ? `Kec. ${c.district}` : '',
                    c.regency || '',
                    c.province || ''
                  ]
                    .filter(Boolean)
                    .join(', ');
                  return (
                  <tr
                    key={c.id}
                    onClick={() => openDetailModal(c)}
                    title="Klik baris untuk melihat detail pelanggan & tagihan"
                    className="hover:bg-neutral-50 dark:hover:bg-[#242424]/70 transition-colors cursor-pointer"
                  >
                    <td className="py-3.5 px-4 font-mono font-medium text-neutral-950 dark:text-white text-xs whitespace-nowrap">
                      {c.customerNumber}
                    </td>
                    <td className="py-3.5 px-4 min-w-[210px] max-w-[300px]">
                      <div className="font-medium text-neutral-950 dark:text-white text-sm truncate" title={c.fullName}>
                        {c.fullName}
                      </div>
                      <div className="flex items-center gap-2 text-neutral-600 dark:text-neutral-400 text-xs mt-1">
                        <span className="inline-flex items-center gap-1 font-mono whitespace-nowrap">
                          <Phone className="h-3 w-3 text-neutral-500 dark:text-neutral-400 flex-shrink-0" />
                          <span>{c.phone}</span>
                        </span>
                        {waDigits && (
                          <a
                            href={`https://wa.me/${waDigits}`}
                            target="_blank"
                            rel="noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            title={`Chat WhatsApp ke ${c.phone}`}
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-500/25 border border-emerald-200 dark:border-emerald-500/30 text-[10px] font-semibold transition-colors whitespace-nowrap flex-shrink-0"
                          >
                            <MessageCircle className="h-2.5 w-2.5" />
                            <span>WA</span>
                          </a>
                        )}
                      </div>
                      <div
                        className="flex items-center gap-1 text-neutral-600 dark:text-neutral-400 text-[11px] mt-1 min-w-0 max-w-[260px]"
                        title={fullAddressTooltip}
                      >
                        <MapPin className="h-3 w-3 text-neutral-500 dark:text-neutral-400 flex-shrink-0" />
                        <span className="truncate">{shortLocation}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {c.activeService ? (
                        <div>
                          <div className="font-medium text-neutral-950 dark:text-white text-sm">
                            {c.activeService.packageName}
                          </div>
                          <div className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5 tabular-nums">
                            {c.activeService.speedMbps} Mbps · Rp {c.activeService.monthlyFee.toLocaleString('id-ID')}/bln
                          </div>
                        </div>
                      ) : (
                        <span className="text-neutral-600 dark:text-neutral-400">-</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="space-y-1">
                        {c.activeService?.odpCode ? (
                          <div className="flex items-center gap-1.5 font-mono text-xs font-semibold text-neutral-950 dark:text-white">
                            <Wifi className="h-3.5 w-3.5 text-neutral-500 dark:text-neutral-400 flex-shrink-0" />
                            <span>
                              {c.activeService.odpCode} (Port {c.activeService.portNumber})
                            </span>
                          </div>
                        ) : (
                          <span className="text-neutral-500 dark:text-neutral-400 italic text-xs block">
                            Belum terhubung ODP
                          </span>
                        )}
                        {c.activeService?.pppoeUsername && (
                          <span
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-[#262626] text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700 text-[10px] font-mono font-semibold"
                            title={`PPPoE Secret: ${c.activeService.pppoeUsername}`}
                          >
                            <Lock className="h-2.5 w-2.5 text-[#FC4C13] flex-shrink-0" />
                            <span>{c.activeService.pppoeUsername}</span>
                          </span>
                        )}
                        {c.devices?.[0] && (
                          <div
                            className="text-[11px] text-neutral-600 dark:text-neutral-400 font-mono flex items-center gap-1.5"
                            title={`SN: ${c.devices[0].serialNumber || '-'}`}
                          >
                            <Router className="h-3 w-3 text-neutral-500 dark:text-neutral-400 flex-shrink-0" />
                            <span className="font-medium text-neutral-950 dark:text-white">
                              {c.devices[0].brandModel}
                            </span>
                            {c.devices[0].serialNumber && (
                              <span className="text-neutral-500 dark:text-neutral-400">
                                · SN: {c.devices[0].serialNumber}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">{getStatusBadge(c.status)}</td>
                    <td className="py-3.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1.5">
                        {/* Tombol Konfirmasi Owner jika pelanggan Menunggu Konfirmasi */}
                        {isOwner && c.status === CustomerStatus.WAITING_CONFIRMATION && (
                          <button
                            type="button"
                            onClick={() => {
                              if (
                                window.confirm(
                                  `Konfirmasi dan aktifkan layanan untuk pelanggan "${c.fullName}" (${c.customerNumber})?\n\nStatus akan berubah menjadi AKTIF dan mulai masuk perhitungan tagihan bulanan.`
                                )
                              ) {
                                updateStatusMutation.mutate({
                                  id: c.id,
                                  status: CustomerStatus.ACTIVE,
                                  reason: 'Dikonfirmasi & Diaktifkan oleh Owner / Pimpinan'
                                });
                              }
                            }}
                            disabled={updateStatusMutation.isPending}
                            title="Konfirmasi & Aktifkan Layanan Sekarang"
                            className="px-2.5 py-1.5 text-emerald-800 dark:text-emerald-300 hover:text-emerald-900 dark:hover:text-emerald-200 bg-emerald-100 dark:bg-emerald-500/15 hover:bg-emerald-200 dark:hover:bg-emerald-500/30 border border-emerald-200 dark:border-emerald-500/30 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-800 dark:text-emerald-300" />
                            <span>Konfirmasi Aktif</span>
                          </button>
                        )}

                        {/* Tombol Detail Pelanggan */}
                        <button
                          type="button"
                          onClick={() => openDetailModal(c)}
                          title="Lihat Detail Pelanggan & Tagihan"
                          className="px-3 py-1.5 bg-white hover:bg-neutral-50 dark:hover:bg-neutral-200 text-neutral-950 border border-neutral-200 dark:border-neutral-300 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>Detail</span>
                        </button>

                        {/* Tombol Hapus Pelanggan */}
                        <button
                          type="button"
                          onClick={() => {
                            if (
                              window.confirm(
                                `Apakah Anda yakin ingin MENGHAPUS pelanggan "${c.fullName}" (${c.customerNumber})? Port ODP yang terhubung akan dilepaskan secara otomatis. Tindakan ini tidak dapat dibatalkan.`
                              )
                            ) {
                              deleteCustomerMutation.mutate(c.id);
                            }
                          }}
                          disabled={deleteCustomerMutation.isPending}
                          title="Hapus Pelanggan"
                          className="p-1.5 text-rose-600 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 bg-rose-50 dark:bg-rose-500/10 hover:bg-rose-50 dark:hover:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 rounded-lg text-xs font-semibold flex items-center transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-neutral-600 dark:text-neutral-400 text-xs">
                    Tidak ditemukan data pelanggan yang cocok.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="px-4 py-3 border-t border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-[#191919] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="text-neutral-600 dark:text-neutral-400">
            Menampilkan <strong className="text-neutral-950 dark:text-white">{startItem}</strong>–
            <strong className="text-neutral-950 dark:text-white">{endItem}</strong> dari{' '}
            <strong className="text-neutral-950 dark:text-white">{pagination.total}</strong> pelanggan
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 text-neutral-600 dark:text-neutral-400">
              <span>Baris/hal:</span>
              <select
                value={limit}
                onChange={(e) => {
                  setLimit(Number(e.target.value));
                  setPage(1);
                }}
                className="px-2 py-1 bg-white dark:bg-[#242424] border border-neutral-200 dark:border-neutral-700 rounded-md text-xs text-neutral-950 dark:text-white focus:outline-none focus:border-[#FC4C13]"
              >
                <option value={10}>10</option>
                <option value={15}>15</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={pagination.page <= 1 || isLoading}
                onClick={() => setPage((p) => Math.max(p - 1, 1))}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white dark:bg-[#242424] hover:bg-neutral-100 dark:hover:bg-[#2E2E2E] disabled:opacity-40 text-neutral-800 dark:text-neutral-200 border border-neutral-200 dark:border-neutral-700 rounded-lg font-medium cursor-pointer disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Sebelumnya</span>
              </button>
              <span className="px-2.5 font-mono font-semibold text-neutral-700 dark:text-neutral-300">
                Hal {pagination.page} / {pagination.totalPages}
              </span>
              <button
                type="button"
                disabled={pagination.page >= pagination.totalPages || isLoading}
                onClick={() => setPage((p) => Math.min(p + 1, pagination.totalPages))}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white dark:bg-[#242424] hover:bg-neutral-100 dark:hover:bg-[#2E2E2E] disabled:opacity-40 text-neutral-800 dark:text-neutral-200 border border-neutral-200 dark:border-neutral-700 rounded-lg font-medium cursor-pointer disabled:cursor-not-allowed transition-colors"
              >
                <span>Berikutnya</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* MODAL 1: TAMBAH PELANGGAN BARU (DENGAN PEMISAHAN BAGIAN DATA DIRI & ALAMAT) */}
      {/* ========================================================================= */}
      {isCreateModalOpen &&
        createPortal(
          <div className="fixed inset-0 z-[9999] bg-slate-950/60 dark:bg-black/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200">
            <div className="bg-white dark:bg-[#1D1D1D] rounded-3xl max-w-4xl w-full p-6 sm:p-7 shadow-2xl space-y-5 my-8 max-h-[92vh] overflow-y-auto border border-neutral-200 dark:border-neutral-800">
              {/* Header Modal */}
              <div className="flex items-center justify-between border-b pb-3.5 border-neutral-200 dark:border-neutral-800">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-2xl bg-[#FC4C13]/15 text-[#FC4C13] border border-[#FC4C13]/30 flex items-center justify-center font-bold">
                    <UserPlus className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-neutral-950 dark:text-white text-base">Tambah Pelanggan Baru FTTH</h3>
                    <p className="text-xs text-neutral-600 dark:text-neutral-400">
                      Formulir pendaftaran pelanggan baru dengan penetapan jaringan ODP dan verifikasi aktivasi.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="h-8 w-8 rounded-full bg-neutral-100 dark:bg-[#262626] hover:bg-neutral-200 dark:hover:bg-[#303030] text-neutral-800 dark:text-neutral-300 flex items-center justify-center text-base font-bold transition-all cursor-pointer"
                >
                  ✕
                </button>
              </div>

              {createError && (
                <div className="p-3 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 rounded-xl text-xs flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 flex-shrink-0" />
                  <span>{createError}</span>
                </div>
              )}

              <form
                onSubmit={handleCreateSubmit}
                autoComplete="off"
                spellCheck={false}
                className="space-y-5 text-xs"
              >
                {/* ------------------------------------------------------------- */}
                {/* BAGIAN A: INFORMASI DATA DIRI PEMOHON                         */}
                {/* ------------------------------------------------------------- */}
                <div className="bg-neutral-50 dark:bg-[#161616] p-4 sm:p-5 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-3.5">
                  <div className="flex items-center gap-2 border-b border-neutral-200 dark:border-neutral-800 pb-2.5">
                    <User className="h-4 w-4 text-[#FC4C13]" />
                    <span className="font-bold text-neutral-950 dark:text-neutral-100 text-xs uppercase tracking-wide">
                      A. Informasi Data Diri Pemohon
                    </span>
                    <span className="text-[10px] text-neutral-600 dark:text-neutral-400 ml-auto">Identitas & Kontak</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">
                        Nama Lengkap Pendaftar <span className="text-rose-600 dark:text-rose-400">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        name="clean_fullname"
                        autoComplete="off"
                        placeholder="Nama lengkap sesuai KTP"
                        value={createForm.fullName}
                        onChange={(e) => setCreateForm({ ...createForm, fullName: e.target.value })}
                        className="w-full px-3.5 py-2.5 bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-700 rounded-xl focus:ring-2 focus:ring-[#FC4C13]/25 focus:border-[#FC4C13] font-medium text-neutral-950 dark:text-neutral-100 shadow-xs"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">
                        Nomor WhatsApp Aktif <span className="text-rose-600 dark:text-rose-400">*</span>
                      </label>
                      <input
                        type="tel"
                        required
                        name="clean_phone"
                        autoComplete="off"
                        maxLength={16}
                        placeholder="081234567890 atau +6281234567890"
                        value={createForm.phone}
                        onChange={(e) => handlePhoneInput(e.target.value, 'phone', true)}
                        className="w-full px-3.5 py-2.5 bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-700 rounded-xl font-mono focus:ring-2 focus:ring-[#FC4C13]/25 focus:border-[#FC4C13] font-semibold text-neutral-950 dark:text-neutral-100 shadow-xs"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Telepon Alternatif (Opsional)</label>
                      <input
                        type="tel"
                        name="clean_alt_phone"
                        autoComplete="off"
                        maxLength={16}
                        placeholder="Nomor kontak darurat / keluarga"
                        value={createForm.altPhone}
                        onChange={(e) => handlePhoneInput(e.target.value, 'altPhone', true)}
                        className="w-full px-3.5 py-2.5 bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-700 rounded-xl font-mono text-neutral-950 dark:text-neutral-100 shadow-xs"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Email Pelanggan (Opsional)</label>
                      <input
                        type="email"
                        name="clean_email"
                        autoComplete="off"
                        placeholder="nama@gmail.com (untuk e-invoice)"
                        value={createForm.email}
                        onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                        className="w-full px-3.5 py-2.5 bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-700 rounded-xl text-neutral-950 dark:text-neutral-100 shadow-xs"
                      />
                    </div>

                    {/* Password Portal Pelanggan (Input 2x Identik) */}
                    <div className="sm:col-span-2 p-3.5 rounded-xl bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-700 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-neutral-900 dark:text-neutral-100 flex items-center gap-1.5">
                          <Lock className="h-3.5 w-3.5 text-[#FC4C13]" />
                          <span>Password Login Portal Pelanggan (Input 2x Identik)</span>
                        </span>
                        {createForm.portalPassword && createForm.confirmPortalPassword && (
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              createForm.portalPassword === createForm.confirmPortalPassword &&
                              createForm.portalPassword.length >= 6
                                ? 'bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                                : 'bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300'
                            }`}
                          >
                            {createForm.portalPassword.length < 6
                              ? 'Minimal 6 karakter'
                              : createForm.portalPassword === createForm.confirmPortalPassword
                              ? '✓ Password cocok'
                              : '✕ Password belum sama'}
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">
                            Password Portal <span className="text-rose-600 dark:text-rose-400">*</span>
                          </label>
                          <div className="relative">
                            <input
                              type={showCreatePwd ? 'text' : 'password'}
                              required
                              minLength={6}
                              name="create_portal_password"
                              autoComplete="new-password"
                              placeholder="Minimal 6 karakter"
                              value={createForm.portalPassword}
                              onChange={(e) => setCreateForm({ ...createForm, portalPassword: e.target.value })}
                              className="w-full pl-3.5 pr-10 py-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl font-mono text-xs focus:ring-2 focus:ring-[#FC4C13]/25 focus:border-[#FC4C13] text-neutral-950 dark:text-neutral-100 shadow-xs"
                            />
                            <button
                              type="button"
                              onClick={() => setShowCreatePwd((prev) => !prev)}
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-200 cursor-pointer"
                            >
                              {showCreatePwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            </button>
                          </div>
                        </div>

                        <div>
                          <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">
                            Ulangi Password Portal <span className="text-rose-600 dark:text-rose-400">*</span>
                          </label>
                          <div className="relative">
                            <input
                              type={showCreateConfirmPwd ? 'text' : 'password'}
                              required
                              minLength={6}
                              name="create_confirm_portal_password"
                              autoComplete="new-password"
                              placeholder="Ketik ulang password harus identik"
                              value={createForm.confirmPortalPassword}
                              onChange={(e) => setCreateForm({ ...createForm, confirmPortalPassword: e.target.value })}
                              className="w-full pl-3.5 pr-10 py-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl font-mono text-xs focus:ring-2 focus:ring-[#FC4C13]/25 focus:border-[#FC4C13] text-neutral-950 dark:text-neutral-100 shadow-xs"
                            />
                            <button
                              type="button"
                              onClick={() => setShowCreateConfirmPwd((prev) => !prev)}
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-200 cursor-pointer"
                            >
                              {showCreateConfirmPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* ------------------------------------------------------------- */}
                {/* BAGIAN B: ALAMAT PEMASANGAN (SESUAI GAMBAR 2)                 */}
                {/* ------------------------------------------------------------- */}
                <div className="bg-neutral-50 dark:bg-[#161616] p-4 sm:p-5 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-3.5">
                  <div className="flex items-center gap-2 border-b border-neutral-200 dark:border-neutral-800 pb-2.5">
                    <MapPin className="h-4 w-4 text-[#FC4C13]" />
                    <span className="font-bold text-neutral-950 dark:text-neutral-100 text-xs uppercase tracking-wide">
                      B. Alamat Pemasangan Jaringan FTTH
                    </span>
                    <span className="text-[10px] text-neutral-600 dark:text-neutral-400 ml-auto">Lokasi Fisik Rumah / Kantor</span>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">
                        Alamat Lengkap Lokasi Rumah / Kantor <span className="text-rose-600 dark:text-rose-400">*</span>
                      </label>
                      <textarea
                        rows={2}
                        required
                        name="clean_address"
                        autoComplete="off"
                        placeholder="Nama jalan, nomor rumah, blok, patokan bangunan..."
                        value={createForm.installationAddress}
                        onChange={(e) => setCreateForm({ ...createForm, installationAddress: e.target.value })}
                        className="w-full px-3.5 py-2.5 bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs focus:ring-2 focus:ring-[#FC4C13]/25 focus:border-[#FC4C13] text-neutral-950 dark:text-neutral-100 shadow-xs"
                      />
                    </div>

                    {/* Baris 4 Kolom: RT/RW | Kelurahan/Desa | Kecamatan | Kabupaten/Kota persis seperti Gambar 2 */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                      <div>
                        <label className="block font-semibold text-neutral-900 dark:text-neutral-200 mb-1">RT / RW</label>
                        <input
                          type="text"
                          name="clean_rtrw"
                          autoComplete="off"
                          placeholder="001 / 005"
                          value={createForm.rtRw}
                          onChange={(e) => setCreateForm({ ...createForm, rtRw: e.target.value })}
                          className="w-full px-3.5 py-2.5 bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs text-neutral-950 dark:text-neutral-100 shadow-xs"
                        />
                      </div>

                      <div>
                        <label className="block font-semibold text-neutral-900 dark:text-neutral-200 mb-1">Kelurahan / Desa</label>
                        <input
                          type="text"
                          name="clean_village"
                          autoComplete="off"
                          placeholder="Nama kelurahan/desa"
                          value={createForm.village}
                          onChange={(e) => setCreateForm({ ...createForm, village: e.target.value })}
                          className="w-full px-3.5 py-2.5 bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs text-neutral-950 dark:text-neutral-100 shadow-xs"
                        />
                      </div>

                      <div>
                        <label className="block font-semibold text-neutral-900 dark:text-neutral-200 mb-1">Kecamatan</label>
                        <input
                          type="text"
                          name="clean_district"
                          autoComplete="off"
                          placeholder="Nama kecamatan"
                          value={createForm.district}
                          onChange={(e) => setCreateForm({ ...createForm, district: e.target.value })}
                          className="w-full px-3.5 py-2.5 bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs text-neutral-950 dark:text-neutral-100 shadow-xs"
                        />
                      </div>

                      <div>
                        <label className="block font-semibold text-neutral-900 dark:text-neutral-200 mb-1">Kabupaten / Kota</label>
                        <input
                          type="text"
                          name="clean_regency"
                          autoComplete="off"
                          placeholder="Nama kota/kabupaten"
                          value={createForm.regency}
                          onChange={(e) => setCreateForm({ ...createForm, regency: e.target.value })}
                          className="w-full px-3.5 py-2.5 bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs text-neutral-950 dark:text-neutral-100 shadow-xs"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* ------------------------------------------------------------- */}
                {/* BAGIAN C: PAKET LAYANAN & STATUS AKTIVASI                     */}
                {/* ------------------------------------------------------------- */}
                <div className="bg-neutral-50 dark:bg-[#161616] p-4 sm:p-5 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-3.5">
                  <div className="flex items-center gap-2 border-b border-neutral-200 dark:border-neutral-800 pb-2.5">
                    <Wifi className="h-4 w-4 text-[#FC4C13]" />
                    <span className="font-bold text-neutral-950 dark:text-neutral-100 text-xs uppercase tracking-wide">
                      C. Layanan Internet & Kebijakan Billing
                    </span>
                    <span className="text-[10px] text-neutral-600 dark:text-neutral-400 ml-auto">Paket & Siklus</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">
                        Pilih Paket Layanan Internet <span className="text-rose-600 dark:text-rose-400">*</span>
                      </label>
                      <select
                        required
                        value={createForm.packageId}
                        onChange={(e) => setCreateForm({ ...createForm, packageId: e.target.value })}
                        className="w-full px-3.5 py-2.5 bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-700 rounded-xl font-bold text-neutral-950 dark:text-neutral-100 focus:ring-2 focus:ring-[#FC4C13]/25 focus:border-[#FC4C13] shadow-xs"
                      >
                        <option value="">-- Pilih Paket Layanan ISP --</option>
                        {packages?.map((pkg: any) => (
                          <option key={pkg.id} value={pkg.id}>
                            {pkg.name} ({pkg.speedMbps} Mbps) - Rp {pkg.monthlyFee.toLocaleString('id-ID')}/bln
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Peruntukan Layanan</label>
                      <select
                        value={createForm.serviceType}
                        onChange={(e) => setCreateForm({ ...createForm, serviceType: e.target.value as ServiceType })}
                        className="w-full px-3.5 py-2.5 bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs font-semibold text-neutral-950 dark:text-neutral-100 shadow-xs"
                      >
                        <option value={ServiceType.HOME}>WiFi Rumah Tangga (Home)</option>
                        <option value={ServiceType.BUSINESS}>WiFi Usaha / UMKM (Business)</option>
                        <option value={ServiceType.OFFICE}>Internet Kantor (Office)</option>
                        <option value={ServiceType.OTHER}>Lainnya</option>
                      </select>
                    </div>
                  </div>

                  {/* Dropdown Status Awal Pelanggan */}
                  <div className="p-3.5 bg-amber-50 dark:bg-amber-500/10 rounded-xl border border-amber-200 dark:border-amber-500/30 space-y-2">
                    <label className="block font-bold text-neutral-950 dark:text-neutral-100 text-xs">
                      Status Awal Pelanggan & Generate Tagihan
                    </label>
                    <select
                      value={createForm.initialStatus}
                      onChange={(e) =>
                        setCreateForm({
                          ...createForm,
                          initialStatus: e.target.value as CustomerStatus
                        })
                      }
                      className="w-full px-3.5 py-2.5 bg-white dark:bg-[#1D1D1D] border-2 border-amber-200 dark:border-amber-500/30 rounded-xl text-xs font-bold text-neutral-950 dark:text-neutral-100 shadow-xs focus:ring-2 focus:ring-amber-400"
                    >
                      <option value={CustomerStatus.WAITING_CONFIRMATION}>
                        🟡 Menunggu Konfirmasi Owner / Pimpinan (Standar SOP - Tagihan TIDAK Digenerate)
                      </option>
                      <option value={CustomerStatus.ACTIVE}>
                        🟢 Langsung Aktif (Siap Pakai & Langsung Masuk Siklus Billing Bulanan)
                      </option>
                      <option value={CustomerStatus.SURVEY_PENDING}>
                        ⏳ Menunggu Survei Teknis Lapangan
                      </option>
                    </select>

                    <div className="text-[11px] text-amber-900 dark:text-amber-200 leading-relaxed">
                      {createForm.initialStatus === CustomerStatus.WAITING_CONFIRMATION ? (
                        <span>
                          🛡️ <strong>Aman Finansial:</strong> Pelanggan disimpan & port ODP dipesan, tetapi{' '}
                          <strong>tidak akan pernah digenerate tagihan bulanan</strong> sebelum Owner menekan tombol{' '}
                          <em>"Konfirmasi Aktif"</em>.
                        </span>
                      ) : createForm.initialStatus === CustomerStatus.ACTIVE ? (
                        <span>
                          ⚠️ <strong>Langsung Aktif:</strong> Pelanggan langsung aktif beroperasi dan{' '}
                          <strong>akan otomatis disertakan dalam perhitungan tagihan bulanan</strong> pada siklus berikutnya.
                        </span>
                      ) : (
                        <span>
                          ⏳ <strong>Menunggu Survei:</strong> Masuk antrean survei teknisi untuk pengecekan rute fiber optik dan redaman ODP.
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* ------------------------------------------------------------- */}
                {/* BAGIAN D: PENUGASAN ODP FTTH (HIERARKI BERTINGKAT)             */}
                {/* ------------------------------------------------------------- */}
                <div className="bg-neutral-50 dark:bg-[#161616] p-4 sm:p-5 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-3.5">
                  <div className="flex items-center gap-2 border-b border-neutral-200 dark:border-neutral-800 pb-2.5">
                    <Network className="h-4 w-4 text-[#FC4C13]" />
                    <span className="font-bold text-neutral-950 dark:text-neutral-100 text-xs uppercase tracking-wide">
                      D. Penugasan ODP & Port Distribusi FTTH
                    </span>
                    <span className="text-[10px] text-[#FC4C13] dark:text-[#FF8259] ml-auto font-medium">
                      Filter Bertingkat: Wilayah → ODC → ODP → Port
                    </span>
                  </div>

                  {/* 1 & 2: Filter Wilayah & Filter ODC */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1 flex items-center gap-1.5">
                        <Layers className="h-3.5 w-3.5 text-[#FC4C13]" />
                        <span>1. Filter Wilayah / Area Coverage</span>
                      </label>
                      <select
                        value={createRegionId}
                        onChange={(e) => {
                          setCreateRegionId(e.target.value);
                          setCreateOdcId('');
                          setCreateForm({ ...createForm, odpId: '', odpPortId: '' });
                        }}
                        className="w-full px-3 py-2.5 bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-[#FC4C13]/25 focus:border-[#FC4C13] text-neutral-950 dark:text-neutral-100 shadow-xs"
                      >
                        <option value="">-- Semua Wilayah (Total: {regionsData?.length || 0}) --</option>
                        {regionsData?.map((r: any) => (
                          <option key={r.id} value={r.id}>
                            {r.code} - {r.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1 flex items-center gap-1.5">
                        <Network className="h-3.5 w-3.5 text-[#FC4C13]" />
                        <span>2. Filter Kotak ODC Induk</span>
                      </label>
                      <select
                        value={createOdcId}
                        onChange={(e) => {
                          setCreateOdcId(e.target.value);
                          setCreateForm({ ...createForm, odpId: '', odpPortId: '' });
                        }}
                        className="w-full px-3 py-2.5 bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-[#FC4C13]/25 focus:border-[#FC4C13] text-neutral-950 dark:text-neutral-100 shadow-xs"
                      >
                        <option value="">
                          {createRegionId ? '-- Semua ODC di Wilayah Ini --' : '-- Semua ODC Induk --'}
                        </option>
                        {filteredOdcsForCreate?.map((odc: any) => (
                          <option key={odc.id} value={odc.id}>
                            {odc.code} - {odc.name} ({odc.region?.name || 'Area'})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* 3: Dropdown ODP Terfilter & Pencarian Cepat */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1 flex items-center justify-between">
                        <span>3. Pilih Titik Kotak ODP Terdekat</span>
                        <span className="text-[10px] font-semibold text-[#FC4C13] dark:text-[#FF8259]">
                          ({filteredOdpsForCreate.length} ODP cocok)
                        </span>
                      </label>
                      <select
                        value={createForm.odpId}
                        onChange={(e) => {
                          const selectedId = e.target.value;
                          const found = odpsData?.find((o: any) => o.id === selectedId);
                          setCreateForm({ ...createForm, odpId: selectedId, odpPortId: '' });
                          if (found) {
                            if (found.odcId && !createOdcId) setCreateOdcId(found.odcId);
                            if (found.odc?.region?.id && !createRegionId) setCreateRegionId(found.odc.region.id);
                          }
                        }}
                        className="w-full px-3 py-2.5 bg-white dark:bg-[#1D1D1D] border-2 border-neutral-200 dark:border-neutral-700 rounded-xl text-xs font-bold focus:ring-2 focus:ring-[#FC4C13]/25 focus:border-[#FC4C13] text-neutral-950 dark:text-neutral-100 shadow-xs"
                      >
                        <option value="">-- Pilih Kotak ODP --</option>
                        {filteredOdpsForCreate.map((odp: any) => (
                          <option key={odp.id} value={odp.id} disabled={odp.isFull}>
                            {odp.code} - {odp.name} [{odp.odc?.code || 'ODC'}] • Sisa: {odp.availablePorts}/{odp.totalPorts} port {odp.isFull ? '(PENUH)' : ''}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">
                        Cari Cepat Kode / Lokasi Tiang ODP
                      </label>
                      <div className="relative">
                        <Search className="h-4 w-4 absolute left-3 top-3 text-neutral-600 dark:text-neutral-400" />
                        <input
                          type="text"
                          placeholder="Ketik kode ODP atau nama jalan..."
                          value={createOdpSearch}
                          onChange={(e) => setCreateOdpSearch(e.target.value)}
                          className="w-full pl-9 pr-3 py-2.5 bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs focus:ring-2 focus:ring-[#FC4C13]/25 focus:border-[#FC4C13] text-neutral-950 dark:text-neutral-100 shadow-xs"
                        />
                      </div>
                    </div>
                  </div>

                  {/* 4: Pemilihan Port ODP dengan Kontras Tinggi + Visual Grid */}
                  {createForm.odpId && selectedCreateOdp && (
                    <div className="p-3.5 bg-white dark:bg-[#1D1D1D] rounded-xl border border-neutral-200 dark:border-neutral-800 space-y-3">
                      <div>
                        <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">
                          4. Pilih Nomor Port Distribusi ODP <span className="text-neutral-600 dark:text-neutral-400 font-normal">(Pilih Port)</span>
                        </label>
                        <select
                          value={createForm.odpPortId}
                          onChange={(e) => setCreateForm({ ...createForm, odpPortId: e.target.value })}
                          className="w-full px-3 py-2 bg-white dark:bg-[#1D1D1D] border-2 border-neutral-200 dark:border-neutral-700 rounded-xl text-xs font-bold focus:ring-2 focus:ring-[#FC4C13]/25 focus:border-[#FC4C13] text-neutral-950 dark:text-neutral-100 shadow-xs"
                        >
                          <option value="">-- Pilih Nomor Port --</option>
                          {selectedCreateOdp.ports?.map((p: any) => {
                            const isUsed = p.isUsed;
                            return (
                              <option
                                key={p.id}
                                value={p.id}
                                disabled={isUsed}
                                style={
                                  isUsed
                                    ? { fontWeight: 400, color: '#94a3b8', backgroundColor: '#f8fafc' }
                                    : { fontWeight: 800, color: '#047857', backgroundColor: '#ecfdf5' }
                                }
                              >
                                {isUsed
                                  ? `🔒 Port ${p.portNumber} — TERPAKAI (Penuh)`
                                  : `🟢 Port ${p.portNumber} — TERSEDIA (Siap Pakai)`}
                              </option>
                            );
                          })}
                        </select>
                      </div>

                      {/* Visual Port Grid */}
                      {selectedCreateOdp.ports && selectedCreateOdp.ports.length > 0 && (
                        <div className="pt-2 border-t border-neutral-200 dark:border-neutral-800">
                          <div className="text-[11px] font-bold text-neutral-900 dark:text-neutral-200 mb-2 flex items-center justify-between">
                            <span>Alokasi Cepat Port ODP ({selectedCreateOdp.code}):</span>
                            <span className="text-[10px] font-bold text-emerald-800 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-500/15 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-500/30">
                              {selectedCreateOdp.availablePorts} Port Tersedia
                            </span>
                          </div>
                          <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
                            {selectedCreateOdp.ports.map((p: any) => {
                              const isUsed = p.isUsed;
                              const isSelected = createForm.odpPortId === p.id;
                              return (
                                <button
                                  key={p.id}
                                  type="button"
                                  disabled={isUsed}
                                  onClick={() => setCreateForm({ ...createForm, odpPortId: p.id })}
                                  className={`py-2 px-1 rounded-xl text-xs font-bold transition-all flex flex-col items-center justify-center border-2 ${
                                    isUsed
                                      ? 'bg-neutral-100 dark:bg-[#262626] border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-400 opacity-50 cursor-not-allowed line-through'
                                      : isSelected
                                      ? 'bg-sky-600 border-[#FC4C13]/60 text-white shadow-md ring-2 ring-sky-400/40 scale-105'
                                      : 'bg-emerald-50 dark:bg-emerald-500/10 hover:bg-emerald-500/15 border-emerald-400 dark:border-emerald-500/50 text-emerald-800 dark:text-emerald-300 font-extrabold hover:scale-105 cursor-pointer shadow-xs'
                                  }`}
                                >
                                  <span className="font-mono text-[11px]">Port {p.portNumber}</span>
                                  <span className="text-[8px] uppercase tracking-wider font-semibold">
                                    {isUsed ? 'Penuh' : isSelected ? '✓ Dipilih' : 'Kosong'}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* ------------------------------------------------------------- */}
                {/* BAGIAN E: INFORMASI ALAT & PERANGKAT (CPE / ONT)              */}
                {/* ------------------------------------------------------------- */}
                <div className="bg-neutral-50 dark:bg-[#161616] p-4 sm:p-5 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-3.5">
                  <div className="flex items-center gap-2 border-b border-neutral-200 dark:border-neutral-800 pb-2.5">
                    <Router className="h-4 w-4 text-[#FC4C13]" />
                    <span className="font-bold text-neutral-950 dark:text-neutral-100 text-xs uppercase tracking-wide">
                      E. Informasi Alat & Perangkat (CPE / ONT)
                    </span>
                    <span className="text-[10px] text-neutral-600 dark:text-neutral-400 ml-auto">Modem & Kabel</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Merek & Tipe Modem ONT</label>
                      <input
                        type="text"
                        name="clean_device_model"
                        autoComplete="off"
                        placeholder="misal: ZTE F609, Huawei HG8245H5"
                        value={createForm.deviceModel}
                        onChange={(e) => setCreateForm({ ...createForm, deviceModel: e.target.value })}
                        className="w-full px-3.5 py-2.5 bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs font-medium text-neutral-950 dark:text-neutral-100 shadow-xs"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Nomor Seri (Serial Number / SN)</label>
                      <input
                        type="text"
                        name="clean_device_sn"
                        autoComplete="off"
                        placeholder="misal: ZTEGC8923401"
                        value={createForm.deviceSerialNumber}
                        onChange={(e) => setCreateForm({ ...createForm, deviceSerialNumber: e.target.value })}
                        className="w-full px-3.5 py-2.5 bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs font-mono font-semibold uppercase text-neutral-950 dark:text-neutral-100 shadow-xs"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Informasi Kabel FO / LAN</label>
                      <input
                        type="text"
                        name="clean_cable"
                        autoComplete="off"
                        placeholder="misal: Dropcore FO 75m + LAN Cat6 10m"
                        value={createForm.cableDetails}
                        onChange={(e) => setCreateForm({ ...createForm, cableDetails: e.target.value })}
                        className="w-full px-3.5 py-2.5 bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs text-neutral-950 dark:text-neutral-100 shadow-xs"
                      />
                    </div>
                  </div>
                </div>

                {/* Footer Modal Actions */}
                <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={resetCreateForm}
                    className="text-xs text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-neutral-100 hover:underline cursor-pointer"
                  >
                    Kosongkan Formulir
                  </button>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setIsCreateModalOpen(false)}
                      className="px-4 py-2.5 bg-white hover:bg-neutral-50 dark:hover:bg-neutral-200 text-neutral-950 font-semibold rounded-xl cursor-pointer transition-colors"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={createCustomerMutation.isPending}
                      className="px-6 py-2.5 bg-[#FC4C13] hover:bg-[#e0400d] text-white font-bold rounded-xl flex items-center gap-1.5 shadow-sm disabled:opacity-50 cursor-pointer active:scale-95"
                    >
                      <Save className="h-4 w-4" />
                      <span>{createCustomerMutation.isPending ? 'Mendaftarkan...' : 'Simpan Pelanggan'}</span>
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* ========================================================================= */}
      {/* MODAL 2: EDIT DATA PELANGGAN (PORTAL TO BODY - FULL BLUR)                 */}
      {/* ========================================================================= */}
      {editingCustomer &&
        createPortal(
          <div className="fixed inset-0 z-[9999] bg-slate-950/60 dark:bg-black/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200">
            <div className="bg-white dark:bg-[#1D1D1D] rounded-3xl max-w-4xl w-full p-6 sm:p-7 shadow-2xl space-y-5 my-8 max-h-[92vh] overflow-y-auto border border-neutral-200 dark:border-neutral-800">
              <div className="flex items-center justify-between border-b pb-3.5 border-neutral-200 dark:border-neutral-800">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-2xl bg-[#FC4C13]/15 text-[#FC4C13] border border-[#FC4C13]/30 flex items-center justify-center font-bold">
                    <Pencil className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-neutral-950 dark:text-neutral-100 text-base">Edit Data Pelanggan FTTH</h3>
                    <p className="text-xs text-neutral-600 dark:text-neutral-400 font-mono">
                      ID: {editingCustomer.customerNumber} • Terdaftar sejak{' '}
                      {new Date(editingCustomer.createdAt).toLocaleDateString('id-ID')}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingCustomer(null)}
                  className="h-8 w-8 rounded-full bg-neutral-100 dark:bg-[#262626] hover:bg-neutral-200 dark:hover:bg-[#303030] text-neutral-800 dark:text-neutral-300 flex items-center justify-center text-base font-bold transition-all cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setEditError(null);
                  const hasNewPwd = Boolean(editForm.newPassword || editForm.confirmNewPassword);
                  if (hasNewPwd) {
                    if (!editForm.newPassword || editForm.newPassword.length < 6) {
                      setEditError('Password baru pelanggan minimal 6 karakter');
                      return;
                    }
                    if (editForm.newPassword !== editForm.confirmNewPassword) {
                      setEditError('Konfirmasi password baru pelanggan tidak identik');
                      return;
                    }
                  }
                  const { newPassword, confirmNewPassword, pppoePassword, ...restPayload } = editForm;
                  if (pppoePassword && pppoePassword.length < 4) {
                    setEditError('Password PPPoE minimal 4 karakter');
                    return;
                  }
                  const finalPayload: any = { ...restPayload };
                  if (hasNewPwd) {
                    finalPayload.newPassword = newPassword;
                    finalPayload.confirmNewPassword = confirmNewPassword;
                  }
                  if (pppoePassword) {
                    finalPayload.pppoePassword = pppoePassword;
                  }
                  updateCustomerMutation.mutate({
                    id: editingCustomer.id,
                    payload: finalPayload
                  });
                }}
                autoComplete="off"
                spellCheck={false}
                className="space-y-5 text-xs"
              >
                {editError && (
                  <div className="p-3 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 rounded-xl text-xs flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 flex-shrink-0" />
                    <span>{editError}</span>
                  </div>
                )}
                {/* BAGIAN A: DATA DIRI */}
                <div className="bg-neutral-50 dark:bg-[#161616] p-4 sm:p-5 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-3.5">
                  <div className="flex items-center gap-2 border-b border-neutral-200 dark:border-neutral-800 pb-2.5">
                    <User className="h-4 w-4 text-[#FC4C13]" />
                    <span className="font-bold text-neutral-950 dark:text-neutral-100 text-xs uppercase tracking-wide">
                      A. Informasi Data Diri Pemohon
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Nama Lengkap</label>
                      <input
                        type="text"
                        required
                        name="edit_fullname"
                        autoComplete="off"
                        value={editForm.fullName}
                        onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
                        className="w-full px-3.5 py-2 bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-700 rounded-xl focus:ring-2 focus:ring-[#FC4C13]/25 focus:border-[#FC4C13] font-medium"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Nomor WhatsApp Aktif</label>
                      <input
                        type="tel"
                        required
                        name="edit_phone"
                        autoComplete="off"
                        maxLength={16}
                        value={editForm.phone}
                        onChange={(e) => handlePhoneInput(e.target.value, 'phone')}
                        className="w-full px-3.5 py-2 bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-700 rounded-xl font-mono focus:ring-2 focus:ring-[#FC4C13]/25 focus:border-[#FC4C13] font-semibold"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Telepon Alternatif (Opsional)</label>
                      <input
                        type="tel"
                        name="edit_alt_phone"
                        autoComplete="off"
                        maxLength={16}
                        value={editForm.altPhone}
                        onChange={(e) => handlePhoneInput(e.target.value, 'altPhone')}
                        className="w-full px-3.5 py-2 bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-700 rounded-xl font-mono"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Email Pelanggan</label>
                      <input
                        type="email"
                        name="edit_email"
                        autoComplete="off"
                        value={editForm.email}
                        onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                        className="w-full px-3.5 py-2 bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-700 rounded-xl"
                      />
                    </div>
                  </div>
                </div>

                {/* BAGIAN B: ALAMAT PEMASANGAN (SESUAI GAMBAR 2) */}
                <div className="bg-neutral-50 dark:bg-[#161616] p-4 sm:p-5 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-3.5">
                  <div className="flex items-center gap-2 border-b border-neutral-200 dark:border-neutral-800 pb-2.5">
                    <MapPin className="h-4 w-4 text-[#FC4C13]" />
                    <span className="font-bold text-neutral-950 dark:text-neutral-100 text-xs uppercase tracking-wide">
                      B. Alamat Pemasangan Jaringan FTTH
                    </span>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Alamat Lengkap Lokasi Rumah / Kantor *</label>
                      <textarea
                        rows={2}
                        required
                        name="edit_address"
                        autoComplete="off"
                        value={editForm.installationAddress}
                        onChange={(e) => setEditForm({ ...editForm, installationAddress: e.target.value })}
                        className="w-full px-3.5 py-2 bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-700 rounded-xl"
                      />
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                      <div>
                        <label className="block font-semibold text-neutral-900 dark:text-neutral-200 mb-1">RT / RW</label>
                        <input
                          type="text"
                          name="edit_rtrw"
                          autoComplete="off"
                          value={editForm.rtRw}
                          onChange={(e) => setEditForm({ ...editForm, rtRw: e.target.value })}
                          className="w-full px-3 py-2 bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs"
                        />
                      </div>

                      <div>
                        <label className="block font-semibold text-neutral-900 dark:text-neutral-200 mb-1">Kelurahan / Desa</label>
                        <input
                          type="text"
                          name="edit_village"
                          autoComplete="off"
                          value={editForm.village}
                          onChange={(e) => setEditForm({ ...editForm, village: e.target.value })}
                          className="w-full px-3 py-2 bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs"
                        />
                      </div>

                      <div>
                        <label className="block font-semibold text-neutral-900 dark:text-neutral-200 mb-1">Kecamatan</label>
                        <input
                          type="text"
                          name="edit_district"
                          autoComplete="off"
                          value={editForm.district}
                          onChange={(e) => setEditForm({ ...editForm, district: e.target.value })}
                          className="w-full px-3 py-2 bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs"
                        />
                      </div>

                      <div>
                        <label className="block font-semibold text-neutral-900 dark:text-neutral-200 mb-1">Paket Layanan</label>
                        <select
                          value={editForm.packageId}
                          onChange={(e) => setEditForm({ ...editForm, packageId: e.target.value })}
                          className="w-full px-3 py-2 bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-700 rounded-xl font-medium text-xs"
                        >
                          <option value="">-- Tetap --</option>
                          {(packages || [])
                            .filter((pkg: any) => {
                              if (pkg.id === editForm.packageId) return true;
                              if (!editRegionId) return true;
                              const rIds: string[] = pkg.regionIds || [];
                              return rIds.length === 0 || rIds.includes(editRegionId);
                            })
                            .map((pkg: any) => (
                              <option key={pkg.id} value={pkg.id}>
                                {pkg.name} ({pkg.speedMbps} Mbps)
                                {pkg.regions?.length > 0 ? ` [Khusus: ${pkg.regions.map((r: any) => r.name).join(', ')}]` : ''}
                              </option>
                            ))}
                        </select>
                      </div>
                    </div>
                  </div>
                </div>

                {/* BAGIAN D: PENUGASAN ODP & PORT (HIERARKI BERTINGKAT) */}
                <div className="bg-neutral-50 dark:bg-[#161616] p-4 sm:p-5 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-3.5">
                  <div className="flex items-center gap-2 border-b border-neutral-200 dark:border-neutral-800 pb-2.5">
                    <Network className="h-4 w-4 text-[#FC4C13]" />
                    <span className="font-bold text-neutral-950 dark:text-neutral-100 text-xs uppercase tracking-wide">
                      D. Penugasan ODP & Port Distribusi FTTH
                    </span>
                    <span className="text-[10px] text-[#FC4C13] dark:text-[#FF8259] ml-auto font-medium">
                      Filter Bertingkat: Wilayah → ODC → ODP → Port
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">1. Filter Wilayah</label>
                      <select
                        value={editRegionId}
                        onChange={(e) => {
                          setEditRegionId(e.target.value);
                          setEditOdcId('');
                          setEditForm({ ...editForm, odpId: '', odpPortId: '' });
                        }}
                        className="w-full px-3 py-2 bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-[#FC4C13]/25 focus:border-[#FC4C13] text-neutral-950 dark:text-neutral-100 shadow-xs"
                      >
                        <option value="">-- Semua Wilayah --</option>
                        {regionsData?.map((r: any) => (
                          <option key={r.id} value={r.id}>
                            {r.code} - {r.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">2. Filter Kotak ODC Induk</label>
                      <select
                        value={editOdcId}
                        onChange={(e) => {
                          setEditOdcId(e.target.value);
                          setEditForm({ ...editForm, odpId: '', odpPortId: '' });
                        }}
                        className="w-full px-3 py-2 bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-[#FC4C13]/25 focus:border-[#FC4C13] text-neutral-950 dark:text-neutral-100 shadow-xs"
                      >
                        <option value="">
                          {editRegionId ? '-- Semua ODC di Wilayah Ini --' : '-- Semua ODC Induk --'}
                        </option>
                        {filteredOdcsForEdit?.map((odc: any) => (
                          <option key={odc.id} value={odc.id}>
                            {odc.code} - {odc.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1 flex items-center justify-between">
                        <span>3. Titik Kotak ODP</span>
                        <span className="text-[10px] text-neutral-600 dark:text-neutral-400">
                          ({filteredOdpsForEdit.length} ODP cocok)
                        </span>
                      </label>
                      <select
                        value={editForm.odpId}
                        onChange={(e) => {
                          const selectedId = e.target.value;
                          const found = odpsData?.find((o: any) => o.id === selectedId);
                          setEditForm({ ...editForm, odpId: selectedId, odpPortId: '' });
                          if (found) {
                            if (found.odcId && !editOdcId) setEditOdcId(found.odcId);
                            if (found.odc?.region?.id && !editRegionId) setEditRegionId(found.odc.region.id);
                          }
                        }}
                        className="w-full px-3 py-2 bg-white dark:bg-[#1D1D1D] border-2 border-neutral-200 dark:border-neutral-700 rounded-xl text-xs font-bold focus:ring-2 focus:ring-[#FC4C13]/25 focus:border-[#FC4C13] text-neutral-950 dark:text-neutral-100 shadow-xs"
                      >
                        <option value="">-- Belum Terhubung / Lepas ODP --</option>
                        {filteredOdpsForEdit.map((odp: any) => (
                          <option key={odp.id} value={odp.id}>
                            {odp.code} - {odp.name} [{odp.odc?.code || 'ODC'}] • Sisa: {odp.availablePorts}/{odp.totalPorts} port
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Cari Cepat Kode ODP</label>
                      <div className="relative">
                        <Search className="h-3.5 w-3.5 absolute left-3 top-2.5 text-neutral-600 dark:text-neutral-400" />
                        <input
                          type="text"
                          placeholder="Ketik kode ODP..."
                          value={editOdpSearch}
                          onChange={(e) => setEditOdpSearch(e.target.value)}
                          className="w-full pl-8 pr-3 py-2 bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs text-neutral-950 dark:text-neutral-100"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Port Selection */}
                  {editForm.odpId && selectedEditOdp && (
                    <div className="p-3 bg-white dark:bg-[#1D1D1D] rounded-xl border border-neutral-200 dark:border-neutral-800 space-y-3">
                      <div>
                        <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">4. Nomor Port Distribusi</label>
                        <select
                          value={editForm.odpPortId}
                          onChange={(e) => setEditForm({ ...editForm, odpPortId: e.target.value })}
                          className="w-full px-3 py-2 bg-white dark:bg-[#1D1D1D] border-2 border-neutral-200 dark:border-neutral-700 rounded-xl text-xs font-bold focus:ring-2 focus:ring-[#FC4C13]/25 focus:border-[#FC4C13] text-neutral-950 dark:text-neutral-100 shadow-xs"
                        >
                          <option value="">-- Pilih Nomor Port --</option>
                          {selectedEditOdp.ports?.map((p: any) => {
                            const isCurrentPort = p.id === editingCustomer?.activeService?.odpPortId;
                            const isUsedByOther = p.isUsed && !isCurrentPort;
                            return (
                              <option
                                key={p.id}
                                value={p.id}
                                disabled={isUsedByOther}
                                style={
                                  isCurrentPort
                                    ? { fontWeight: 800, color: '#0284c7', backgroundColor: '#f0f9ff' }
                                    : isUsedByOther
                                    ? { fontWeight: 400, color: '#94a3b8', backgroundColor: '#f8fafc' }
                                    : { fontWeight: 800, color: '#047857', backgroundColor: '#ecfdf5' }
                                }
                              >
                                {isCurrentPort
                                  ? `🔵 Port ${p.portNumber} — PORT SAAT INI (Terhubung)`
                                  : isUsedByOther
                                  ? `🔒 Port ${p.portNumber} — TERPAKAI (Penuh)`
                                  : `🟢 Port ${p.portNumber} — TERSEDIA (Siap Pakai)`}
                              </option>
                            );
                          })}
                        </select>
                      </div>

                      {/* Visual Port Grid */}
                      {selectedEditOdp.ports && selectedEditOdp.ports.length > 0 && (
                        <div className="pt-2 border-t border-neutral-200 dark:border-neutral-800">
                          <div className="text-[11px] font-bold text-neutral-900 dark:text-neutral-200 mb-2 flex items-center justify-between">
                            <span>Klik tombol port di bawah untuk memilih langsung:</span>
                            <span className="text-[10px] font-bold text-emerald-800 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-500/15 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-500/30">
                              {selectedEditOdp.availablePorts} Port Tersedia
                            </span>
                          </div>
                          <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
                            {selectedEditOdp.ports.map((p: any) => {
                              const isCurrentPort = p.id === editingCustomer?.activeService?.odpPortId;
                              const isUsedByOther = p.isUsed && !isCurrentPort;
                              const isSelected = editForm.odpPortId === p.id;
                              return (
                                <button
                                  key={p.id}
                                  type="button"
                                  disabled={isUsedByOther}
                                  onClick={() => setEditForm({ ...editForm, odpPortId: p.id })}
                                  className={`py-2 px-1 rounded-xl text-xs font-bold transition-all flex flex-col items-center justify-center border-2 ${
                                    isUsedByOther
                                      ? 'bg-neutral-100 dark:bg-[#262626] border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-400 opacity-50 cursor-not-allowed line-through'
                                      : isSelected
                                      ? 'bg-sky-600 border-[#FC4C13]/60 text-white shadow-md ring-2 ring-sky-400/40 scale-105'
                                      : isCurrentPort
                                      ? 'bg-neutral-100 dark:bg-[#262626] border-[#FC4C13]/60 text-sky-800 dark:text-sky-300 hover:bg-neutral-200 dark:hover:bg-[#333333] cursor-pointer'
                                      : 'bg-emerald-50 dark:bg-emerald-500/10 hover:bg-emerald-500/15 border-emerald-400 dark:border-emerald-500/50 text-emerald-800 dark:text-emerald-300 font-extrabold hover:scale-105 cursor-pointer shadow-xs'
                                  }`}
                                >
                                  <span className="font-mono text-[11px]">Port {p.portNumber}</span>
                                  <span className="text-[8px] uppercase tracking-wider font-semibold">
                                    {isUsedByOther ? 'Penuh' : isSelected ? '✓ Dipilih' : isCurrentPort ? 'Aktif' : 'Tersedia'}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {editForm.odpPortId && (
                        <div className="text-[11px] text-emerald-800 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-500/15 px-3 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-500/30 flex items-center justify-between font-medium">
                          <div className="flex items-center gap-1.5">
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
                            <span>
                              Terhubung ke ODP: <strong className="font-mono text-emerald-900 dark:text-emerald-200">{selectedEditOdp.code}</strong> • Port:{' '}
                              <strong className="font-mono text-emerald-900 dark:text-emerald-200">
                                {selectedEditOdp.ports?.find((p: any) => p.id === editForm.odpPortId)?.portNumber}
                              </strong>
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setEditForm({ ...editForm, odpPortId: '' })}
                            className="text-[10px] text-rose-600 dark:text-rose-400 hover:underline font-semibold cursor-pointer"
                          >
                            Lepas Port
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* BAGIAN E: PERANGKAT MODEM */}
                <div className="bg-neutral-50 dark:bg-[#161616] p-4 sm:p-5 rounded-2xl border border-neutral-200 dark:border-neutral-700 space-y-3.5">
                  <div className="flex items-center gap-2 border-b border-neutral-200 dark:border-neutral-800 pb-2">
                    <Router className="h-4 w-4 text-[#FC4C13]" />
                    <span className="font-bold text-neutral-950 dark:text-neutral-100 text-xs uppercase tracking-wide">
                      E. Informasi Alat & Perangkat (CPE / ONT)
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Nama Modem / Merek & Tipe</label>
                      <input
                        type="text"
                        name="edit_device_model"
                        autoComplete="off"
                        placeholder="Contoh: ZTE F609, Huawei HG8245H5..."
                        value={editForm.deviceModel}
                        onChange={(e) => setEditForm({ ...editForm, deviceModel: e.target.value })}
                        className="w-full px-3 py-2 bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs font-medium text-neutral-950 dark:text-neutral-100 shadow-xs"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Nomor Seri (Serial Number / SN)</label>
                      <input
                        type="text"
                        name="edit_device_sn"
                        autoComplete="off"
                        placeholder="Contoh: ZTEGC8923401..."
                        value={editForm.deviceSerialNumber}
                        onChange={(e) => setEditForm({ ...editForm, deviceSerialNumber: e.target.value })}
                        className="w-full px-3 py-2 bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs font-mono font-semibold focus:ring-2 focus:ring-[#FC4C13]/25 focus:border-[#FC4C13] text-neutral-950 dark:text-neutral-100 uppercase shadow-xs"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Informasi Kabel FO / LAN</label>
                      <input
                        type="text"
                        name="edit_cable"
                        autoComplete="off"
                        placeholder="Contoh: Dropcore FO 85 meter + LAN Cat6 10 meter"
                        value={editForm.cableDetails}
                        onChange={(e) => setEditForm({ ...editForm, cableDetails: e.target.value })}
                        className="w-full px-3 py-2 bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs font-medium text-neutral-950 dark:text-neutral-100 shadow-xs"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">
                        Username PPPoE Secret
                      </label>
                      <input
                        type="text"
                        name="edit_pppoe_username"
                        autoComplete="off"
                        placeholder="Contoh: neko_budi01"
                        value={editForm.pppoeUsername}
                        onChange={(e) =>
                          setEditForm({ ...editForm, pppoeUsername: e.target.value.replace(/\s+/g, '') })
                        }
                        className="w-full px-3 py-2 bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs font-mono font-semibold text-neutral-950 dark:text-neutral-100 shadow-xs"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">
                        Password PPPoE Secret
                      </label>
                      <div className="relative">
                        <input
                          type={showEditPppoePwd ? 'text' : 'password'}
                          name="edit_pppoe_password"
                          autoComplete="new-password"
                          placeholder="Kosongkan jika tidak diubah"
                          value={editForm.pppoePassword}
                          onChange={(e) => setEditForm({ ...editForm, pppoePassword: e.target.value })}
                          className="w-full px-3 py-2 pr-9 bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs font-mono text-neutral-950 dark:text-neutral-100 shadow-xs"
                        />
                        <button
                          type="button"
                          onClick={() => setShowEditPppoePwd((v) => !v)}
                          className="absolute right-2.5 top-2 text-neutral-500 hover:text-neutral-800 dark:hover:text-white cursor-pointer"
                          title={showEditPppoePwd ? 'Sembunyikan' : 'Tampilkan'}
                        >
                          {showEditPppoePwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* BAGIAN F: GANTI PASSWORD PORTAL PELANGGAN (KHUSUS OWNER) */}
                {isOwner && (
                  <div className="bg-neutral-50 dark:bg-[#161616] p-4 sm:p-5 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-3.5">
                    <div className="flex items-center justify-between gap-2 border-b border-neutral-200 dark:border-neutral-800 pb-2.5">
                      <div className="flex items-center gap-2">
                        <Lock className="h-4 w-4 text-[#FC4C13]" />
                        <span className="font-bold text-neutral-950 dark:text-neutral-100 text-xs uppercase tracking-wide">
                          F. Ganti Password Login Portal Pelanggan
                        </span>
                      </div>
                      {(editForm.newPassword || editForm.confirmNewPassword) && (
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            editForm.newPassword === editForm.confirmNewPassword &&
                            editForm.newPassword.length >= 6
                              ? 'bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                              : 'bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300'
                          }`}
                        >
                          {editForm.newPassword.length < 6
                            ? 'Minimal 6 karakter'
                            : editForm.newPassword === editForm.confirmNewPassword
                            ? '✓ Password baru cocok'
                            : '✕ Password belum sama'}
                        </span>
                      )}
                    </div>

                    <p className="text-[11px] text-neutral-600 dark:text-neutral-400">
                      Opsional — kosongkan kedua kolom ini jika tidak ingin mengubah password login portal pelanggan.
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">
                          Password Baru Pelanggan
                        </label>
                        <div className="relative">
                          <input
                            type={showEditPwd ? 'text' : 'password'}
                            name="edit_new_password"
                            autoComplete="new-password"
                            placeholder="Minimal 6 karakter (opsional)"
                            value={editForm.newPassword}
                            onChange={(e) => setEditForm({ ...editForm, newPassword: e.target.value })}
                            className="w-full pl-3.5 pr-10 py-2 bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-700 rounded-xl font-mono text-xs focus:ring-2 focus:ring-[#FC4C13]/25 focus:border-[#FC4C13] text-neutral-950 dark:text-neutral-100 shadow-xs"
                          />
                          <button
                            type="button"
                            onClick={() => setShowEditPwd((prev) => !prev)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-200 cursor-pointer"
                          >
                            {showEditPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">
                          Ulangi Password Baru
                        </label>
                        <div className="relative">
                          <input
                            type={showEditConfirmPwd ? 'text' : 'password'}
                            name="edit_confirm_new_password"
                            autoComplete="new-password"
                            placeholder="Ketik ulang password baru harus identik"
                            value={editForm.confirmNewPassword}
                            onChange={(e) => setEditForm({ ...editForm, confirmNewPassword: e.target.value })}
                            className="w-full pl-3.5 pr-10 py-2 bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-700 rounded-xl font-mono text-xs focus:ring-2 focus:ring-[#FC4C13]/25 focus:border-[#FC4C13] text-neutral-950 dark:text-neutral-100 shadow-xs"
                          />
                          <button
                            type="button"
                            onClick={() => setShowEditConfirmPwd((prev) => !prev)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-200 cursor-pointer"
                          >
                            {showEditConfirmPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingCustomer(null)}
                    className="px-4 py-2 bg-white hover:bg-neutral-50 dark:hover:bg-neutral-200 text-neutral-950 font-semibold rounded-xl cursor-pointer transition-colors"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={updateCustomerMutation.isPending}
                    className="px-5 py-2 bg-[#FC4C13] hover:bg-[#e0400d] text-white font-semibold rounded-xl flex items-center gap-1.5 shadow-sm disabled:opacity-50 cursor-pointer"
                  >
                    <Save className="h-4 w-4" />
                    <span>{updateCustomerMutation.isPending ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* ========================================================================= */}
      {/* MODAL 3: KELOLA STATUS (PORTAL TO BODY - FULL BLUR)                       */}
      {/* ========================================================================= */}
      {activeCustomerForAction &&
        createPortal(
          <div className="fixed inset-0 z-[9999] bg-slate-950/60 dark:bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200">
            <div className="bg-white dark:bg-[#1D1D1D] rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 border border-neutral-200 dark:border-neutral-800">
              <div className="flex items-center justify-between border-b pb-3 border-neutral-200 dark:border-neutral-800">
                <div>
                  <h3 className="font-bold text-neutral-950 dark:text-neutral-100 text-base">Kelola Status Pelanggan</h3>
                  <p className="text-xs text-neutral-600 dark:text-neutral-400">
                    {activeCustomerForAction.fullName} ({activeCustomerForAction.customerNumber})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveCustomerForAction(null)}
                  className="h-8 w-8 rounded-full bg-neutral-100 dark:bg-[#262626] hover:bg-neutral-200 dark:hover:bg-[#303030] text-neutral-800 dark:text-neutral-300 flex items-center justify-center text-base font-bold transition-all cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-900 dark:text-neutral-200 mb-1">Alasan / Catatan Aksi</label>
                <textarea
                  rows={2}
                  placeholder="misal: Konfirmasi pemasangan selesai / penunggakan tagihan..."
                  value={statusActionReason}
                  onChange={(e) => setStatusActionReason(e.target.value)}
                  className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-[#FC4C13]/25 focus:border-[#FC4C13]"
                />
              </div>

              <div className="space-y-2 pt-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-400 mb-1">
                  Pilih Perubahan Status
                </div>

                {activeCustomerForAction.status !== CustomerStatus.ACTIVE && (
                  <button
                    type="button"
                    onClick={() =>
                      updateStatusMutation.mutate({
                        id: activeCustomerForAction.id,
                        status: CustomerStatus.ACTIVE,
                        reason: statusActionReason || 'Diaktifkan melalui manajemen status'
                      })
                    }
                    className="w-full py-2.5 px-3 bg-emerald-100 dark:bg-emerald-500/15 hover:bg-emerald-100 dark:hover:bg-emerald-500/25 text-emerald-800 dark:text-emerald-300 border-2 border-emerald-300 dark:border-emerald-500/40 rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                  >
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    <span>
                      {activeCustomerForAction.status === CustomerStatus.WAITING_CONFIRMATION
                        ? 'Konfirmasi & Aktifkan Layanan (Masuk Siklus Billing)'
                        : 'Aktifkan Layanan (Status Aktif)'}
                    </span>
                  </button>
                )}

                {activeCustomerForAction.status !== CustomerStatus.ISOLATED &&
                  activeCustomerForAction.status !== CustomerStatus.WAITING_CONFIRMATION && (
                    <button
                      type="button"
                      onClick={() =>
                        updateStatusMutation.mutate({
                          id: activeCustomerForAction.id,
                          status: CustomerStatus.ISOLATED,
                          reason: statusActionReason || 'Isolir karena tunggakan'
                        })
                      }
                      className="w-full py-2.5 px-3 bg-rose-50 dark:bg-rose-500/10 hover:bg-rose-50 dark:hover:bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <ShieldAlert className="h-4 w-4" />
                      <span>Isolir Layanan (Tunggakan - Tangguhkan Tagihan Baru)</span>
                    </button>
                  )}

                {activeCustomerForAction.status !== CustomerStatus.TERMINATED && (
                  <button
                    type="button"
                    onClick={() =>
                      updateStatusMutation.mutate({
                        id: activeCustomerForAction.id,
                        status: CustomerStatus.TERMINATED,
                        reason: statusActionReason || 'Putus berlangganan'
                      })
                    }
                    className="w-full py-2.5 px-3 bg-neutral-100 dark:bg-[#262626] hover:bg-neutral-200 dark:hover:bg-[#303030] text-neutral-900 dark:text-neutral-200 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <XCircle className="h-4 w-4" />
                    <span>Putus Berlangganan / Tolak (Lepas Port ODP)</span>
                  </button>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* ========================================================================= */}
      {/* MODAL 4: DETAIL PELANGGAN FTTH (LOKASI, PERANGKAT, TAGIHAN & WHATSAPP)   */}
      {/* ========================================================================= */}
      {detailCustomerId &&
        createPortal(
          (() => {
            const c = customerDetailData || detailPreviewCustomer || {};
            const svc = c.services?.[0] || null;
            const activeSvcSummary = c.activeService || null;
            const pkgName = svc?.package?.name || activeSvcSummary?.packageName || '-';
            const pkgSpeed = svc?.package?.speedMbps ?? activeSvcSummary?.speedMbps;
            const pkgFee = svc?.customMonthlyFee ?? svc?.package?.monthlyFee ?? activeSvcSummary?.monthlyFee ?? 0;
            const odpInfo = svc?.odpPort?.odp || null;
            const regionName = odpInfo?.odc?.region?.name || activeSvcSummary?.regionName || '-';
            const odcName = odpInfo?.odc ? `${odpInfo.odc.code} (${odpInfo.odc.name})` : '-';
            const odpCode = odpInfo?.code || activeSvcSummary?.odpCode || null;
            const portNum = svc?.odpPort?.portNumber ?? activeSvcSummary?.portNumber;
            const device = c.devices?.[0] || null;
            const invoices: any[] = customerDetailData?.invoices || [];
            const payments: any[] = customerDetailData?.payments || [];
            const unpaidInvoices = invoices.filter((inv) =>
              ['ISSUED', 'OVERDUE', 'PARTIALLY_PAID'].includes(inv.status)
            );
            const totalArrears = unpaidInvoices.reduce(
              (acc, inv) => acc + Number(inv.remainingAmount ?? inv.totalAmount ?? 0),
              0
            );
            const waNumber = formatWaNumber(c.phone);

            return (
              <div
                className="fixed inset-0 z-[9998] bg-slate-950/60 dark:bg-black/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-150"
                onClick={() => {
                  setDetailCustomerId(null);
                  setDetailPreviewCustomer(null);
                }}
              >
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="bg-white dark:bg-[#1D1D1D] rounded-3xl max-w-4xl w-full p-5 sm:p-7 shadow-2xl space-y-5 my-8 max-h-[92vh] overflow-y-auto border border-neutral-200 dark:border-neutral-800 text-xs"
                >
                  {/* Modal Header */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-4">
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div className="h-12 w-12 rounded-2xl bg-[#FC4C13]/15 text-[#FC4C13] border border-[#FC4C13]/30 flex items-center justify-center font-bold text-base shrink-0">
                        {(c.fullName || 'P').slice(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-bold text-neutral-950 dark:text-white text-lg truncate">
                            {c.fullName || 'Detail Pelanggan'}
                          </h3>
                          {c.status && getStatusBadge(c.status)}
                        </div>
                        <div className="flex flex-wrap items-center gap-2.5 text-neutral-600 dark:text-neutral-400 mt-1">
                          <span className="font-mono font-semibold text-neutral-800 dark:text-neutral-200">
                            ID: {c.customerNumber || '-'}
                          </span>
                          {c.customerNumber && (
                            <button
                              type="button"
                              onClick={() => copyDetailText('custNum', c.customerNumber)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-neutral-100 dark:bg-[#2A2A2A] hover:bg-neutral-200 dark:hover:bg-[#333] text-neutral-700 dark:text-neutral-300 text-[11px] font-medium cursor-pointer"
                            >
                              {copiedDetailField === 'custNum' ? (
                                <>
                                  <Check className="h-3 w-3 text-emerald-500" />
                                  <span>Tersalin</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3 w-3" />
                                  <span>Salin ID</span>
                                </>
                              )}
                            </button>
                          )}
                          {c.createdAt && (
                            <span>
                              · Terdaftar{' '}
                              {new Date(c.createdAt).toLocaleDateString('id-ID', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric'
                              })}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {waNumber && (
                        <a
                          href={`https://wa.me/${waNumber}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-semibold transition-colors"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          <span>Chat WhatsApp</span>
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          const target = customerDetailData || detailPreviewCustomer;
                          setDetailCustomerId(null);
                          setDetailPreviewCustomer(null);
                          if (target) openEditModal(target);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 bg-neutral-100 dark:bg-[#262626] hover:bg-neutral-200 dark:hover:bg-[#303030] text-neutral-900 dark:text-neutral-100 rounded-xl font-semibold cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span>Edit Data</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const target = customerDetailData || detailPreviewCustomer;
                          setDetailCustomerId(null);
                          setDetailPreviewCustomer(null);
                          if (target) setActiveCustomerForAction(target);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 bg-neutral-100 dark:bg-[#262626] hover:bg-neutral-200 dark:hover:bg-[#303030] text-neutral-900 dark:text-neutral-100 rounded-xl font-semibold cursor-pointer"
                      >
                        <ShieldAlert className="h-3.5 w-3.5" />
                        <span>Kelola Status</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDetailCustomerId(null);
                          setDetailPreviewCustomer(null);
                          setRevealedPppoe(null);
                        }}
                        className="h-8 w-8 rounded-full bg-neutral-100 dark:bg-[#262626] hover:bg-neutral-200 dark:hover:bg-[#303030] text-neutral-700 dark:text-neutral-300 flex items-center justify-center cursor-pointer"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Arrears Alert Banner */}
                  {!isLoadingDetail && customerDetailData && (
                    <div
                      className={`p-3.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                        totalArrears > 0
                          ? 'bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/30 text-rose-900 dark:text-rose-200'
                          : 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30 text-emerald-900 dark:text-emerald-200'
                      }`}
                    >
                      <div className="flex items-center gap-2 font-semibold">
                        <Receipt className="h-4 w-4 shrink-0" />
                        {totalArrears > 0 ? (
                          <span>
                            Terdapat {unpaidInvoices.length} tagihan belum lunas — Total Tunggakan:{' '}
                            <strong className="font-mono">Rp {totalArrears.toLocaleString('id-ID')}</strong>
                          </span>
                        ) : (
                          <span>Seluruh tagihan pelanggan saat ini sudah lunas (tidak ada tunggakan).</span>
                        )}
                      </div>
                      {totalArrears > 0 && waNumber && (
                        <a
                          href={`https://wa.me/${waNumber}?text=${encodeURIComponent(
                            `Halo ${c.fullName}, menginformasikan tagihan layanan internet Anda (ID: ${c.customerNumber}) sebesar Rp ${totalArrears.toLocaleString('id-ID')} belum terbayar. Mohon segera lakukan pembayaran agar layanan tetap lancar. Terima kasih.`
                          )}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 px-3 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-semibold text-[11px] self-start sm:self-center"
                        >
                          <MessageCircle className="h-3 w-3" />
                          <span>Kirim Pengingat WA</span>
                        </a>
                      )}
                    </div>
                  )}

                  {/* Info Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Kontak & Lokasi */}
                    <div className="bg-neutral-50 dark:bg-[#161616] p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-3">
                      <div className="flex items-center gap-2 font-bold text-neutral-900 dark:text-white border-b border-neutral-200 dark:border-neutral-800 pb-2">
                        <User className="h-4 w-4 text-[#FC4C13]" />
                        <span>Kontak & Alamat Pemasangan</span>
                      </div>
                      <div className="space-y-2 text-neutral-700 dark:text-neutral-300">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-neutral-500 dark:text-neutral-400">WhatsApp Utama:</span>
                          <div className="flex items-center gap-1.5 font-mono font-semibold text-neutral-950 dark:text-white">
                            <span>{c.phone || '-'}</span>
                            {c.phone && (
                              <button
                                type="button"
                                onClick={() => copyDetailText('phone', c.phone)}
                                className="p-1 rounded hover:bg-neutral-200 dark:hover:bg-[#2A2A2A] cursor-pointer"
                                title="Salin Nomor HP"
                              >
                                {copiedDetailField === 'phone' ? (
                                  <Check className="h-3 w-3 text-emerald-500" />
                                ) : (
                                  <Copy className="h-3 w-3 text-neutral-500" />
                                )}
                              </button>
                            )}
                          </div>
                        </div>
                        {c.altPhone && (
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-neutral-500 dark:text-neutral-400">Telepon Alternatif:</span>
                            <span className="font-mono text-neutral-950 dark:text-white">{c.altPhone}</span>
                          </div>
                        )}
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-neutral-500 dark:text-neutral-400">Email:</span>
                          <span className="inline-flex items-center gap-1 text-neutral-950 dark:text-white">
                            {c.email ? (
                              <>
                                <Mail className="h-3 w-3 text-neutral-400" />
                                <span>{c.email}</span>
                              </>
                            ) : (
                              '-'
                            )}
                          </span>
                        </div>
                        <div className="pt-1 border-t border-neutral-200/70 dark:border-neutral-800/70">
                          <span className="text-neutral-500 dark:text-neutral-400 block mb-1">Alamat Lengkap:</span>
                          <p className="text-neutral-950 dark:text-white font-medium leading-relaxed">
                            {c.installationAddress || '-'}
                            {(c.rtRw || c.village || c.district || c.regency) && (
                              <span className="block text-[11px] text-neutral-600 dark:text-neutral-400 mt-0.5">
                                {[
                                  c.rtRw ? `RT/RW ${c.rtRw}` : null,
                                  c.village ? `Kel. ${c.village}` : null,
                                  c.district ? `Kec. ${c.district}` : null,
                                  c.regency || null,
                                  c.province || null
                                ]
                                  .filter(Boolean)
                                  .join(', ')}
                              </span>
                            )}
                          </p>
                        </div>
                        {c.latitude != null && c.longitude != null && (
                          <div className="flex items-center justify-between gap-2 pt-1">
                            <span className="text-neutral-500 dark:text-neutral-400">Koordinat GPS:</span>
                            <a
                              href={`https://maps.google.com/?q=${c.latitude},${c.longitude}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[#FC4C13] hover:underline font-mono font-semibold"
                            >
                              <span>
                                {c.latitude}, {c.longitude}
                              </span>
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          </div>
                        )}
                        {c.notes && (
                          <div className="pt-1 border-t border-neutral-200/70 dark:border-neutral-800/70">
                            <span className="text-neutral-500 dark:text-neutral-400 block mb-0.5">Catatan:</span>
                            <p className="text-neutral-700 dark:text-neutral-300 italic">{c.notes}</p>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Paket & Topologi Jaringan */}
                    <div className="bg-neutral-50 dark:bg-[#161616] p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-3">
                      <div className="flex items-center gap-2 font-bold text-neutral-900 dark:text-white border-b border-neutral-200 dark:border-neutral-800 pb-2">
                        <Network className="h-4 w-4 text-[#FC4C13]" />
                        <span>Layanan, ODP & Perangkat ONT</span>
                      </div>
                      <div className="space-y-2 text-neutral-700 dark:text-neutral-300">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-neutral-500 dark:text-neutral-400">Paket Layanan:</span>
                          <span className="font-bold text-neutral-950 dark:text-white">
                            {pkgName} {pkgSpeed ? `(${pkgSpeed} Mbps)` : ''}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-neutral-500 dark:text-neutral-400">Tarif Bulanan:</span>
                          <span className="font-bold font-mono text-[#FC4C13]">
                            Rp {Number(pkgFee || 0).toLocaleString('id-ID')}/bln
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-neutral-500 dark:text-neutral-400">Wilayah Layanan:</span>
                          <span className="font-medium text-neutral-950 dark:text-white">{regionName}</span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-neutral-500 dark:text-neutral-400">ODC Induk:</span>
                          <span className="font-mono text-neutral-950 dark:text-white">{odcName}</span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-neutral-500 dark:text-neutral-400">ODP & Port:</span>
                          <span className="font-mono font-semibold text-neutral-950 dark:text-white">
                            {odpCode ? `${odpCode} · Port ${portNum}` : 'Belum terhubung ODP'}
                          </span>
                        </div>
                        <div className="pt-2 border-t border-neutral-200/70 dark:border-neutral-800/70 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-neutral-500 dark:text-neutral-400">PPPoE Username:</span>
                            <div className="inline-flex items-center gap-1.5">
                              <span className="font-mono font-semibold text-neutral-950 dark:text-white">
                                {svc?.pppoeUsername || c.activeService?.pppoeUsername || '-'}
                              </span>
                              {(svc?.pppoeUsername || c.activeService?.pppoeUsername) && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    copyDetailText(
                                      'pppoeUser',
                                      svc?.pppoeUsername || c.activeService?.pppoeUsername
                                    )
                                  }
                                  className="text-neutral-400 hover:text-[#FC4C13] cursor-pointer"
                                  title="Salin username PPPoE"
                                >
                                  {copiedDetailField === 'pppoeUser' ? (
                                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                                  ) : (
                                    <Copy className="h-3.5 w-3.5" />
                                  )}
                                </button>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-neutral-500 dark:text-neutral-400">PPPoE Password:</span>
                            {svc?.hasPppoePassword || c.activeService?.hasPppoePassword ? (
                              <div className="inline-flex items-center gap-1.5">
                                <span className="font-mono text-neutral-950 dark:text-white">
                                  {revealedPppoe?.customerId === c.id
                                    ? revealedPppoe?.password || '-'
                                    : '••••••••'}
                                </span>
                                {canRevealPppoe && (
                                  <>
                                    <button
                                      type="button"
                                      disabled={loadingPppoeReveal}
                                      onClick={() => handleToggleRevealPppoe(c.id)}
                                      className="text-neutral-400 hover:text-[#FC4C13] cursor-pointer disabled:opacity-50"
                                      title={
                                        revealedPppoe?.customerId === c.id
                                          ? 'Sembunyikan password'
                                          : 'Lihat password (tercatat di Audit Log)'
                                      }
                                    >
                                      {revealedPppoe?.customerId === c.id ? (
                                        <EyeOff className="h-3.5 w-3.5" />
                                      ) : (
                                        <Eye className="h-3.5 w-3.5" />
                                      )}
                                    </button>
                                    {revealedPppoe?.customerId === c.id && revealedPppoe?.password && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          copyDetailText('pppoePass', revealedPppoe.password!)
                                        }
                                        className="text-neutral-400 hover:text-[#FC4C13] cursor-pointer"
                                        title="Salin password PPPoE"
                                      >
                                        {copiedDetailField === 'pppoePass' ? (
                                          <Check className="h-3.5 w-3.5 text-emerald-500" />
                                        ) : (
                                          <Copy className="h-3.5 w-3.5" />
                                        )}
                                      </button>
                                    )}
                                  </>
                                )}
                              </div>
                            ) : (
                              <span className="text-neutral-400 italic">Belum diisi</span>
                            )}
                          </div>
                        </div>
                        <div className="pt-2 border-t border-neutral-200/70 dark:border-neutral-800/70 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-neutral-500 dark:text-neutral-400">Perangkat ONT:</span>
                            <span className="font-semibold text-neutral-950 dark:text-white">
                              {device?.brandModel || '-'}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-neutral-500 dark:text-neutral-400">Serial Number (SN):</span>
                            <span className="font-mono text-neutral-950 dark:text-white">
                              {device?.serialNumber || '-'}
                            </span>
                          </div>
                          {device?.cableDetails && (
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-neutral-500 dark:text-neutral-400">Detail Kabel:</span>
                              <span className="text-neutral-950 dark:text-white">{device.cableDetails}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Billing & Payment History Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Tagihan Terbaru */}
                    <div className="bg-neutral-50 dark:bg-[#161616] p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-2.5">
                      <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 pb-2">
                        <div className="flex items-center gap-2 font-bold text-neutral-900 dark:text-white">
                          <Receipt className="h-4 w-4 text-[#FC4C13]" />
                          <span>Tagihan Terbaru</span>
                        </div>
                        <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                          {invoices.length} invoice
                        </span>
                      </div>

                      {isLoadingDetail ? (
                        <p className="text-neutral-500 dark:text-neutral-400 py-3 text-center">
                          Memuat riwayat tagihan...
                        </p>
                      ) : invoices.length > 0 ? (
                        <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                          {invoices.slice(0, 6).map((inv: any) => (
                            <div
                              key={inv.id}
                              className="p-2.5 rounded-xl bg-white dark:bg-[#1E1E1E] border border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-2"
                            >
                              <div>
                                <div className="font-mono font-semibold text-neutral-950 dark:text-white">
                                  {inv.invoiceNumber}
                                </div>
                                <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                                  Periode {inv.billingPeriod || inv.period || '-'} · Jatuh tempo{' '}
                                  {inv.dueDate
                                    ? new Date(inv.dueDate).toLocaleDateString('id-ID')
                                    : '-'}
                                </div>
                              </div>
                              <div className="text-right">
                                <div className="font-bold font-mono text-neutral-950 dark:text-white">
                                  Rp {Number(inv.totalAmount || 0).toLocaleString('id-ID')}
                                </div>
                                <span
                                  className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                    inv.status === 'PAID'
                                      ? 'bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                      : inv.status === 'OVERDUE'
                                        ? 'bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300'
                                        : 'bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300'
                                  }`}
                                >
                                  {inv.status}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-neutral-500 dark:text-neutral-400 py-3 text-center">
                          Belum ada invoice terbit.
                        </p>
                      )}
                    </div>

                    {/* Pembayaran Terakhir */}
                    <div className="bg-neutral-50 dark:bg-[#161616] p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-2.5">
                      <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 pb-2">
                        <div className="flex items-center gap-2 font-bold text-neutral-900 dark:text-white">
                          <CreditCard className="h-4 w-4 text-[#FC4C13]" />
                          <span>Pembayaran Terakhir</span>
                        </div>
                        <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                          {payments.length} transaksi
                        </span>
                      </div>

                      {isLoadingDetail ? (
                        <p className="text-neutral-500 dark:text-neutral-400 py-3 text-center">
                          Memuat riwayat pembayaran...
                        </p>
                      ) : payments.length > 0 ? (
                        <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                          {payments.slice(0, 6).map((pay: any) => (
                            <div
                              key={pay.id}
                              className="p-2.5 rounded-xl bg-white dark:bg-[#1E1E1E] border border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-2"
                            >
                              <div>
                                <div className="font-semibold text-neutral-950 dark:text-white">
                                  {pay.methodName || pay.methodType || '-'}
                                </div>
                                <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                                  {pay.paidAt
                                    ? new Date(pay.paidAt).toLocaleDateString('id-ID', {
                                        day: 'numeric',
                                        month: 'short',
                                        year: 'numeric'
                                      })
                                    : '-'}
                                </div>
                              </div>
                              <div className="text-right">
                                <div className="font-bold font-mono text-emerald-700 dark:text-emerald-300">
                                  Rp {Number(pay.amount || 0).toLocaleString('id-ID')}
                                </div>
                                <span
                                  className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                    pay.status === 'CONFIRMED'
                                      ? 'bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                      : pay.status === 'REJECTED'
                                        ? 'bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300'
                                        : 'bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300'
                                  }`}
                                >
                                  {pay.status}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-neutral-500 dark:text-neutral-400 py-3 text-center">
                          Belum ada catatan pembayaran.
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })(),
          document.body
        )}
    </div>
  );
};
