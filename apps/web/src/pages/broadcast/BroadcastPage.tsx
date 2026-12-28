import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import {
  Megaphone,
  Bell,
  Send,
  PlusCircle,
  Search,
  CheckCircle2,
  AlertTriangle,
  Info,
  Clock,
  Sparkles,
  Edit3,
  Trash2,
  Users,
  Layers,
  MapPin,
  MessageSquare,
  Copy,
  Check,
  RefreshCw,
  X,
  Radio,
  ExternalLink
} from 'lucide-react';

interface PlatformAnnouncement {
  id: string;
  title: string;
  content: string;
  category: 'INFO' | 'MAINTENANCE' | 'UPDATE' | 'WARNING' | 'CRITICAL';
  priority: 'NORMAL' | 'HIGH' | 'URGENT';
  displayMode: 'NORMAL' | 'BANNER' | 'POPUP';
  createdAt: string;
  isRead: boolean;
}

interface CustomerBroadcastItem {
  id: string;
  title: string;
  content: string;
  category: 'INFO' | 'MAINTENANCE' | 'PROMO' | 'BILLING' | 'EMERGENCY';
  targetType: 'ALL_CUSTOMERS' | 'PACKAGE' | 'ODP';
  packageId?: string | null;
  packageName?: string | null;
  targetPackageId?: string | null;
  targetPackageName?: string | null;
  odpId?: string | null;
  odpName?: string | null;
  targetOdpId?: string | null;
  targetOdpName?: string | null;
  expiresAt?: string | null;
  createdAt: string;
}

interface ServicePackage {
  id: string;
  name: string;
  speedMbps?: number;
  monthlyFee?: number;
  price?: number;
}

interface OdpItem {
  id: string;
  name: string;
  code?: string;
  zone?: string | null;
  odc?: {
    id?: string;
    name?: string;
    code?: string;
    region?: {
      id?: string;
      name?: string;
    };
  };
}

export const BroadcastPage: React.FC = () => {
  const { staffUser } = useAuth();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<'platform' | 'customers'>('customers');

  // --- Subtab 1: Platform Announcements Filters & Modals ---
  const [platformSearch, setPlatformSearch] = useState('');
  const [platformCategoryFilter, setPlatformCategoryFilter] = useState('ALL');
  const [selectedPlatformItem, setSelectedPlatformItem] = useState<PlatformAnnouncement | null>(null);

  // --- Subtab 2: Customer Broadcasts Filters & Modals ---
  const [customerSearch, setCustomerSearch] = useState('');
  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);
  const [editingCustomerBroadcast, setEditingCustomerBroadcast] = useState<CustomerBroadcastItem | null>(null);
  const [copiedPreview, setCopiedPreview] = useState(false);

  const [customerForm, setCustomerForm] = useState({
    title: '',
    content: '',
    category: 'INFO' as 'INFO' | 'MAINTENANCE' | 'PROMO' | 'BILLING' | 'EMERGENCY',
    targetType: 'ALL_CUSTOMERS' as 'ALL_CUSTOMERS' | 'PACKAGE' | 'ODP',
    packageId: '',
    odpId: '',
    expiresAt: ''
  });
  const [customerFormError, setCustomerFormError] = useState<string | null>(null);

  // Feedback Notification Banner
  const [feedbackAlert, setFeedbackAlert] = useState<{
    type: 'success' | 'info' | 'error';
    title: string;
    message: string;
  } | null>(null);

  // 1. Fetch Platform Announcements from Super Admin
  const {
    data: platformData,
    isLoading: isPlatformLoading,
    refetch: refetchPlatform
  } = useQuery<{
    announcements: PlatformAnnouncement[];
    unreadCount: number;
  }>({
    queryKey: ['tenant-platform-broadcasts'],
    queryFn: async () => {
      const res = await api.get('/tenant/broadcasts/platform');
      return res.data.data;
    }
  });
  const platformAnnouncements = platformData?.announcements || [];

  // 2. Fetch Customer Broadcasts created by this tenant
  const {
    data: customerBroadcastsData,
    isLoading: isCustomerLoading,
    refetch: refetchCustomerBroadcasts
  } = useQuery<CustomerBroadcastItem[]>({
    queryKey: ['tenant-customer-broadcasts'],
    queryFn: async () => {
      const res = await api.get('/tenant/broadcasts/customers');
      return res.data.data;
    }
  });
  const customerBroadcasts = customerBroadcastsData || [];

  // 3. Fetch Packages (for target options)
  const { data: packagesData } = useQuery<ServicePackage[]>({
    queryKey: ['packages-lookup'],
    queryFn: async () => {
      const res = await api.get('/packages');
      return res.data.data;
    }
  });
  const packages = packagesData || [];

  // 4. Fetch ODPs (for target options)
  const { data: odpsData } = useQuery<OdpItem[]>({
    queryKey: ['odps-lookup'],
    queryFn: async () => {
      const res = await api.get('/network/odps');
      return res.data.data;
    }
  });
  const odps = odpsData || [];

  // Mark single platform broadcast as read
  const markReadMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await api.post(`/tenant/broadcasts/platform/${id}/read`);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tenant-platform-broadcasts'] });
      queryClient.invalidateQueries({ queryKey: ['app-notifications'] });
    }
  });

  // Mark all platform broadcasts as read
  const markAllReadMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post('/tenant/broadcasts/platform/read-all');
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tenant-platform-broadcasts'] });
      queryClient.invalidateQueries({ queryKey: ['app-notifications'] });
      setFeedbackAlert({
        type: 'success',
        title: 'Semua Pengumuman Ditandai',
        message: 'Seluruh notifikasi pengumuman dari platform telah ditandai sudah dibaca.'
      });
      setTimeout(() => setFeedbackAlert(null), 4000);
    }
  });

  // Create Customer Broadcast Mutation
  const createCustomerBroadcastMutation = useMutation({
    mutationFn: async (payload: typeof customerForm) => {
      const res = await api.post('/tenant/broadcasts/customers', {
        ...payload,
        packageId: payload.targetType === 'PACKAGE' ? payload.packageId || null : null,
        targetPackageId: payload.targetType === 'PACKAGE' ? payload.packageId || null : null,
        odpId: payload.targetType === 'ODP' ? payload.odpId || null : null,
        targetOdpId: payload.targetType === 'ODP' ? payload.odpId || null : null,
        expiresAt: payload.expiresAt ? new Date(payload.expiresAt).toISOString() : null
      });
      return res.data;
    },
    onSuccess: () => {
      setIsCustomerModalOpen(false);
      setCustomerFormError(null);
      queryClient.invalidateQueries({ queryKey: ['tenant-customer-broadcasts'] });
      setFeedbackAlert({
        type: 'success',
        title: 'Broadcast Pelanggan Terkirim!',
        message: 'Pengumuman telah didistribusikan ke Portal Pelanggan FTTH.'
      });
      setTimeout(() => setFeedbackAlert(null), 5000);
    },
    onError: (err: any) => {
      setCustomerFormError(err.response?.data?.message || err.message || 'Gagal menyimpan broadcast.');
    }
  });

  // Update Customer Broadcast Mutation
  const updateCustomerBroadcastMutation = useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: typeof customerForm }) => {
      const res = await api.put(`/tenant/broadcasts/customers/${id}`, {
        ...payload,
        packageId: payload.targetType === 'PACKAGE' ? payload.packageId || null : null,
        targetPackageId: payload.targetType === 'PACKAGE' ? payload.packageId || null : null,
        odpId: payload.targetType === 'ODP' ? payload.odpId || null : null,
        targetOdpId: payload.targetType === 'ODP' ? payload.odpId || null : null,
        expiresAt: payload.expiresAt ? new Date(payload.expiresAt).toISOString() : null
      });
      return res.data;
    },
    onSuccess: () => {
      setIsCustomerModalOpen(false);
      setEditingCustomerBroadcast(null);
      setCustomerFormError(null);
      queryClient.invalidateQueries({ queryKey: ['tenant-customer-broadcasts'] });
      setFeedbackAlert({
        type: 'success',
        title: 'Broadcast Diperbarui',
        message: 'Perubahan pengumuman pelanggan berhasil disimpan.'
      });
      setTimeout(() => setFeedbackAlert(null), 5000);
    },
    onError: (err: any) => {
      setCustomerFormError(err.response?.data?.message || err.message || 'Gagal memperbarui broadcast.');
    }
  });

  // Delete Customer Broadcast Mutation
  const deleteCustomerBroadcastMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await api.delete(`/tenant/broadcasts/customers/${id}`);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tenant-customer-broadcasts'] });
      setFeedbackAlert({
        type: 'info',
        title: 'Broadcast Dihapus',
        message: 'Pengumuman pelanggan berhasil dihapus.'
      });
      setTimeout(() => setFeedbackAlert(null), 4000);
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || err.message || 'Gagal menghapus broadcast.');
    }
  });

  const openCreateCustomerModal = () => {
    setEditingCustomerBroadcast(null);
    setCustomerForm({
      title: '',
      content: '',
      category: 'INFO',
      targetType: 'ALL_CUSTOMERS',
      packageId: packages[0]?.id || '',
      odpId: odps[0]?.id || '',
      expiresAt: ''
    });
    setCustomerFormError(null);
    setIsCustomerModalOpen(true);
  };

  const openEditCustomerModal = (item: CustomerBroadcastItem) => {
    setEditingCustomerBroadcast(item);
    setCustomerForm({
      title: item.title,
      content: item.content,
      category: item.category,
      targetType: item.targetType,
      packageId: item.packageId || item.targetPackageId || '',
      odpId: item.odpId || item.targetOdpId || '',
      expiresAt: item.expiresAt ? new Date(item.expiresAt).toISOString().slice(0, 16) : ''
    });
    setCustomerFormError(null);
    setIsCustomerModalOpen(true);
  };

  const generateWhatsAppMessage = () => {
    const tenantName = staffUser?.tenant?.name || 'Layanan Internet Fiber';
    return `📢 *PEMBERITAHUAN RESMI - ${tenantName.toUpperCase()}*\n\n*${customerForm.title || '(Judul Pengumuman)'}*\n\n${customerForm.content || '(Isi Pesan)'}\n\nSalam,\n*Tim Operasional & Support ${tenantName}*`;
  };

  const copyWhatsAppToClipboard = () => {
    navigator.clipboard.writeText(generateWhatsAppMessage());
    setCopiedPreview(true);
    setTimeout(() => setCopiedPreview(false), 2000);
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      {/* Clean Editorial Header & Underline Tabs */}
      <div className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#FC4C13]">
              Sistem Broadcast & Pengumuman
            </p>
            <h1 className="text-2xl font-semibold tracking-tight text-neutral-950 dark:text-white mt-0.5">
              Pusat Notifikasi & Broadcast
            </h1>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1 max-w-2xl">
              Kelola siaran pengumuman pemeliharaan fiber kabel ODP & promo ke pelanggan, serta pantau pembaruan dari Super Admin Platform.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => {
                refetchPlatform();
                refetchCustomerBroadcasts();
              }}
              title="Segarkan Data"
              className="p-2 rounded-lg bg-white hover:bg-neutral-50 dark:hover:bg-neutral-200 text-neutral-950 border border-neutral-200 dark:border-neutral-300 transition-colors flex items-center justify-center cursor-pointer shadow-xs"
            >
              <RefreshCw className="h-4 w-4 text-neutral-950" />
            </button>
            {activeTab === 'customers' && (
              <button
                onClick={openCreateCustomerModal}
                className="px-3.5 py-2 rounded-lg bg-[#FC4C13] hover:bg-[#e0400d] text-white font-medium text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <PlusCircle className="h-4 w-4" />
                <span>Broadcast ke Pelanggan</span>
              </button>
            )}
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center gap-6 border-b border-neutral-200 dark:border-neutral-800 overflow-x-auto no-scrollbar text-[13px]">
          <button
            onClick={() => setActiveTab('customers')}
            className={`pb-3 border-b-2 font-medium transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'customers'
                ? 'border-[#FC4C13] text-neutral-950 dark:text-white font-semibold'
                : 'border-transparent text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
            }`}
          >
            Broadcast Pelanggan FTTH ({customerBroadcasts.length})
          </button>
          <button
            onClick={() => setActiveTab('platform')}
            className={`pb-3 border-b-2 font-medium transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'platform'
                ? 'border-[#FC4C13] text-neutral-950 dark:text-white font-semibold'
                : 'border-transparent text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
            }`}
          >
            Pengumuman Platform SaaS ({platformAnnouncements.length})
          </button>
        </div>
      </div>

      {/* Feedback Alert Banner */}
      {feedbackAlert && (
        <div
          className={`p-4 rounded-2xl border flex items-start gap-3 shadow-md animate-in fade-in slide-in-from-top-2 duration-200 ${
            feedbackAlert.type === 'success'
              ? 'bg-emerald-100 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
              : feedbackAlert.type === 'error'
              ? 'bg-rose-100 dark:bg-rose-500/15 border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300'
              : 'bg-sky-100 dark:bg-sky-500/15 border-neutral-200 dark:border-neutral-700 text-sky-800 dark:text-sky-300'
          }`}
        >
          {feedbackAlert.type === 'success' ? (
            <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 flex-shrink-0 mt-0.5" />
          ) : feedbackAlert.type === 'error' ? (
            <AlertTriangle className="h-5 w-5 text-rose-600 dark:text-rose-400 flex-shrink-0 mt-0.5" />
          ) : (
            <Info className="h-5 w-5 text-[#FC4C13] flex-shrink-0 mt-0.5" />
          )}
          <div className="flex-1">
            <h4 className="font-bold text-xs uppercase tracking-wide">{feedbackAlert.title}</h4>
            <p className="text-xs mt-0.5 opacity-90">{feedbackAlert.message}</p>
          </div>
          <button
            onClick={() => setFeedbackAlert(null)}
            className="text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-neutral-200 p-1 rounded-lg"
          >
            ✕
          </button>
        </div>
      )}

      {/* SUBTAB 1: CUSTOMER BROADCASTS (TENANT -> FTTH CUSTOMERS) */}
      {activeTab === 'customers' && (
        <div className="space-y-5">
          {/* Summary Strip (2 Cols Mobile, 3 Cols Desktop) */}
          <div className="bg-neutral-200 dark:bg-neutral-800 rounded-xl border border-neutral-200 dark:border-neutral-800 grid grid-cols-2 sm:grid-cols-3 gap-px overflow-hidden">
            <div className="bg-white dark:bg-[#1D1D1D] p-3.5 sm:p-4">
              <div className="text-[11px] sm:text-xs font-medium text-neutral-600 dark:text-neutral-400">Total Siaran Aktif</div>
              <div className="text-xl sm:text-2xl font-semibold text-neutral-950 dark:text-white mt-1 tabular-nums">{customerBroadcasts.length}</div>
              <div className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-0.5">Tampil di portal pelanggan</div>
            </div>
            <div className="bg-white dark:bg-[#1D1D1D] p-3.5 sm:p-4">
              <div className="text-[11px] sm:text-xs font-medium text-neutral-600 dark:text-neutral-400">Target Semua Pelanggan</div>
              <div className="text-xl sm:text-2xl font-semibold text-neutral-950 dark:text-white mt-1 tabular-nums">
                {customerBroadcasts.filter((b) => b.targetType === 'ALL_CUSTOMERS').length}
              </div>
              <div className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-0.5">Siaran global ke seluruh user</div>
            </div>
            <div className="col-span-2 sm:col-span-1 bg-white dark:bg-[#1D1D1D] p-3.5 sm:p-4">
              <div className="text-[11px] sm:text-xs font-medium text-neutral-600 dark:text-neutral-400">Target Spesifik ODP / Paket</div>
              <div className="text-xl sm:text-2xl font-semibold text-[#FC4C13] mt-1 tabular-nums">
                {customerBroadcasts.filter((b) => b.targetType === 'ODP' || b.targetType === 'PACKAGE').length}
              </div>
              <div className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-0.5">Wilayah atau tier langganan tertentu</div>
            </div>
          </div>

          {/* Search bar */}
          <div className="bg-white dark:bg-[#1D1D1D] p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-neutral-600 dark:text-neutral-400" />
              <input
                type="text"
                placeholder="Cari broadcast pelanggan..."
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2 bg-neutral-50 dark:bg-[#242424] border border-neutral-200 dark:border-neutral-800 rounded-lg text-xs text-neutral-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13]"
              />
            </div>
          </div>

          {/* Broadcasts List */}
          <div className="space-y-3">
            {isCustomerLoading ? (
              <div className="bg-white dark:bg-[#1D1D1D] p-8 rounded-2xl border border-neutral-200 dark:border-neutral-700 text-center text-neutral-600 dark:text-neutral-400">
                Memuat daftar broadcast pelanggan...
              </div>
            ) : (() => {
              const filtered = customerBroadcasts.filter((b) => {
                return (
                  customerSearch.trim() === '' ||
                  b.title.toLowerCase().includes(customerSearch.toLowerCase()) ||
                  b.content.toLowerCase().includes(customerSearch.toLowerCase())
                );
              });

              if (filtered.length === 0) {
                return (
                  <div className="bg-white dark:bg-[#1D1D1D] p-12 rounded-2xl border border-neutral-200 dark:border-neutral-700 text-center">
                    <MessageSquare className="h-10 w-10 text-neutral-800 dark:text-neutral-300 mx-auto mb-3" />
                    <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-200">Belum ada broadcast ke pelanggan</h3>
                    <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-1">
                      Kirimkan pemberitahuan pemeliharaan tiang fiber atau promo upgrade kecepatan internet.
                    </p>
                    <button
                      onClick={openCreateCustomerModal}
                      className="mt-4 px-4 py-2 bg-[#FC4C13] hover:bg-[#e0400d] text-white rounded-xl text-xs font-semibold cursor-pointer"
                    >
                      + Buat Siaran Sekarang
                    </button>
                  </div>
                );
              }

              return filtered.map((item) => {
                const getCategoryBadge = (cat: string) => {
                  switch (cat) {
                    case 'MAINTENANCE':
                      return <span className="bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 text-[10px] font-bold px-2 py-0.5 rounded-full border border-amber-200 dark:border-amber-500/30">MAINTENANCE ODP/FIBER</span>;
                    case 'PROMO':
                      return <span className="bg-purple-100 dark:bg-violet-500/15 text-purple-800 dark:text-violet-300 text-[10px] font-bold px-2 py-0.5 rounded-full border border-purple-200 dark:border-violet-500/30">PROMO & UPGRADE</span>;
                    case 'EMERGENCY':
                      return <span className="bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 text-[10px] font-bold px-2 py-0.5 rounded-full border border-rose-200 dark:border-rose-500/30 animate-pulse">GANGGUAN MASSAL</span>;
                    case 'BILLING':
                      return <span className="bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 text-[10px] font-bold px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-500/30">TAGIHAN & PEMBAYARAN</span>;
                    case 'INFO':
                    default:
                      return <span className="bg-sky-100 dark:bg-sky-500/15 text-sky-800 dark:text-sky-300 text-[10px] font-bold px-2 py-0.5 rounded-full border border-sky-200 dark:border-sky-500/30">INFORMASI UMUM</span>;
                  }
                };

                return (
                  <div
                    key={item.id}
                    className="bg-white dark:bg-[#1D1D1D] p-5 rounded-2xl border border-neutral-200 dark:border-neutral-700 shadow-xs hover:border-sky-500/30 transition-all space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-neutral-200 dark:border-neutral-800 pb-3">
                      <div className="flex flex-wrap items-center gap-2">
                        {getCategoryBadge(item.category)}
                        <span className="inline-flex items-center gap-1 text-xs text-neutral-600 dark:text-neutral-400 font-medium">
                          {item.targetType === 'ALL_CUSTOMERS' ? (
                            <>
                              <Users className="h-3.5 w-3.5 text-[#FC4C13]" />
                              <span>Semua Pelanggan</span>
                            </>
                          ) : item.targetType === 'PACKAGE' ? (
                            <>
                              <Layers className="h-3.5 w-3.5 text-[#FC4C13]" />
                              <span>Paket: {item.packageName || item.targetPackageName || 'Paket Tertentu'}</span>
                            </>
                          ) : (
                            <>
                              <MapPin className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                              <span>Wilayah ODP: {item.odpName || item.targetOdpName || 'ODP Tertentu'}</span>
                            </>
                          )}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 text-xs text-neutral-600 dark:text-neutral-400">
                        <Clock className="h-3.5 w-3.5" />
                        <span>
                          {new Date(item.createdAt).toLocaleDateString('id-ID', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric'
                          })}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <h3 className="text-base font-bold text-neutral-950 dark:text-white">{item.title}</h3>
                      <p className="text-xs text-neutral-800 dark:text-neutral-300 leading-relaxed whitespace-pre-line bg-neutral-50 dark:bg-[#141414] p-3 rounded-xl border border-neutral-200 dark:border-neutral-800">
                        {item.content}
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-2 text-xs text-neutral-600 dark:text-neutral-400">
                      <div className="text-[11px] text-neutral-600 dark:text-neutral-400">
                        {item.expiresAt ? (
                          <span>Berakhir: {new Date(item.expiresAt).toLocaleDateString('id-ID')}</span>
                        ) : (
                          <span>Berlaku tanpa batas waktu</span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => openEditCustomerModal(item)}
                          className="px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-[#141414] text-neutral-900 dark:text-neutral-200 font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5 text-neutral-600 dark:text-neutral-400" />
                          <span>Edit</span>
                        </button>
                        <button
                          onClick={() => {
                            if (window.confirm(`Hapus pengumuman "${item.title}"?`)) {
                              deleteCustomerBroadcastMutation.mutate(item.id);
                            }
                          }}
                          className="px-3 py-1.5 rounded-lg border border-rose-200 dark:border-rose-500/30 hover:bg-rose-50 dark:hover:bg-rose-500/15 text-rose-600 dark:text-rose-400 font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer"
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

      {/* SUBTAB 2: PLATFORM ANNOUNCEMENTS (SUPER ADMIN -> TENANT) */}
      {activeTab === 'platform' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-[#1D1D1D] p-4 rounded-2xl border border-neutral-200 dark:border-neutral-700 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3.5 top-3 h-4 w-4 text-neutral-600 dark:text-neutral-400" />
              <input
                type="text"
                placeholder="Cari pengumuman platform..."
                value={platformSearch}
                onChange={(e) => setPlatformSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13]"
              />
            </div>

            <div className="flex items-center gap-2">
              <select
                value={platformCategoryFilter}
                onChange={(e) => setPlatformCategoryFilter(e.target.value)}
                className="px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs font-medium text-neutral-900 dark:text-neutral-200"
              >
                <option value="ALL">Semua Kategori</option>
                <option value="INFO">Info</option>
                <option value="MAINTENANCE">Pemeliharaan</option>
                <option value="UPDATE">Update Fitur</option>
                <option value="WARNING">Peringatan</option>
                <option value="CRITICAL">Kritis</option>
              </select>

              <button
                onClick={() => markAllReadMutation.mutate()}
                className="px-3.5 py-2 bg-white hover:bg-neutral-50 dark:hover:bg-neutral-200 text-neutral-950 border border-neutral-200 dark:border-neutral-300 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Tandai Semua Dibaca</span>
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {isPlatformLoading ? (
              <div className="bg-white dark:bg-[#1D1D1D] p-8 rounded-2xl border border-neutral-200 dark:border-neutral-700 text-center text-neutral-600 dark:text-neutral-400">
                Memuat pengumuman platform...
              </div>
            ) : (() => {
              const filtered = platformAnnouncements.filter((b) => {
                const matchSearch =
                  platformSearch.trim() === '' ||
                  b.title.toLowerCase().includes(platformSearch.toLowerCase()) ||
                  b.content.toLowerCase().includes(platformSearch.toLowerCase());
                const matchCat = platformCategoryFilter === 'ALL' || b.category === platformCategoryFilter;
                return matchSearch && matchCat;
              });

              if (filtered.length === 0) {
                return (
                  <div className="bg-white dark:bg-[#1D1D1D] p-12 rounded-2xl border border-neutral-200 dark:border-neutral-700 text-center">
                    <Megaphone className="h-10 w-10 text-neutral-800 dark:text-neutral-300 mx-auto mb-3" />
                    <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-200">Tidak ada pengumuman platform</h3>
                    <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-1">
                      Belum ada notifikasi resmi baru dari Super Administrator platform SaaS.
                    </p>
                  </div>
                );
              }

              return filtered.map((item) => (
                <div
                  key={item.id}
                  className={`bg-white dark:bg-[#1D1D1D] p-5 rounded-2xl border shadow-xs transition-all space-y-3 ${
                    !item.isRead ? 'border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10' : 'border-neutral-200 dark:border-neutral-700'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-neutral-200 dark:border-neutral-800 pb-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="bg-neutral-100 dark:bg-[#262626] text-neutral-950 dark:text-neutral-100 text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase">
                        {item.category}
                      </span>
                      {item.priority === 'URGENT' && (
                        <span className="bg-rose-600 text-white text-[10px] font-extrabold px-2 py-0.5 rounded uppercase animate-pulse">
                          URGENT
                        </span>
                      )}
                      {!item.isRead && (
                        <span className="bg-amber-500/150 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                          BARU
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-3 text-xs text-neutral-600 dark:text-neutral-400">
                      <span>
                        {new Date(item.createdAt).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'long',
                          year: 'numeric'
                        })}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <h3 className="text-base font-bold text-neutral-950 dark:text-white">{item.title}</h3>
                    <p className="text-xs text-neutral-800 dark:text-neutral-300 leading-relaxed whitespace-pre-line bg-neutral-50 dark:bg-[#141414] p-3 rounded-xl border border-neutral-200 dark:border-neutral-800 font-sans">
                      {item.content}
                    </p>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2">
                    {!item.isRead && (
                      <button
                        onClick={() => markReadMutation.mutate(item.id)}
                        className="px-3 py-1.5 rounded-lg bg-sky-100 dark:bg-sky-500/15 hover:bg-[#FC4C13]/15 text-[#FC4C13] border border-neutral-200 dark:border-neutral-700 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Tandai Sudah Dibaca</span>
                      </button>
                    )}
                  </div>
                </div>
              ));
            })()}
          </div>
        </div>
      )}

      {/* MODAL: CREATE / EDIT CUSTOMER BROADCAST */}
      {isCustomerModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-900/50 dark:bg-black/75 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white dark:bg-[#1D1D1D] rounded-3xl shadow-2xl max-w-2xl w-full max-h-[92vh] flex flex-col border border-neutral-200 dark:border-neutral-700 my-auto overflow-hidden">
            {/* Modal Header (Always visible at the top, never pushed off-screen) */}
            <div className="p-5 sm:p-6 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between flex-shrink-0 bg-white dark:bg-[#1D1D1D]">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-2xl bg-[#FC4C13]/15 text-[#FC4C13] flex items-center justify-center flex-shrink-0 shadow-xs">
                  <Megaphone className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-neutral-950 dark:text-white leading-tight">
                    {editingCustomerBroadcast ? 'Edit Siaran Pelanggan' : 'Kirim Siaran ke Pelanggan FTTH'}
                  </h3>
                  <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5">
                    Pengumuman akan tampil di Portal Pelanggan dan dapat disalin ke WhatsApp
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsCustomerModalOpen(false);
                  setEditingCustomerBroadcast(null);
                  setCustomerFormError(null);
                }}
                className="p-2 text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-[#262626] rounded-xl transition-colors cursor-pointer"
                title="Tutup Modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
              {customerFormError && (
                <div className="p-3 bg-rose-100 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 rounded-xl text-xs flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 flex-shrink-0" />
                  <span>{customerFormError}</span>
                </div>
              )}

              <form
                id="customerBroadcastForm"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (customerForm.targetType === 'PACKAGE' && !customerForm.packageId) {
                    setCustomerFormError('Silakan pilih salah satu paket layanan target.');
                    return;
                  }
                  if (customerForm.targetType === 'ODP' && !customerForm.odpId) {
                    setCustomerFormError('Silakan pilih salah satu kotak ODP / wilayah target.');
                    return;
                  }

                  if (editingCustomerBroadcast) {
                    updateCustomerBroadcastMutation.mutate({
                      id: editingCustomerBroadcast.id,
                      payload: customerForm
                    });
                  } else {
                    createCustomerBroadcastMutation.mutate(customerForm);
                  }
                }}
                className="space-y-4"
              >
                {/* Judul Broadcast */}
                <div>
                  <label className="block text-xs font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1">
                    Judul Pengumuman *
                  </label>
                  <input
                    type="text"
                    required
                    value={customerForm.title}
                    onChange={(e) => setCustomerForm({ ...customerForm, title: e.target.value })}
                    placeholder="misal: Pemeliharaan Jalur Kabel Optik ODP Melati"
                    className="w-full px-3.5 py-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs sm:text-sm font-semibold focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13]"
                  />
                </div>

                {/* Kategori & Target */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1">
                      Kategori Siaran *
                    </label>
                    <select
                      value={customerForm.category}
                      onChange={(e) => setCustomerForm({ ...customerForm, category: e.target.value as any })}
                      className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs font-medium focus:ring-2 focus:ring-[#FC4C13]/30"
                    >
                      <option value="INFO">Informasi Umum</option>
                      <option value="MAINTENANCE">Pemeliharaan Fiber / Tiang</option>
                      <option value="EMERGENCY">Gangguan Massal (Emergency)</option>
                      <option value="PROMO">Promo & Upgrade Paket</option>
                      <option value="BILLING">Informasi Tagihan</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1">
                      Target Penerima *
                    </label>
                    <select
                      value={customerForm.targetType}
                      onChange={(e) => {
                        const newType = e.target.value as any;
                        setCustomerForm({
                          ...customerForm,
                          targetType: newType,
                          packageId: newType === 'PACKAGE' ? (customerForm.packageId || packages[0]?.id || '') : '',
                          odpId: newType === 'ODP' ? (customerForm.odpId || odps[0]?.id || '') : ''
                        });
                        setCustomerFormError(null);
                      }}
                      className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs font-medium focus:ring-2 focus:ring-[#FC4C13]/30"
                    >
                      <option value="ALL_CUSTOMERS">Semua Pelanggan Aktif</option>
                      <option value="PACKAGE">Berdasarkan Paket Layanan</option>
                      <option value="ODP">Berdasarkan Kotak ODP / Wilayah</option>
                    </select>
                  </div>
                </div>

                {/* Conditional Target Selectors */}
                {customerForm.targetType === 'PACKAGE' && (
                  <div className="p-3.5 bg-neutral-50 dark:bg-[#202020] border border-neutral-200 dark:border-neutral-700 rounded-2xl space-y-2">
                    <label className="block text-xs font-bold text-neutral-950 dark:text-white uppercase tracking-wider">
                      Pilih Paket Layanan Target *
                    </label>
                    <select
                      required
                      value={customerForm.packageId}
                      onChange={(e) => setCustomerForm({ ...customerForm, packageId: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs sm:text-sm font-medium text-neutral-950 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-[#FC4C13]/30"
                    >
                      <option value="">-- Pilih Paket Layanan Target --</option>
                      {packages.length > 0 ? (
                        packages.map((p: any) => {
                          const fee = p.monthlyFee ?? p.price ?? 0;
                          return (
                            <option key={p.id} value={p.id}>
                              {p.name} {p.speedMbps ? `(${p.speedMbps} Mbps)` : ''} - Rp {Number(fee).toLocaleString('id-ID')}/bln
                            </option>
                          );
                        })
                      ) : (
                        <option value="" disabled>
                          (Belum ada data paket layanan)
                        </option>
                      )}
                    </select>
                    <p className="text-[11px] text-[#FC4C13] dark:text-[#FF8259]">
                      Pengumuman hanya akan diterima oleh pelanggan yang aktif berlangganan paket yang dipilih.
                    </p>
                  </div>
                )}

                {customerForm.targetType === 'ODP' && (
                  <div className="p-3.5 bg-amber-100 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 rounded-2xl space-y-2">
                    <label className="block text-xs font-bold text-amber-900 dark:text-amber-200 uppercase tracking-wider">
                      Pilih Kotak ODP / Wilayah Distribusi *
                    </label>
                    <select
                      required
                      value={customerForm.odpId}
                      onChange={(e) => setCustomerForm({ ...customerForm, odpId: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-white dark:bg-[#1D1D1D] border border-amber-200 dark:border-amber-500/30 rounded-xl text-xs sm:text-sm font-medium text-neutral-950 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-amber-400"
                    >
                      <option value="">-- Pilih Kotak ODP / Wilayah --</option>
                      {odps.length > 0 ? (
                        odps.map((o: any) => {
                          const regionName = o.odc?.region?.name;
                          const odcName = o.odc?.name;
                          return (
                            <option key={o.id} value={o.id}>
                              {regionName ? `[Wilayah: ${regionName}] ` : ''}{o.name} {o.code ? `(${o.code})` : ''} {odcName ? `• ODC: ${odcName}` : ''}
                            </option>
                          );
                        })
                      ) : (
                        <option value="" disabled>
                          (Belum ada data ODP terdaftar di sistem)
                        </option>
                      )}
                    </select>
                    <p className="text-[11px] text-amber-800 dark:text-amber-300">
                      Pengumuman hanya akan diterima oleh pelanggan yang port modemnya terhubung ke kotak ODP / jalur fiber ini.
                    </p>
                  </div>
                )}

                {/* Isi Pesan */}
                <div>
                  <label className="block text-xs font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1">
                    Isi Pesan Pengumuman *
                  </label>
                  <textarea
                    required
                    rows={4}
                    value={customerForm.content}
                    onChange={(e) => setCustomerForm({ ...customerForm, content: e.target.value })}
                    placeholder="Jelaskan jadwal perbaikan, perkiraan durasi gangguan, atau detail promo..."
                    className="w-full px-3.5 py-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs sm:text-sm font-sans focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13] leading-relaxed"
                  />
                </div>

                {/* Tanggal Kedaluwarsa */}
                <div>
                  <label className="block text-xs font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1">
                    Tanggal Berakhir Pengumuman (Opsional)
                  </label>
                  <input
                    type="datetime-local"
                    value={customerForm.expiresAt}
                    onChange={(e) => setCustomerForm({ ...customerForm, expiresAt: e.target.value })}
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs font-medium"
                  />
                </div>

                {/* Live WhatsApp Format Preview */}
                <div className="p-3.5 bg-emerald-100 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 rounded-2xl space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-900 dark:text-emerald-200 uppercase tracking-wider">
                      <MessageSquare className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>Pratinjau Format Pesan WhatsApp:</span>
                    </div>
                    <button
                      type="button"
                      onClick={copyWhatsAppToClipboard}
                      className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold flex items-center gap-1 transition cursor-pointer"
                    >
                      {copiedPreview ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      <span>{copiedPreview ? 'Disalin!' : 'Salin Teks WA'}</span>
                    </button>
                  </div>
                  <div className="p-3 bg-white dark:bg-[#1D1D1D] border border-emerald-200 dark:border-emerald-500/30 rounded-xl text-xs font-mono whitespace-pre-line text-neutral-900 dark:text-neutral-200 shadow-xs leading-relaxed">
                    {generateWhatsAppMessage()}
                  </div>
                </div>
              </form>
            </div>

            {/* Modal Footer (Always visible at the bottom) */}
            <div className="p-4 sm:p-5 border-t border-neutral-200 dark:border-neutral-800 flex items-center justify-end gap-3 flex-shrink-0 bg-neutral-50 dark:bg-[#202020]">
              <button
                type="button"
                onClick={() => {
                  setIsCustomerModalOpen(false);
                  setEditingCustomerBroadcast(null);
                  setCustomerFormError(null);
                }}
                className="px-4 py-2 border border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-neutral-300 rounded-xl font-semibold text-xs sm:text-sm hover:bg-neutral-100 dark:hover:bg-[#262626] transition cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                form="customerBroadcastForm"
                disabled={createCustomerBroadcastMutation.isPending || updateCustomerBroadcastMutation.isPending}
                className="px-5 py-2.5 bg-[#FC4C13] hover:bg-[#e0400d] text-white rounded-xl font-bold text-xs sm:text-sm shadow-md transition disabled:opacity-50 cursor-pointer flex items-center gap-2"
              >
                <Send className="h-4 w-4" />
                <span>
                  {createCustomerBroadcastMutation.isPending || updateCustomerBroadcastMutation.isPending
                    ? 'Menyimpan...'
                    : editingCustomerBroadcast
                    ? 'Simpan Perubahan'
                    : 'Kirim Broadcast'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
