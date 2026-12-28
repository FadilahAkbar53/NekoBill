import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { UPLOAD_RULES, validateSelectedFile } from '../../lib/uploadValidation';
import { useAuth } from '../../contexts/AuthContext';
import { HybridQrisPreview } from '../../components/common/QrisCard';
import {
  Building2,
  Phone,
  Mail,
  MapPin,
  FileText,
  Upload,
  Save,
  CheckCircle2,
  ShieldCheck,
  Users,
  Network,
  Sparkles,
  Receipt,
  Lock,
  Globe,
  Clock,
  User,
  UserCheck,
  CreditCard,
  AlertTriangle,
  AlertCircle,
  Copy,
  Check,
  QrCode,
  Eye,
  ExternalLink,
  X,
  Zap,
  ArrowRight,
  ChevronDown
} from 'lucide-react';

export const ProfileISPPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { staffUser, updateStaffUser } = useAuth();
  const [successMsg, setSuccessMsg] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    name: '',
    code: '',
    phone: '',
    email: '',
    address: '',
    logoUrl: '',
    invoiceHeader: '',
    invoiceFooter: '',
    ownerName: '',
    ownerEmail: '',
    ownerPhone: ''
  });

  const { data: profile, isLoading } = useQuery({
    queryKey: ['tenant-profile'],
    queryFn: async () => (await api.get('/tenant/profile')).data.data
  });

  useEffect(() => {
    if (profile) {
      setFormData({
        name: profile.name || '',
        code: profile.code || '',
        phone: profile.phone || '',
        email: profile.email || '',
        address: profile.address || '',
        logoUrl: profile.logoUrl || '',
        invoiceHeader: profile.invoiceHeader || '',
        invoiceFooter: profile.invoiceFooter || '',
        ownerName: profile.ownerName || '',
        ownerEmail: profile.ownerEmail || '',
        ownerPhone: profile.ownerPhone || ''
      });
      if (profile.updatedAt) {
        setLastUpdated(profile.updatedAt);
      }
    }
  }, [profile]);

  const updateMutation = useMutation({
    mutationFn: async (payload: any) => api.put('/tenant/profile', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tenant-profile'] });
      // If current staff user is the owner, synchronize local auth state immediately
      if (staffUser && staffUser.role === 'OWNER' && formData.ownerName) {
        updateStaffUser({ fullName: formData.ownerName });
      }
      setSuccessMsg(true);
      setLastUpdated(new Date().toISOString());
      setTimeout(() => setSuccessMsg(false), 3000);
    }
  });

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validationError = validateSelectedFile('TENANT_LOGO', file);
    if (validationError) {
      alert(validationError);
      e.target.value = '';
      return;
    }

    const uploadData = new FormData();
    uploadData.append('category', 'TENANT_LOGO');
    uploadData.append('file', file);
    setUploadingLogo(true);

    try {
      const res = await api.post('/upload', uploadData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setFormData((prev) => ({ ...prev, logoUrl: res.data.data.url }));
    } catch (err: any) {
      alert(err.response?.data?.message || 'Gagal mengunggah logo');
    } finally {
      e.target.value = '';
      setUploadingLogo(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateMutation.mutate(formData);
  };

  // --- SaaS Platform Billing Query & State ---
  const [isBillingModalOpen, setIsBillingModalOpen] = useState(false);
  const [payingInvoice, setPayingInvoice] = useState<any | null>(null);
  const [viewingProofUrl, setViewingProofUrl] = useState<string | null>(null);
  const [proofForm, setProofForm] = useState({
    paymentMethodId: '',
    paymentProofUrl: '',
    paymentNotes: ''
  });
  const [uploadingProof, setUploadingProof] = useState(false);
  const [proofError, setProofError] = useState<string | null>(null);
  const [proofSuccess, setProofSuccess] = useState<string | null>(null);
  const [copiedAccount, setCopiedAccount] = useState<string | null>(null);
  const [expandedMethodId, setExpandedMethodId] = useState<string | null>(null);
  const [expandedPayMethodId, setExpandedPayMethodId] = useState<string | null>(null);

  const { data: saasBilling, isLoading: isBillingLoading } = useQuery({
    queryKey: ['tenant-saas-billing'],
    queryFn: async () => (await api.get('/tenant/saas-billing')).data.data
  });

  const saasInvoices: any[] = saasBilling?.invoices || [];
  const saasPaymentMethods: any[] = saasBilling?.paymentMethods || [];

  const unpaidInvoices = saasInvoices.filter(
    (i: any) => i.status === 'UNPAID' || i.status === 'OVERDUE'
  );
  const pendingInvoices = saasInvoices.filter(
    (i: any) => i.status === 'PENDING_CONFIRMATION'
  );
  const latestOverdueOrUnpaid = unpaidInvoices[0] || null;

  const submitProofMutation = useMutation({
    mutationFn: async ({ invoiceId, data }: { invoiceId: string; data: typeof proofForm }) => {
      const res = await api.post(`/tenant/saas-billing/invoices/${invoiceId}/payment-proof`, data);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tenant-saas-billing'] });
      queryClient.invalidateQueries({ queryKey: ['app-notifications'] });
      setProofSuccess('Bukti transfer pembayaran berhasil dikirim! Menunggu konfirmasi Super Admin.');
      setTimeout(() => {
        setPayingInvoice(null);
        setProofSuccess(null);
        setProofForm({ paymentMethodId: '', paymentProofUrl: '', paymentNotes: '' });
      }, 2500);
    },
    onError: (err: any) => {
      setProofError(err.response?.data?.message || err.message || 'Gagal mengirim bukti pembayaran.');
    }
  });

  const handleProofUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validationError = validateSelectedFile('SAAS_PAYMENT_PROOF', file);
    if (validationError) {
      setProofError(validationError);
      e.target.value = '';
      return;
    }

    setProofError(null);
    const uploadData = new FormData();
    uploadData.append('category', 'SAAS_PAYMENT_PROOF');
    if (payingInvoice?.invoiceNumber) {
      uploadData.append('invoiceNumber', String(payingInvoice.invoiceNumber));
    }
    uploadData.append('file', file);
    setUploadingProof(true);
    try {
      const res = await api.post('/upload', uploadData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setProofForm((prev) => ({ ...prev, paymentProofUrl: res.data.data.url }));
    } catch (err: any) {
      setProofError(err.response?.data?.message || 'Gagal mengunggah bukti transfer');
    } finally {
      e.target.value = '';
      setUploadingProof(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedAccount(text);
    setTimeout(() => setCopiedAccount(null), 2000);
  };

  const formatRupiah = (val: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0
    }).format(val);
  };

  const getInvoiceStatusBadge = (status: string) => {
    switch (status) {
      case 'PAID':
        return (
          <span className="inline-flex items-center gap-1 bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 text-[10px] font-bold px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-500/30">
            <CheckCircle2 className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
            LUNAS
          </span>
        );
      case 'PENDING_CONFIRMATION':
        return (
          <span className="inline-flex items-center gap-1 bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 text-[10px] font-bold px-2 py-0.5 rounded-full border border-amber-200 dark:border-amber-500/30 animate-pulse">
            <Clock className="h-3 w-3 text-amber-600 dark:text-amber-400" />
            MENUNGGU VERIFIKASI
          </span>
        );
      case 'OVERDUE':
        return (
          <span className="inline-flex items-center gap-1 bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 text-[10px] font-bold px-2 py-0.5 rounded-full border border-rose-200 dark:border-rose-500/30">
            <AlertCircle className="h-3 w-3 text-rose-600 dark:text-rose-400" />
            JATUH TEMPO
          </span>
        );
      case 'CANCELLED':
        return (
          <span className="inline-flex items-center gap-1 bg-neutral-100 dark:bg-[#262626] text-neutral-800 dark:text-neutral-300 text-[10px] font-bold px-2 py-0.5 rounded-full border border-neutral-200 dark:border-neutral-700">
            DIBATALKAN
          </span>
        );
      case 'UNPAID':
      default:
        return (
          <span className="inline-flex items-center gap-1 bg-sky-100 dark:bg-sky-500/15 text-sky-800 dark:text-sky-300 text-[10px] font-bold px-2 py-0.5 rounded-full border border-sky-200 dark:border-sky-500/30">
            <Clock className="h-3 w-3 text-[#FC4C13]" />
            BELUM DIBAYAR
          </span>
        );
    }
  };

  return (
    <div className="space-y-6 w-full">
      {/* Header dengan Tombol Simpan & Timestamp Terakhir Diubah Sejajar */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-neutral-200 dark:border-neutral-800">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#FC4C13]">
            Identitas & Lisensi ISP
          </p>
          <h2 className="text-2xl font-semibold tracking-tight text-neutral-950 dark:text-white mt-0.5">
            Profil & Konfigurasi ISP
          </h2>
          <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-0.5">
            Identitas bisnis ISP, informasi kontak resmi, kop invoice, logo perusahaan, dan status paket SaaS.
          </p>
        </div>

        {/* Action Button & Timestamp Sejajar dengan Header */}
        <div className="flex items-center gap-4 flex-shrink-0">
          <div className="text-right">
            <div className="flex items-center justify-end gap-1 text-[11px] text-neutral-600 dark:text-neutral-400 font-medium">
              <Clock className="h-3 w-3 text-neutral-600 dark:text-neutral-400" />
              <span>Terakhir diubah:</span>
            </div>
            <div className="text-xs font-semibold text-neutral-950 dark:text-white font-mono">
              {lastUpdated
                ? new Intl.DateTimeFormat('id-ID', {
                  dateStyle: 'medium',
                  timeStyle: 'short'
                }).format(new Date(lastUpdated)) + ' WIB'
                : 'Belum pernah diubah'}
            </div>
          </div>

          <button
            type="submit"
            form="profile-isp-form"
            disabled={updateMutation.isPending}
            className="px-4 py-2 bg-[#FC4C13] hover:bg-[#e0400d] text-white rounded-lg font-medium text-xs flex items-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{updateMutation.isPending ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
          </button>
        </div>
      </div>

      {successMsg && (
        <div className="p-4 bg-emerald-100 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-300 rounded-xl text-xs flex items-center gap-2.5">
          <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
          <span className="font-semibold">Profil ISP & kop invoice berhasil disimpan dan diperbarui!</span>
        </div>
      )}

      {/* SaaS Status Overview Card (Clean White + Hairline Dividers) */}
      <div className="bg-white dark:bg-[#1D1D1D] rounded-xl border border-neutral-200 dark:border-neutral-800 border-t-2 border-t-[#FC4C13] overflow-hidden">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-neutral-200 dark:divide-neutral-800">
          <div className="p-5 space-y-1">
            <span className="text-[11px] text-neutral-600 dark:text-neutral-400 uppercase tracking-wider block font-medium">Paket SaaS</span>
            <div className="text-xl font-semibold text-neutral-950 dark:text-white flex items-center gap-2 flex-wrap">
              <span>
                {profile?.billingModel === 'PER_SUBSCRIBER' || profile?.planTier === 'PER_SUBSCRIBER'
                  ? 'KERJA SAMA'
                  : profile?.planTier || 'BUSINESS'}
              </span>
              <span
                className={`text-[10px] px-2 py-0.5 rounded-full font-mono font-bold border ${profile?.status === 'ACTIVE'
                  ? 'bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30'
                  : 'bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/30'
                  }`}
              >
                {profile?.status || 'ACTIVE'}
              </span>
            </div>
            <span className="text-[11px] text-neutral-600 dark:text-neutral-400 block">
              {profile?.billingModel === 'PER_SUBSCRIBER' || profile?.planTier === 'PER_SUBSCRIBER'
                ? `${formatRupiah(profile?.pricePerSubscriber || 0)}/plg · Tagih tgl ${profile?.partnershipBillingDay || 1}`
                : 'Status Langganan Platform'}
            </span>
          </div>

          <div className="p-5 space-y-1">
            <span className="text-[11px] text-neutral-600 dark:text-neutral-400 uppercase tracking-wider block font-medium">Kuota Pelanggan</span>
            <div className="text-xl font-semibold text-neutral-950 dark:text-white tabular-nums">
              {profile?.isUnlimitedCustomers || profile?.billingModel === 'PER_SUBSCRIBER' || (profile?.maxCustomers ?? 0) <= 0 ? (
                <>
                  {profile?.activeCustomerCount ?? 0}{' '}
                  <span className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">/ Unlimited</span>
                </>
              ) : (
                <>
                  {profile?.activeCustomerCount ?? 0} / {profile?.maxCustomers || 500}
                </>
              )}
            </div>
            <span className="text-[11px] text-neutral-600 dark:text-neutral-400 block">
              {profile?.billingModel === 'PER_SUBSCRIBER' || profile?.planTier === 'PER_SUBSCRIBER'
                ? `${profile?.billableCustomerCount ?? profile?.activeCustomerCount ?? 0} tertagih (Aktif + Isolir)`
                : 'Pelanggan Aktif Terdaftar'}
            </span>
          </div>

          <div className="p-5 space-y-1">
            <span className="text-[11px] text-neutral-600 dark:text-neutral-400 uppercase tracking-wider block font-medium">Staf Terdaftar</span>
            <div className="text-xl font-semibold text-neutral-950 dark:text-white tabular-nums">
              {profile?.activeStaffCount || 1} / {profile?.maxStaff || 10}
            </div>
            <span className="text-[11px] text-neutral-600 dark:text-neutral-400 block">Akun Staf & Teknisi</span>
          </div>

          <div className="p-5 space-y-1">
            <span className="text-[11px] text-neutral-600 dark:text-neutral-400 uppercase tracking-wider block font-medium">Wilayah Kelola</span>
            <div className="text-xl font-semibold text-neutral-950 dark:text-white tabular-nums">
              {profile?.totalRegionCount ?? 0} Wilayah
            </div>
            <span className="text-[11px] text-neutral-600 dark:text-neutral-400 block">
              {profile?.totalOdcCount ?? 0} Titik ODC Aktif
            </span>
          </div>
        </div>

        {/* Action & Billing Status Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5 bg-neutral-50 dark:bg-[#242424] border-t border-neutral-200 dark:border-neutral-800 text-xs">
          <div className="flex items-center gap-2 text-neutral-600 dark:text-neutral-400">
            <Receipt className="h-4 w-4 text-neutral-600 dark:text-neutral-400 flex-shrink-0" />
            <span>
              {unpaidInvoices.length > 0 ? (
                <span className="text-rose-600 dark:text-rose-400 font-semibold">
                  Terdapat {unpaidInvoices.length} tagihan lisensi SaaS belum dibayar ({formatRupiah(unpaidInvoices[0].amount)})
                </span>
              ) : pendingInvoices.length > 0 ? (
                <span className="text-amber-800 dark:text-amber-300 font-semibold">
                  Bukti pembayaran sedang diverifikasi oleh Super Admin Platform
                </span>
              ) : (
                <span>Tagihan lisensi SaaS bulan ini telah Lunas. Layanan platform aktif.</span>
              )}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {latestOverdueOrUnpaid && (
              <button
                type="button"
                onClick={() => {
                  setPayingInvoice(latestOverdueOrUnpaid);
                  setProofForm({
                    paymentMethodId: saasPaymentMethods[0]?.id || '',
                    paymentProofUrl: '',
                    paymentNotes: ''
                  });
                  setProofError(null);
                }}
                className="px-3.5 py-1.5 rounded-lg bg-[#FC4C13] hover:bg-[#e0400d] text-white font-medium text-xs transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <CreditCard className="h-3.5 w-3.5" />
                <span>Bayar Tagihan Sekarang</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsBillingModalOpen(true)}
              className="px-3.5 py-1.5 rounded-lg bg-white hover:bg-neutral-50 dark:hover:bg-neutral-200 text-neutral-950 font-semibold text-xs border border-neutral-200 dark:border-neutral-300 transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Receipt className="h-3.5 w-3.5 text-neutral-950" />
              <span>Lihat Faktur & Rekening Platform</span>
              {unpaidInvoices.length > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-rose-600 text-white text-[10px] font-mono font-bold">
                  {unpaidInvoices.length}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* 2-Column Responsive Form & Live Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Form Settings (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          <form
            id="profile-isp-form"
            onSubmit={handleSubmit}
            className="space-y-6"
          >
            {/* Identitas Bisnis & Kontak */}
            <div className="bg-white dark:bg-[#1D1D1D] rounded-2xl p-6 border border-neutral-200 dark:border-neutral-800 shadow-sm space-y-4">
              <h3 className="font-bold text-neutral-950 dark:text-neutral-100 text-sm border-b pb-3 border-neutral-200 dark:border-neutral-800 flex items-center gap-2">
                <Building2 className="h-4 w-4 text-[#FC4C13]" />
                <span>Identitas Bisnis & Kontak Resmi</span>
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1.5">Nama Legal ISP / Usaha</label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="misal: PT Neko Fiber Solusindo"
                    className="w-full px-3.5 py-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13] font-medium text-neutral-950 dark:text-neutral-100"
                  />
                </div>

                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1.5">Kode Unik ISP (Tenant Code)</label>
                  <input
                    type="text"
                    disabled
                    value={formData.code}
                    className="w-full px-3.5 py-2.5 bg-neutral-100 dark:bg-[#262626] border border-neutral-200 dark:border-neutral-700 rounded-xl font-mono text-neutral-600 dark:text-neutral-400 cursor-not-allowed font-semibold"
                  />
                  <span className="text-[10px] text-neutral-600 dark:text-neutral-400 mt-1 block">Kode tenant unik tidak dapat diubah</span>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block font-bold text-neutral-900 dark:text-neutral-200">Nomor WhatsApp Operasional ISP</label>
                    <span className="text-[10px] text-neutral-600 dark:text-neutral-400 font-mono">{formData.phone.length}/15</span>
                  </div>
                  <div className="relative">
                    <Phone className="h-4 w-4 absolute left-3.5 top-3 text-neutral-600 dark:text-neutral-400" />
                    <input
                      type="tel"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={15}
                      required
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value.replace(/[^0-9]/g, '').slice(0, 15) })}
                      placeholder="misal: 081234567890"
                      className="w-full pl-10 pr-3.5 py-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl font-mono focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13] text-neutral-950 dark:text-neutral-100"
                    />
                  </div>
                  <span className="text-[10px] text-neutral-600 dark:text-neutral-400 mt-1 block">Hanya angka (10-15 digit), nomor pengirim reminder WhatsApp</span>
                </div>

                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1.5">Email Resmi ISP</label>
                  <div className="relative">
                    <Mail className="h-4 w-4 absolute left-3.5 top-3 text-neutral-600 dark:text-neutral-400" />
                    <input
                      type="email"
                      required
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      placeholder="misal: billing@isp.net.id"
                      className="w-full pl-10 pr-3.5 py-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13] text-neutral-950 dark:text-neutral-100"
                    />
                  </div>
                  <span className="text-[10px] text-neutral-600 dark:text-neutral-400 mt-1 block">Alamat email korespondensi resmi</span>
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1.5">Alamat Kantor / Operasional</label>
                  <textarea
                    rows={2}
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    placeholder="misal: Jl. Raya Fiber Optik No. 88, Bandung, Jawa Barat"
                    className="w-full px-3.5 py-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13] text-neutral-950 dark:text-neutral-100"
                  />
                </div>
              </div>
            </div>

            {/* Pemilik & Penanggung Jawab ISP (Owner) */}
            <div className="bg-white dark:bg-[#1D1D1D] rounded-2xl p-6 border border-neutral-200 dark:border-neutral-800 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b pb-3 border-neutral-200 dark:border-neutral-800">
                <h3 className="font-bold text-neutral-950 dark:text-neutral-100 text-sm flex items-center gap-2">
                  <UserCheck className="h-4 w-4 text-[#FC4C13]" />
                  <span>Pemilik & Penanggung Jawab ISP (Owner)</span>
                </h3>
                <span className="text-[10px] px-2.5 py-0.5 bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30 rounded-full font-extrabold uppercase tracking-wider font-mono">
                  Owner / Pimpinan
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="flex items-center gap-1 font-bold text-neutral-900 dark:text-neutral-200 mb-1.5">
                    <User className="h-3.5 w-3.5 text-[#FC4C13]" />
                    <span>Nama Lengkap Pemilik (Owner)</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.ownerName}
                    onChange={(e) => setFormData({ ...formData, ownerName: e.target.value })}
                    placeholder="misal: Budi Santoso"
                    className="w-full px-3.5 py-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13] font-semibold text-neutral-950 dark:text-white"
                  />
                  <span className="text-[10px] text-neutral-600 dark:text-neutral-400 mt-1 block">
                    Nama resmi pemilik yang dicetak pada laporan keuangan dan dokumen sah ISP.
                  </span>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="flex items-center gap-1 font-bold text-neutral-900 dark:text-neutral-200">
                      <Phone className="h-3.5 w-3.5 text-[#FC4C13]" />
                      <span>Nomor Kontak Pribadi / WhatsApp Owner</span>
                    </label>
                    <span className="text-[10px] text-neutral-600 dark:text-neutral-400 font-mono">{(formData.ownerPhone || '').length}/15</span>
                  </div>
                  <input
                    type="tel"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={15}
                    value={formData.ownerPhone}
                    onChange={(e) => setFormData({ ...formData, ownerPhone: e.target.value.replace(/[^0-9]/g, '').slice(0, 15) })}
                    placeholder="misal: 081234567891"
                    className="w-full px-3.5 py-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl font-mono focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13] text-neutral-950 dark:text-neutral-100 font-medium"
                  />
                  <span className="text-[10px] text-neutral-600 dark:text-neutral-400 mt-1 block">
                    Hanya angka (10-15 digit), kontak langsung pemilik untuk notifikasi SaaS platform.
                  </span>
                </div>

                <div className="sm:col-span-2">
                  <label className="flex items-center gap-1 font-bold text-neutral-900 dark:text-neutral-200 mb-1.5">
                    <Mail className="h-3.5 w-3.5 text-neutral-600 dark:text-neutral-400" />
                    <span>Email Akun Login Utama (Owner)</span>
                  </label>
                  <input
                    type="email"
                    disabled
                    value={formData.ownerEmail}
                    className="w-full px-3.5 py-2.5 bg-neutral-100 dark:bg-[#262626] border border-neutral-200 dark:border-neutral-700 rounded-xl font-mono text-neutral-600 dark:text-neutral-400 cursor-not-allowed font-medium"
                  />
                  <span className="text-[10px] text-neutral-600 dark:text-neutral-400 mt-1 block">
                    Akun login utama pemilik dengan hak akses penuh seluruh konfigurasi ISP.
                  </span>
                </div>
              </div>
            </div>

            {/* Logo & Branding Card */}
            <div className="bg-white dark:bg-[#1D1D1D] rounded-2xl p-6 border border-neutral-200 dark:border-neutral-800 shadow-sm space-y-4">
              <h3 className="font-bold text-neutral-950 dark:text-neutral-100 text-sm border-b pb-3 border-neutral-200 dark:border-neutral-800 flex items-center gap-2">
                <Upload className="h-4 w-4 text-[#FC4C13]" />
                <span>Logo Resmi Perusahaan ISP</span>
              </h3>

              <div className="flex flex-col sm:flex-row sm:items-center gap-5 pt-1 text-xs">
                <div className="flex-shrink-0">
                  {formData.logoUrl ? (
                    <img
                      src={formData.logoUrl}
                      alt="Logo ISP"
                      className="h-20 w-20 object-contain rounded-2xl border-2 border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#1D1D1D] p-2 shadow-sm"
                    />
                  ) : (
                    <div className="h-20 w-20 rounded-2xl border-2 border-dashed border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#141414] flex flex-col items-center justify-center text-neutral-600 dark:text-neutral-400 text-[11px] font-medium p-2 text-center">
                      <Building2 className="h-6 w-6 text-neutral-800 dark:text-neutral-300 mb-1" />
                      <span>Belum ada Logo</span>
                    </div>
                  )}
                </div>

                <div className="space-y-2 flex-1">
                  <input
                    type="file"
                    accept={UPLOAD_RULES.TENANT_LOGO.acceptAttr}
                    onChange={handleLogoUpload}
                    className="text-xs text-neutral-800 dark:text-neutral-300 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-sky-500/15 file:text-[#FF8259] hover:file:bg-sky-500/15 cursor-pointer"
                  />
                  {uploadingLogo && (
                    <span className="text-xs text-[#FC4C13] font-semibold block animate-pulse">
                      Mengunggah logo ke server...
                    </span>
                  )}
                  <p className="text-[11px] text-neutral-600 dark:text-neutral-400 leading-relaxed">
                    {UPLOAD_RULES.TENANT_LOGO.hintText}. Disarankan resolusi kotak minimal 400×400 px.
                  </p>
                </div>
              </div>
            </div>

            {/* Kop & Format Invoice Card */}
            <div className="bg-white dark:bg-[#1D1D1D] rounded-2xl p-6 border border-neutral-200 dark:border-neutral-800 shadow-sm space-y-4">
              <h3 className="font-bold text-neutral-950 dark:text-neutral-100 text-sm border-b pb-3 border-neutral-200 dark:border-neutral-800 flex items-center gap-2">
                <FileText className="h-4 w-4 text-[#FC4C13]" />
                <span>Kustomisasi Kop & Catatan Kaki Invoice</span>
              </h3>

              <div className="space-y-4 text-xs">
                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1.5">
                    Header Invoice (Kop Surat Tagihan)
                  </label>
                  <input
                    type="text"
                    placeholder="misal: NekoNet Broadband Fiber - Solusi Internet Cepat & Stabil Tanpa Batas"
                    value={formData.invoiceHeader}
                    onChange={(e) => setFormData({ ...formData, invoiceHeader: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13] text-neutral-950 dark:text-neutral-100"
                  />
                  <span className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-1 block">
                    Teks slogan/legalitas yang dicetak tepat di bawah nama ISP pada lembar invoice.
                  </span>
                </div>

                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1.5">
                    Footer Invoice (Catatan Kaki & Informasi Rekening Bank)
                  </label>
                  <textarea
                    rows={3}
                    placeholder="misal: Pembayaran via Transfer: BCA 1234567890 a/n PT Neko Fiber Solusindo. Bukti pembayaran dapat dikonfirmasi via WhatsApp 081234567890."
                    value={formData.invoiceFooter}
                    onChange={(e) => setFormData({ ...formData, invoiceFooter: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13] text-neutral-950 dark:text-neutral-100"
                  />
                  <span className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-1 block">
                    Informasi cara pembayaran, nomor rekening bank, dan pesan terima kasih kepada pelanggan.
                  </span>
                </div>
              </div>
            </div>
          </form>
        </div>

        {/* Right Column: Live Invoice Header & Receipt Mockup (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          {/* Live Invoice Preview Mockup */}
          <div className="bg-white dark:bg-[#1D1D1D] rounded-2xl p-6 border border-neutral-200 dark:border-neutral-800 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b pb-3 border-neutral-200 dark:border-neutral-800">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#FC4C13]" />
                <h3 className="font-bold text-neutral-950 dark:text-neutral-100 text-sm">Live Preview Faktur Tagihan</h3>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 bg-neutral-50 dark:bg-[#242424] text-neutral-950 dark:text-neutral-100 rounded-full border border-neutral-200 dark:border-neutral-700">
                Tampilan Pelanggan
              </span>
            </div>

            <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
              Berikut simulasi real-time bagaimana kop surat dan informasi ISP Anda akan tercetak di invoice pelanggan:
            </p>

            {/* Realistic Invoice Sheet Mockup */}
            <div className="bg-neutral-50 dark:bg-[#161616] border-2 border-neutral-200 dark:border-neutral-700 rounded-2xl p-5 shadow-inner space-y-4 text-xs font-sans">
              {/* Invoice Sheet Header */}
              <div className="flex items-start justify-between border-b border-neutral-200 dark:border-neutral-700 pb-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    {formData.logoUrl ? (
                      <img src={formData.logoUrl} alt="Logo" className="h-7 w-7 object-contain rounded" />
                    ) : (
                      <div className="h-7 w-7 rounded bg-[#FC4C13] text-white font-black text-xs flex items-center justify-center">
                        {formData.name ? formData.name.charAt(0) : 'N'}
                      </div>
                    )}
                    <h4 className="font-extrabold text-sm text-neutral-950 dark:text-white leading-none">
                      {formData.name || 'PT Neko Fiber Solusindo'}
                    </h4>
                  </div>
                  <p className="text-[10px] text-neutral-600 dark:text-neutral-400 italic">
                    {formData.invoiceHeader || 'Koneksi Internet Cepat & Stabil'}
                  </p>
                  <p className="text-[10px] text-neutral-600 dark:text-neutral-400">
                    {formData.address || 'Alamat kantor ISP Anda'}
                  </p>
                  <p className="text-[10px] text-neutral-600 dark:text-neutral-400">
                    WA: {formData.phone || '081234567890'} | Email: {formData.email || 'support@isp.net'}
                  </p>
                </div>

                <div className="text-right">
                  <span className="text-[11px] font-black uppercase text-[#FC4C13] dark:text-[#FF8259] tracking-wider block">
                    INVOICE
                  </span>
                  <span className="font-mono text-[10px] font-bold text-neutral-900 dark:text-neutral-200 block">
                    #INV-202610-0089
                  </span>
                  <span className="inline-block mt-1 px-2 py-0.5 bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 rounded font-bold text-[9px]">
                    UNPAID
                  </span>
                </div>
              </div>

              {/* Sample Customer & Dates */}
              <div className="grid grid-cols-2 gap-2 text-[11px] text-neutral-800 dark:text-neutral-300 bg-white dark:bg-[#1D1D1D] p-3 rounded-xl border border-neutral-200 dark:border-neutral-800">
                <div>
                  <span className="text-neutral-600 dark:text-neutral-400 block text-[9px] uppercase font-bold">Ditujukan Kepada:</span>
                  <span className="font-bold text-neutral-950 dark:text-neutral-100 block">Rian Hidayat</span>
                  <span className="text-[10px] text-neutral-600 dark:text-neutral-400">ID: 10482914 (Dago, Coblong)</span>
                </div>
                <div className="text-right">
                  <span className="text-neutral-600 dark:text-neutral-400 block text-[9px] uppercase font-bold">Jatuh Tempo:</span>
                  <span className="font-bold text-rose-600 dark:text-rose-400 block">10 November 2026</span>
                  <span className="text-[10px] text-neutral-600 dark:text-neutral-400">Periode: Nov 2026</span>
                </div>
              </div>

              {/* Sample Line Item Table */}
              <div className="bg-white dark:bg-[#1D1D1D] rounded-xl border border-neutral-200 dark:border-neutral-800 overflow-hidden text-[11px]">
                <div className="bg-neutral-50 dark:bg-[#242424] px-3 py-2 font-bold text-neutral-800 dark:text-neutral-300 flex justify-between">
                  <span>Deskripsi Layanan</span>
                  <span>Jumlah</span>
                </div>
                <div className="px-3 py-2 flex justify-between border-t border-neutral-200 dark:border-neutral-800 text-neutral-950 dark:text-neutral-100">
                  <div>
                    <span className="font-semibold block">Paket Fast 50 Mbps</span>
                    <span className="text-[10px] text-neutral-600 dark:text-neutral-400">Periode 01 Nov - 30 Nov 2026</span>
                  </div>
                  <span className="font-mono font-bold">Rp 250.000</span>
                </div>
                <div className="bg-neutral-50 dark:bg-[#202020] px-3 py-2 flex justify-between border-t border-neutral-200 dark:border-neutral-700 font-extrabold text-neutral-950 dark:text-white">
                  <span>Total Tagihan:</span>
                  <span className="text-[#FC4C13] dark:text-[#FF8259] font-mono text-xs">Rp 250.000</span>
                </div>
              </div>

              {/* Invoice Footer Mockup */}
              <div className="border-t border-neutral-200 dark:border-neutral-700 pt-3 text-[10px] text-neutral-600 dark:text-neutral-400 space-y-1">
                <span className="font-bold text-neutral-900 dark:text-neutral-200 block">Catatan & Petunjuk Pembayaran:</span>
                <p className="leading-relaxed whitespace-pre-line text-neutral-800 dark:text-neutral-300">
                  {formData.invoiceFooter ||
                    'Terima kasih atas kepercayaan Anda menggunakan layanan internet kami. Silakan transfer ke rekening resmi yang tertera.'}
                </p>
              </div>

              {/* Bottom Sign-off / Signature Preview */}
              <div className="pt-3 border-t border-dashed border-neutral-200 dark:border-neutral-700 flex items-center justify-between text-[10px] text-neutral-600 dark:text-neutral-400">
                <span>Penanggung Jawab / Pimpinan:</span>
                <span className="font-bold text-neutral-950 dark:text-neutral-100">
                  {formData.ownerName ? formData.ownerName : 'Budi Santoso (Owner)'}
                </span>
              </div>
            </div>
          </div>

          {/* Security & Multi-Tenant Isolation Info Card */}
          <div className="bg-slate-50 dark:bg-[#161616] border border-slate-200 dark:border-neutral-800 rounded-2xl p-5 text-slate-900 dark:text-white space-y-3">
            <div className="flex items-center gap-2">
              <Lock className="h-5 w-5 text-sky-600 dark:text-sky-400" />
              <h4 className="font-bold text-xs text-neutral-950 dark:text-white uppercase tracking-wider">
                Keamanan &amp; Isolasi Data Multi-Tenant
              </h4>
            </div>
            <p className="text-xs text-slate-700 dark:text-neutral-300 leading-relaxed">
              Seluruh data pelanggan, konfigurasi billing, dan kredensial PPPoE/Radius Anda dienkripsi menggunakan standar militer <strong className="text-sky-700 dark:text-sky-300">AES-256 GCM</strong>.
            </p>
            <div className="p-3 bg-white dark:bg-[#1D1D1D] rounded-xl border border-slate-200 dark:border-neutral-800 text-[11px] text-slate-700 dark:text-neutral-300 flex items-start gap-2">
              <Globe className="h-4 w-4 text-sky-600 dark:text-sky-400 flex-shrink-0 mt-0.5" />
              <span>
                Data Anda terisolasi penuh secara logis melalui <strong className="text-neutral-950 dark:text-white">Tenant ID</strong> unik pada setiap query database PostgreSQL, menjamin kerahasiaan operasional ISP Anda.
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* MODAL 1: BILLING & INVOICE HISTORY */}
      {isBillingModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 dark:bg-black/75 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white dark:bg-[#1D1D1D] rounded-2xl shadow-2xl max-w-3xl w-full p-6 md:p-8 border border-neutral-200 dark:border-neutral-700 my-8">
            <div className="flex items-center justify-between pb-4 border-b border-neutral-200 dark:border-neutral-800">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-purple-100 flex items-center justify-center text-[#FC4C13] dark:text-[#FF8259]">
                  <Receipt className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-neutral-950 dark:text-white">Tagihan Lisensi Platform SaaS</h3>
                  <p className="text-xs text-neutral-600 dark:text-neutral-400">
                    Faktur langganan, rekening pembayaran resmi platform, dan status verifikasi bukti transfer.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsBillingModalOpen(false)}
                className="text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-neutral-200 p-1.5 rounded-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="mt-5 space-y-6 text-xs">
              {/* Official Payment Accounts Section (Accordion Rows) */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-neutral-950 dark:text-neutral-100 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                    <CreditCard className="h-4 w-4 text-[#FC4C13]" />
                    <span>Rekening Resmi Pembayaran Platform SaaS</span>
                  </span>
                  <span className="text-[11px] text-neutral-600 dark:text-neutral-400">Klik baris untuk lihat norek</span>
                </div>

                <div className="border border-neutral-200 dark:border-neutral-800 rounded-xl overflow-hidden divide-y divide-neutral-200 dark:divide-neutral-800 bg-white dark:bg-[#141414]">
                  {saasPaymentMethods.map((pm: any) => {
                    const isOpen = expandedMethodId === pm.id;
                    return (
                      <div key={pm.id} className="transition-colors">
                        <button
                          type="button"
                          onClick={() => setExpandedMethodId(isOpen ? null : pm.id)}
                          className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-neutral-50 dark:hover:bg-[#1D1D1D] transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="h-2 w-2 rounded-full bg-[#FC4C13] flex-shrink-0" />
                            <span className="font-bold text-neutral-950 dark:text-white text-xs truncate">
                              {pm.name}
                            </span>
                            <span className="text-[10px] font-mono font-semibold text-neutral-600 dark:text-neutral-400 bg-neutral-100 dark:bg-[#242424] px-2 py-0.5 rounded border border-neutral-200 dark:border-neutral-700 flex-shrink-0">
                              {pm.type}
                            </span>
                          </div>
                          <ChevronDown
                            className={`h-4 w-4 text-neutral-500 transition-transform duration-200 flex-shrink-0 ${isOpen ? 'rotate-180 text-[#FC4C13]' : ''
                              }`}
                          />
                        </button>

                        {isOpen && (
                          <div className="px-4 pb-3.5 pt-1 bg-neutral-50/70 dark:bg-[#181818] border-t border-neutral-100 dark:border-neutral-800/80 space-y-2.5">
                            <div className="flex items-center justify-between gap-3 bg-white dark:bg-[#1D1D1D] px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700">
                              <div className="min-w-0">
                                <div className="text-[10px] text-neutral-500 dark:text-neutral-400 uppercase font-semibold">
                                  Nomor Rekening / ID
                                </div>
                                <div className="font-mono font-bold text-sm text-neutral-950 dark:text-neutral-100 truncate">
                                  {pm.accountNumber}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => copyToClipboard(pm.accountNumber)}
                                className="px-2.5 py-1.5 bg-neutral-100 dark:bg-[#262626] hover:bg-neutral-200 dark:hover:bg-[#303030] text-neutral-950 dark:text-white rounded-lg font-semibold text-[11px] flex items-center gap-1 cursor-pointer transition flex-shrink-0"
                              >
                                {copiedAccount === pm.accountNumber ? (
                                  <>
                                    <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                                    <span className="text-emerald-600 dark:text-emerald-400">Disalin</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="h-3 w-3" />
                                    <span>Salin</span>
                                  </>
                                )}
                              </button>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                              <span className="text-neutral-600 dark:text-neutral-400">
                                Atas Nama: <strong className="text-neutral-950 dark:text-white">{pm.accountName}</strong>
                              </span>
                            </div>

                            {pm.instructions && (
                              <p className="text-[11px] text-neutral-600 dark:text-neutral-400 italic">
                                &ldquo;{pm.instructions}&rdquo;
                              </p>
                            )}

                            {(pm.type === 'QRIS' || pm.type === 'QRIS_STATIC' || pm.qrImageUrl) && (
                              <HybridQrisPreview
                                staticQrUrl={pm.qrImageUrl}
                                dynamicQrUrl={saasBilling?.tenant?.activePlanQrisUrl}
                                packageName={saasBilling?.tenant?.planTier}
                                methodName={pm.name}
                                variant="adaptive"
                              />
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Invoices History Table */}
              <div className="space-y-3">
                <span className="font-bold text-neutral-950 dark:text-neutral-100 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                  <Receipt className="h-4 w-4 text-[#FC4C13]" />
                  <span>Daftar Faktur Tagihan Platform ({saasInvoices.length})</span>
                </span>

                <div className="border border-neutral-200 dark:border-neutral-700 rounded-xl overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-neutral-50 dark:bg-[#141414] text-[11px] font-bold text-neutral-600 dark:text-neutral-400 uppercase border-b border-neutral-200 dark:border-neutral-700">
                      <tr>
                        <th className="py-2.5 px-3">No. Faktur</th>
                        <th className="py-2.5 px-3">Periode</th>
                        <th className="py-2.5 px-3">Nominal</th>
                        <th className="py-2.5 px-3">Jatuh Tempo</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
                      {isBillingLoading ? (
                        <tr>
                          <td colSpan={6} className="text-center py-6 text-neutral-600 dark:text-neutral-400">
                            Memuat data faktur...
                          </td>
                        </tr>
                      ) : saasInvoices.length > 0 ? (
                        saasInvoices.map((inv: any) => (
                          <tr key={inv.id} className="hover:bg-neutral-50 dark:hover:bg-[#242424] transition">
                            <td className="py-2.5 px-3 font-mono font-bold text-neutral-950 dark:text-white">
                              {inv.invoiceNumber}
                            </td>
                            <td className="py-2.5 px-3 text-neutral-800 dark:text-neutral-300">{inv.period}</td>
                            <td className="py-2.5 px-3 font-extrabold text-neutral-950 dark:text-white">
                              <div>{formatRupiah(inv.amount)}</div>
                              {inv.billingBreakdown && (
                                <div className="text-[10px] font-medium text-neutral-600 dark:text-neutral-400 mt-0.5 leading-snug">
                                  {inv.billingBreakdown}
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-neutral-800 dark:text-neutral-300 font-mono text-[11px]">
                              {new Date(inv.dueDate).toLocaleDateString('id-ID')}
                            </td>
                            <td className="py-2.5 px-3">{getInvoiceStatusBadge(inv.status)}</td>
                            <td className="py-2.5 px-3 text-right">
                              {inv.status === 'UNPAID' || inv.status === 'OVERDUE' ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPayingInvoice(inv);
                                    setExpandedPayMethodId(null);
                                    setProofForm({
                                      paymentMethodId: '',
                                      paymentProofUrl: '',
                                      paymentNotes: ''
                                    });
                                    setProofError(null);
                                    setProofSuccess(null);
                                  }}
                                  className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold text-[11px] shadow-xs cursor-pointer transition"
                                >
                                  Bayar & Upload Bukti
                                </button>
                              ) : inv.paymentProofUrl ? (
                                <button
                                  type="button"
                                  onClick={() => setViewingProofUrl(inv.paymentProofUrl)}
                                  className="px-2.5 py-1 bg-white hover:bg-neutral-50 dark:hover:bg-neutral-200 text-neutral-950 rounded-lg font-semibold text-[11px] cursor-pointer transition"
                                >
                                  Lihat Bukti
                                </button>
                              ) : (
                                <span className="text-neutral-600 dark:text-neutral-400 italic text-[11px]">Lunas</span>
                              )}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={6} className="text-center py-6 text-neutral-600 dark:text-neutral-400">
                            Belum ada riwayat faktur tagihan SaaS.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-5 mt-5 border-t border-neutral-200 dark:border-neutral-800">
              <button
                type="button"
                onClick={() => setIsBillingModalOpen(false)}
                className="px-4 py-2 bg-white hover:bg-neutral-50 dark:hover:bg-neutral-200 text-neutral-950 rounded-xl font-bold text-xs cursor-pointer transition-colors"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: SUBMIT PAYMENT PROOF */}
      {payingInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 dark:bg-black/75 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white dark:bg-[#1D1D1D] rounded-2xl shadow-2xl max-w-lg w-full p-5 sm:p-6 border border-neutral-200 dark:border-neutral-800 my-auto max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3.5 border-b border-neutral-200 dark:border-neutral-800">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl bg-[#FC4C13]/10 border border-[#FC4C13]/25 flex items-center justify-center text-[#FC4C13]">
                  <CreditCard className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-neutral-950 dark:text-white leading-tight">
                    Konfirmasi Pembayaran SaaS
                  </h3>
                  <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5">
                    Faktur:{' '}
                    <span className="font-mono font-semibold text-neutral-950 dark:text-neutral-100">
                      {payingInvoice.invoiceNumber}
                    </span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPayingInvoice(null)}
                className="text-neutral-500 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-[#262626] p-1.5 rounded-lg cursor-pointer transition-colors"
                title="Tutup"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {proofSuccess && (
              <div className="mt-4 p-3.5 bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-300 rounded-xl text-xs flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
                <span>{proofSuccess}</span>
              </div>
            )}

            {proofError && (
              <div className="mt-4 p-3 bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 rounded-xl text-xs flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 flex-shrink-0" />
                <span>{proofError}</span>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!proofForm.paymentMethodId) {
                  setProofError('Pilih metode pembayaran tujuan terlebih dahulu.');
                  return;
                }
                if (!proofForm.paymentProofUrl) {
                  setProofError('Unggah foto bukti transfer terlebih dahulu.');
                  return;
                }
                setProofError(null);
                submitProofMutation.mutate({
                  invoiceId: payingInvoice.id,
                  data: proofForm
                });
              }}
              className="mt-4 space-y-4 text-xs"
            >
              {/* Invoice Summary */}
              <div className="p-3.5 bg-neutral-50 dark:bg-[#141414] rounded-xl border border-neutral-200 dark:border-neutral-800 space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[10px] text-neutral-500 dark:text-neutral-400 uppercase font-semibold tracking-wider">
                      Total Transfer
                    </span>
                    <div className="text-lg font-extrabold text-neutral-950 dark:text-white tabular-nums">
                      {formatRupiah(payingInvoice.amount)}
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-neutral-500 dark:text-neutral-400 uppercase font-semibold tracking-wider">
                      Periode
                    </span>
                    <div className="font-semibold text-neutral-900 dark:text-neutral-100 mt-0.5">
                      {payingInvoice.period}
                    </div>
                  </div>
                </div>
                {payingInvoice.billingBreakdown && (
                  <div className="pt-2 border-t border-neutral-200 dark:border-neutral-800 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                    Rincian: {payingInvoice.billingBreakdown}
                  </div>
                )}
              </div>

              {/* Payment Method Accordion List */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider text-[11px]">
                    Pilih Metode Pembayaran *
                  </label>
                  <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                    Klik untuk melihat no. rekening
                  </span>
                </div>

                <div className="border border-neutral-200 dark:border-neutral-800 rounded-xl overflow-hidden divide-y divide-neutral-200 dark:divide-neutral-800 bg-white dark:bg-[#141414]">
                  {saasPaymentMethods.length === 0 ? (
                    <div className="p-4 text-center text-neutral-500 dark:text-neutral-400">
                      Belum ada metode pembayaran platform yang tersedia.
                    </div>
                  ) : (
                    saasPaymentMethods.map((pm: any) => {
                      const isSelected = proofForm.paymentMethodId === pm.id;
                      const isExpanded = expandedPayMethodId === pm.id;

                      return (
                        <div
                          key={pm.id}
                          className={`transition-colors ${isSelected ? 'bg-[#FC4C13]/[0.04] dark:bg-[#FC4C13]/10' : ''
                            }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setProofForm((prev) => ({ ...prev, paymentMethodId: pm.id }));
                              setExpandedPayMethodId((prev) => (prev === pm.id ? null : pm.id));
                              if (proofError) setProofError(null);
                            }}
                            className="w-full px-3.5 py-3 flex items-center justify-between gap-3 text-left hover:bg-neutral-50 dark:hover:bg-[#1D1D1D] transition-colors cursor-pointer"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className={`h-4 w-4 rounded-full border flex items-center justify-center flex-shrink-0 ${isSelected
                                  ? 'border-[#FC4C13] bg-[#FC4C13]'
                                  : 'border-neutral-300 dark:border-neutral-600'
                                  }`}
                              >
                                {isSelected && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                              </span>
                              <span className="font-semibold text-neutral-950 dark:text-white truncate">
                                {pm.name}
                              </span>
                            </div>

                            <div className="flex items-center gap-2 flex-shrink-0">
                              <span className="text-[10px] font-mono text-neutral-500 dark:text-neutral-400 px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-[#242424] border border-neutral-200 dark:border-neutral-700">
                                {pm.type}
                              </span>
                              <ChevronDown
                                className={`h-4 w-4 text-neutral-500 transition-transform duration-200 ${isExpanded ? 'rotate-180 text-[#FC4C13]' : ''
                                  }`}
                              />
                            </div>
                          </button>

                          {isExpanded && (
                            <div className="px-3.5 pb-3.5 pt-2 bg-neutral-50/80 dark:bg-[#181818] border-t border-neutral-200/70 dark:border-neutral-800 space-y-2">
                              <div className="flex items-center justify-between gap-2 bg-white dark:bg-[#1D1D1D] px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700">
                                <div className="min-w-0">
                                  <div className="text-[10px] text-neutral-500 dark:text-neutral-400 uppercase font-semibold">
                                    Nomor Rekening / ID
                                  </div>
                                  <div className="font-mono font-bold text-sm text-neutral-950 dark:text-white select-all truncate">
                                    {pm.accountNumber}
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => copyToClipboard(pm.accountNumber)}
                                  className="px-2.5 py-1.5 bg-neutral-100 dark:bg-[#262626] hover:bg-neutral-200 dark:hover:bg-[#303030] text-neutral-900 dark:text-white rounded-lg font-semibold text-[11px] flex items-center gap-1 cursor-pointer transition flex-shrink-0"
                                >
                                  {copiedAccount === pm.accountNumber ? (
                                    <>
                                      <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                                      <span className="text-emerald-600 dark:text-emerald-400">Disalin</span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="h-3 w-3" />
                                      <span>Salin</span>
                                    </>
                                  )}
                                </button>
                              </div>

                              <div className="text-[11px] text-neutral-600 dark:text-neutral-400">
                                Atas Nama:{' '}
                                <strong className="text-neutral-950 dark:text-white">{pm.accountName}</strong>
                              </div>

                              {pm.instructions && (
                                <p className="text-[11px] text-neutral-500 dark:text-neutral-400 italic">
                                  &ldquo;{pm.instructions}&rdquo;
                                </p>
                              )}

                              {(pm.type === 'QRIS' || pm.type === 'QRIS_STATIC' || pm.qrImageUrl) && (
                                <HybridQrisPreview
                                  staticQrUrl={pm.qrImageUrl}
                                  dynamicQrUrl={payingInvoice.packageQrisUrl || saasBilling?.tenant?.activePlanQrisUrl}
                                  packageName={payingInvoice.planName || payingInvoice.planCode}
                                  methodName={pm.name}
                                  variant="adaptive"
                                />
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Upload Proof */}
              <div>
                <label className="block font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider text-[11px] mb-1.5">
                  Upload Foto / Screenshot Bukti Transfer *
                </label>

                {!proofForm.paymentProofUrl ? (
                  <label className="flex flex-col items-center justify-center gap-1.5 px-4 py-4 rounded-xl border border-dashed border-neutral-300 dark:border-neutral-700 hover:border-[#FC4C13] bg-neutral-50 dark:bg-[#141414] cursor-pointer transition-colors text-center">
                    <Upload className="h-5 w-5 text-[#FC4C13]" />
                    <span className="font-semibold text-neutral-900 dark:text-neutral-100 text-xs">
                      {uploadingProof ? 'Mengunggah foto bukti...' : 'Pilih Foto Bukti Transfer'}
                    </span>
                    <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                      {UPLOAD_RULES.SAAS_PAYMENT_PROOF.hintText}
                    </span>
                    <input
                      type="file"
                      accept={UPLOAD_RULES.SAAS_PAYMENT_PROOF.acceptAttr}
                      onChange={handleProofUpload}
                      disabled={uploadingProof}
                      className="hidden"
                    />
                  </label>
                ) : (
                  <div className="p-2.5 bg-neutral-50 dark:bg-[#141414] rounded-xl border border-neutral-200 dark:border-neutral-700 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={proofForm.paymentProofUrl}
                        alt="Bukti Transfer"
                        className="h-14 w-14 object-cover rounded-lg border border-neutral-200 dark:border-neutral-700 flex-shrink-0"
                      />
                      <div className="min-w-0">
                        <span className="font-bold text-emerald-700 dark:text-emerald-400 block text-xs">
                          Bukti Siap Dikirim
                        </span>
                        <span className="truncate block font-mono text-[10px] text-neutral-500 dark:text-neutral-400">
                          {proofForm.paymentProofUrl}
                        </span>
                      </div>
                    </div>
                    <label className="px-2.5 py-1.5 bg-white dark:bg-[#242424] hover:bg-neutral-100 dark:hover:bg-[#303030] border border-neutral-200 dark:border-neutral-700 rounded-lg text-[11px] font-semibold text-neutral-800 dark:text-neutral-200 cursor-pointer flex-shrink-0">
                      <span>Ganti</span>
                      <input
                        type="file"
                        accept={UPLOAD_RULES.SAAS_PAYMENT_PROOF.acceptAttr}
                        onChange={handleProofUpload}
                        disabled={uploadingProof}
                        className="hidden"
                      />
                    </label>
                  </div>
                )}
              </div>

              {/* Transfer Notes */}
              <div>
                <label className="block font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider text-[11px] mb-1.5">
                  Catatan / Nama Pengirim (Opsional)
                </label>
                <input
                  type="text"
                  value={proofForm.paymentNotes}
                  onChange={(e) => setProofForm({ ...proofForm, paymentNotes: e.target.value })}
                  placeholder="misal: Transfer via BCA Mobile atas nama Budi Santoso"
                  className="w-full px-3.5 py-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs text-neutral-950 dark:text-white placeholder-neutral-400 dark:placeholder-neutral-500 focus:bg-white dark:focus:bg-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#FC4C13]/25 focus:border-[#FC4C13] transition-colors"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-neutral-200 dark:border-neutral-800">
                <button
                  type="button"
                  onClick={() => setPayingInvoice(null)}
                  className="px-4 py-2 border border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-neutral-200 rounded-xl font-semibold hover:bg-neutral-100 dark:hover:bg-[#262626] transition cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={
                    submitProofMutation.isPending ||
                    !proofForm.paymentMethodId ||
                    !proofForm.paymentProofUrl ||
                    uploadingProof
                  }
                  className="px-5 py-2 bg-[#FC4C13] hover:bg-[#e0400d] active:bg-[#c8360a] text-white rounded-xl font-semibold transition flex items-center gap-2 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  {submitProofMutation.isPending ? 'Mengirim...' : 'Kirim Bukti Pembayaran'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: VIEW PROOF IMAGE */}
      {viewingProofUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 dark:bg-black/75 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#1D1D1D] rounded-2xl shadow-2xl max-w-lg w-full p-4 border border-neutral-200 dark:border-neutral-700">
            <div className="flex justify-between items-center pb-2 border-b border-neutral-200 dark:border-neutral-800">
              <span className="font-bold text-neutral-950 dark:text-neutral-100 text-xs">Bukti Transfer</span>
              <button
                type="button"
                onClick={() => setViewingProofUrl(null)}
                className="text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-neutral-200 p-1"
              >
                ✕
              </button>
            </div>
            <div className="my-3 flex items-center justify-center bg-neutral-50 dark:bg-[#121212] rounded-xl overflow-hidden max-h-96">
              <img src={viewingProofUrl} alt="Bukti Transfer" className="max-h-96 w-auto object-contain" />
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setViewingProofUrl(null)}
                className="px-4 py-1.5 bg-white hover:bg-neutral-50 dark:hover:bg-neutral-200 text-neutral-950 text-xs font-bold rounded-xl cursor-pointer transition-colors"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
