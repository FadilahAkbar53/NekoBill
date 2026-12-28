import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import {
  Play,
  Search,
  CheckCircle2,
  Eye,
  ShieldAlert,
  Printer,
  Calendar,
  Users,
  Lock,
  Download,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  MapPin
} from 'lucide-react';
import { InvoiceStatus } from '@isp/shared';
import { useAuth } from '../../contexts/AuthContext';
import { InvoicePrintModal } from '../../components/documents/InvoicePrintModal';
import { BatchInvoicePrintModal } from '../../components/documents/BatchInvoicePrintModal';

export const BillingPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { staffUser } = useAuth();
  const isOwner =
    staffUser?.role === 'OWNER' ||
    (staffUser?.role === 'SUPER_ADMIN' && Boolean(staffUser?.isImpersonated));
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<string>('');
  const [selectedPeriod, setSelectedPeriod] = useState<string>('');
  const [selectedRegionId, setSelectedRegionId] = useState<string>('');
  const [selectedPackageId, setSelectedPackageId] = useState<string>('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isExporting, setIsExporting] = useState(false);
  const [isPreparingBatchPrint, setIsPreparingBatchPrint] = useState(false);
  const [batchPrintInvoices, setBatchPrintInvoices] = useState<any[] | null>(null);

  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [showManualModal, setShowManualModal] = useState(false);
  const [manualCustomerId, setManualCustomerId] = useState('');
  const [manualPeriod, setManualPeriod] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
  const [manualDueDate, setManualDueDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return d.toISOString().slice(0, 10);
  });
  const [manualDescription, setManualDescription] = useState('');
  const [manualAmount, setManualAmount] = useState<number>(0);
  const [manualItemType, setManualItemType] = useState('INSTALLATION');
  const [manualNotes, setManualNotes] = useState('');
  const [manualError, setManualError] = useState('');

  const [invoiceToVoid, setInvoiceToVoid] = useState<any | null>(null);
  const [voidInvoiceReason, setVoidInvoiceReason] = useState('');
  const [voidInvoiceError, setVoidInvoiceError] = useState('');

  const [selectedInvoiceForDetail, setSelectedInvoiceForDetail] = useState<any | null>(null);
  const [selectedInvoiceForPrint, setSelectedInvoiceForPrint] = useState<any | null>(null);

  const now = new Date();
  const currentPeriod = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const [generatePeriod, setGeneratePeriod] = useState(currentPeriod);
  const [generateResult, setGenerateResult] = useState<any | null>(null);

  const { data: customersForManual } = useQuery({
    queryKey: ['customers-list-for-manual-invoice'],
    queryFn: async () => (await api.get('/customers', { params: { limit: 2000 } })).data.data,
    enabled: isOwner && showManualModal
  });

  const createManualMutation = useMutation({
    mutationFn: async (payload: any) => (await api.post('/billing/manual', payload)).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['billing-generation-status'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      setShowManualModal(false);
      setManualCustomerId('');
      setManualDescription('');
      setManualAmount(0);
      setManualNotes('');
      setManualError('');
    },
    onError: (err: any) => {
      setManualError(err.response?.data?.message || err.message || 'Gagal membuat invoice manual');
    }
  });

  const voidInvoiceMutation = useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) =>
      (await api.post(`/billing/${id}/void`, { reason })).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      queryClient.invalidateQueries({ queryKey: ['reports-regional-billing'] });
      queryClient.invalidateQueries({ queryKey: ['reports-financial'] });
      queryClient.invalidateQueries({ queryKey: ['reports-aging-ar'] });
      setInvoiceToVoid(null);
      setSelectedInvoiceForDetail(null);
      setVoidInvoiceReason('');
      setVoidInvoiceError('');
    },
    onError: (err: any) => {
      setVoidInvoiceError(err.response?.data?.message || err.message || 'Gagal membatalkan invoice');
    }
  });

  const { data: regionsData } = useQuery({
    queryKey: ['network-regions'],
    queryFn: async () => (await api.get('/network/regions')).data.data
  });

  const { data: packagesData } = useQuery({
    queryKey: ['packages'],
    queryFn: async () => (await api.get('/packages')).data.data
  });

  const { data, isLoading } = useQuery({
    queryKey: [
      'invoices',
      searchTerm,
      selectedStatus,
      selectedPeriod,
      selectedRegionId,
      selectedPackageId,
      page,
      limit
    ],
    queryFn: async () => {
      const res = await api.get('/billing', {
        params: {
          search: searchTerm || undefined,
          status: selectedStatus || undefined,
          period: selectedPeriod || undefined,
          regionId: selectedRegionId || undefined,
          packageId: selectedPackageId || undefined,
          page,
          limit
        }
      });
      return res.data;
    }
  });

  const invoices: any[] = data?.data || [];
  const pagination = data?.pagination || { page: 1, limit: 20, total: 0, totalPages: 1 };
  const availablePeriods: string[] = data?.availablePeriods || [currentPeriod];
  const tabCounts = data?.tabCounts || {
    ALL: 0,
    UNPAID_ALL: 0,
    OVERDUE: 0,
    PENDING_VERIFICATION: 0,
    PARTIALLY_PAID: 0,
    PAID: 0,
    VOID: 0
  };

  const hasActiveFilter = Boolean(
    searchTerm || selectedStatus || selectedPeriod || selectedRegionId || selectedPackageId
  );

  const handleResetFilters = () => {
    setSearchTerm('');
    setSelectedStatus('');
    setSelectedPeriod('');
    setSelectedRegionId('');
    setSelectedPackageId('');
    setPage(1);
    setSelectedIds([]);
  };

  const formatPeriodIndo = (ym: string) => {
    if (!ym || !/^\d{4}-\d{2}$/.test(ym)) return ym;
    const [y, m] = ym.split('-').map(Number);
    const label = new Date(y, m - 1, 1).toLocaleDateString('id-ID', {
      month: 'long',
      year: 'numeric'
    });
    return `${label} (${ym})`;
  };

  const getAgingMeta = (inv: any) => {
    const hasPendingVerification = inv.allocations?.some(
      (a: any) => a?.payment?.status === 'PENDING_VERIFICATION'
    );
    if (hasPendingVerification) {
      return {
        label: 'Menunggu Verifikasi',
        className:
          'bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30',
        plainText: 'Menunggu Verifikasi'
      };
    }
    if (inv.status === InvoiceStatus.PAID) {
      return {
        label: 'Terbayar Lunas',
        className: 'text-emerald-700 dark:text-emerald-400',
        plainText: 'Lunas'
      };
    }
    if (inv.status === InvoiceStatus.VOID) {
      return {
        label: 'Dibatalkan',
        className: 'text-neutral-500 dark:text-neutral-400',
        plainText: 'Void'
      };
    }

    const todayMid = new Date();
    todayMid.setHours(0, 0, 0, 0);
    const dueMid = new Date(inv.dueDate);
    dueMid.setHours(0, 0, 0, 0);
    const diffDays = Math.round((dueMid.getTime() - todayMid.getTime()) / 86400000);

    if (diffDays < 0) {
      const late = Math.abs(diffDays);
      return {
        label: `Telat ${late} hari`,
        className:
          'bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30 font-semibold',
        plainText: `Telat ${late} hari`
      };
    }
    if (diffDays === 0) {
      return {
        label: 'Jatuh Tempo Hari Ini',
        className:
          'bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30 font-semibold',
        plainText: 'Hari Ini'
      };
    }
    if (diffDays <= 7) {
      return {
        label: `H-${diffDays} jatuh tempo`,
        className:
          'bg-sky-100 dark:bg-sky-500/15 text-sky-800 dark:text-sky-300 border border-sky-200 dark:border-sky-500/30 font-semibold',
        plainText: `H-${diffDays}`
      };
    }
    return {
      label: `H-${diffDays}`,
      className: 'text-neutral-500 dark:text-neutral-400',
      plainText: `H-${diffDays}`
    };
  };

  const fetchFilteredBatchInvoices = async () => {
    const res = await api.get('/billing', {
      params: {
        search: searchTerm || undefined,
        status: selectedStatus || undefined,
        period: selectedPeriod || undefined,
        regionId: selectedRegionId || undefined,
        packageId: selectedPackageId || undefined,
        page: 1,
        limit: 1000
      }
    });
    const rows: any[] = res.data?.data || [];
    if (selectedIds.length > 0) {
      const selectedSet = new Set(selectedIds);
      const filteredSelected = rows.filter((r) => selectedSet.has(r.id));
      if (filteredSelected.length > 0) return filteredSelected;
      return invoices.filter((r) => selectedSet.has(r.id));
    }
    return rows;
  };

  const handleExportCsv = async () => {
    setIsExporting(true);
    try {
      const rows = await fetchFilteredBatchInvoices();
      if (rows.length === 0) {
        alert('Tidak ada data tagihan untuk diekspor.');
        return;
      }

      const escapeCsv = (val: unknown) => {
        const str = String(val ?? '').replace(/\r?\n/g, ' ');
        if (/[",;]/.test(str)) {
          return `"${str.replace(/"/g, '""')}"`;
        }
        return str;
      };

      const headers = [
        'No. Invoice',
        'Nama Pelanggan',
        'ID Pelanggan',
        'No. WhatsApp',
        'Wilayah',
        'Paket Layanan',
        'Periode',
        'Tanggal Terbit',
        'Jatuh Tempo',
        'Keterangan Jatuh Tempo',
        'Total Tagihan',
        'Sudah Dibayar',
        'Sisa Tagihan',
        'Status'
      ];

      const lines = rows.map((inv) => {
        const service = inv.customer?.services?.[0];
        const regionName = service?.odpPort?.odp?.odc?.region?.name || inv.regionNameSnap || '-';
        const pkgName = inv.packageNameSnap || service?.package?.name || '-';
        const aging = getAgingMeta(inv);
        return [
          inv.invoiceNumber,
          inv.customer?.fullName || inv.customerNameSnap || 'Pelanggan Dihapus',
          inv.customer?.customerNumber || inv.customerNumberSnap || '-',
          inv.customer?.phone || inv.customerPhoneSnap || '-',
          regionName,
          pkgName,
          inv.billingPeriod,
          new Date(inv.issueDate).toLocaleDateString('id-ID'),
          new Date(inv.dueDate).toLocaleDateString('id-ID'),
          aging.plainText,
          inv.totalAmount,
          inv.paidAmount,
          inv.remainingAmount,
          inv.status
        ]
          .map(escapeCsv)
          .join(',');
      });

      const csvContent = '\uFEFF' + [headers.map(escapeCsv).join(','), ...lines].join('\r\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `tagihan-invoice-${selectedPeriod || 'semua'}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch {
      alert('Gagal mengekspor daftar invoice ke CSV.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleOpenBatchPrint = async () => {
    setIsPreparingBatchPrint(true);
    try {
      const rows = await fetchFilteredBatchInvoices();
      if (rows.length === 0) {
        alert('Tidak ada tagihan untuk dicetak.');
        return;
      }
      if (rows.length > 200) {
        alert(
          `Ditemukan ${rows.length} tagihan. Demi performa cetak PDF, hanya 200 tagihan pertama yang disiapkan. Gunakan filter periode/wilayah untuk mencetak sisanya.`
        );
      }
      setBatchPrintInvoices(rows.slice(0, 200));
    } catch {
      alert('Gagal menyiapkan data cetak massal.');
    } finally {
      setIsPreparingBatchPrint(false);
    }
  };

  const pageInvoiceIds = invoices.map((i) => i.id);
  const allOnPageSelected =
    pageInvoiceIds.length > 0 && pageInvoiceIds.every((id) => selectedIds.includes(id));

  const toggleSelectAllOnPage = () => {
    if (allOnPageSelected) {
      setSelectedIds((prev) => prev.filter((id) => !pageInvoiceIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageInvoiceIds])));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const { data: generationStatus } = useQuery({
    queryKey: ['billing-generation-status', currentPeriod],
    queryFn: async () => {
      const res = await api.get('/billing/generation-status', {
        params: { period: currentPeriod }
      });
      return res.data.data;
    }
  });

  const { data: modalGenerationStatus } = useQuery({
    queryKey: ['billing-generation-status', generatePeriod],
    queryFn: async () => {
      const res = await api.get('/billing/generation-status', {
        params: { period: generatePeriod }
      });
      return res.data.data;
    },
    enabled: showGenerateModal
  });

  const generateMutation = useMutation({
    mutationFn: async (billingPeriod: string) => {
      const res = await api.post('/billing/generate', { billingPeriod });
      return res.data;
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['billing-generation-status'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      setGenerateResult(res.data);
    }
  });

  const hasAutoRunCurrent = Boolean(generationStatus?.hasAutoGeneratedForPeriod);
  const autoEnabledCurrent = Boolean(generationStatus?.autoGenerateEnabled);
  const autoDayCurrent = generationStatus?.autoGenerateDay ?? 1;
  const unbilledCountCurrent = generationStatus?.unbilledNewCustomersCount ?? 0;
  const isManualButtonLocked = hasAutoRunCurrent && unbilledCountCurrent === 0;

  const formatRupiah = (val: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0
    }).format(val || 0);
  };

  const getStatusBadge = (status: InvoiceStatus) => {
    switch (status) {
      case InvoiceStatus.PAID:
        return <span className="px-2.5 py-1 bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30 rounded-full text-xs font-semibold">Lunas</span>;
      case InvoiceStatus.ISSUED:
        return <span className="px-2.5 py-1 bg-sky-100 dark:bg-sky-500/15 text-sky-800 dark:text-sky-300 border border-sky-200 dark:border-sky-500/30 rounded-full text-xs font-semibold">Terbit</span>;
      case InvoiceStatus.PARTIALLY_PAID:
        return <span className="px-2.5 py-1 bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30 rounded-full text-xs font-semibold">Sebagian</span>;
      case InvoiceStatus.OVERDUE:
        return <span className="px-2.5 py-1 bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 rounded-full text-xs font-semibold">Jatuh Tempo</span>;
      case InvoiceStatus.VOID:
        return <span className="px-2.5 py-1 bg-neutral-200 dark:bg-[#303030] text-neutral-900 dark:text-neutral-200 rounded-full text-xs font-semibold">Batal (Void)</span>;
      default:
        return <span className="px-2.5 py-1 bg-neutral-100 dark:bg-[#262626] text-neutral-900 dark:text-neutral-200 rounded-full text-xs font-semibold">{status}</span>;
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-neutral-200 dark:border-neutral-800">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#FC4C13]">
            Penagihan & Invoice
          </p>
          <h2 className="text-2xl font-semibold tracking-tight text-neutral-950 dark:text-white mt-0.5">
            Tagihan & Invoice Pelanggan
          </h2>
          <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-0.5">
            Siklus penagihan otomatis idempoten dengan snapshot tarif dan penangguhan isolir.
          </p>
        </div>

        <div className="flex flex-col sm:items-end gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            {autoEnabledCurrent && (
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border ${
                  hasAutoRunCurrent
                    ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30'
                    : 'bg-sky-50 dark:bg-sky-500/10 text-sky-800 dark:text-sky-300 border-sky-200 dark:border-sky-500/30'
                }`}
              >
                <Calendar className="h-3.5 w-3.5" />
                <span>
                  {hasAutoRunCurrent
                    ? `Auto-Generate ${currentPeriod} Selesai`
                    : `Auto-Generate Terjadwal: Tiap Tgl ${autoDayCurrent}`}
                </span>
              </span>
            )}

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={isExporting || pagination.total === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white dark:bg-[#1D1D1D] hover:bg-neutral-50 dark:hover:bg-[#262626] text-neutral-900 dark:text-neutral-100 border border-neutral-200 dark:border-neutral-700 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
              title="Export daftar tagihan terfilter ke Excel (CSV)"
            >
              <Download className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>
                {isExporting
                  ? 'Mengekspor...'
                  : selectedIds.length > 0
                  ? `Export CSV (${selectedIds.length})`
                  : 'Export CSV'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleOpenBatchPrint}
              disabled={isPreparingBatchPrint || pagination.total === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white dark:bg-[#1D1D1D] hover:bg-neutral-50 dark:hover:bg-[#262626] text-neutral-900 dark:text-neutral-100 border border-neutral-200 dark:border-neutral-700 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
              title="Cetak slip tagihan secara massal (A4 / PDF)"
            >
              <Printer className="h-3.5 w-3.5 text-[#FC4C13]" />
              <span>
                {isPreparingBatchPrint
                  ? 'Menyiapkan...'
                  : selectedIds.length > 0
                  ? `Cetak Massal (${selectedIds.length})`
                  : 'Cetak Massal'}
              </span>
            </button>

            {isOwner && (
              <button
                type="button"
                onClick={() => {
                  setManualError('');
                  setShowManualModal(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white dark:bg-[#1D1D1D] hover:bg-neutral-50 dark:hover:bg-[#262626] text-neutral-900 dark:text-neutral-100 border border-neutral-200 dark:border-neutral-700 text-xs font-semibold transition-colors cursor-pointer"
                title="Buat invoice manual (instalasi / denda / penyesuaian)"
              >
                <span>+ Invoice Manual</span>
              </button>
            )}

            {isOwner && (
              <button
                type="button"
                disabled={isManualButtonLocked}
                onClick={() => {
                  setGenerateResult(null);
                  setGeneratePeriod(currentPeriod);
                  setShowGenerateModal(true);
                }}
                title={
                  isManualButtonLocked
                    ? 'Auto-generate periode ini sudah selesai dan semua pelanggan aktif telah ditagih. Tombol akan aktif otomatis jika ada pelanggan baru.'
                    : unbilledCountCurrent > 0
                    ? `Ada ${unbilledCountCurrent} pelanggan baru yang belum mendapat tagihan periode ${currentPeriod}`
                    : 'Generate tagihan bulanan secara manual'
                }
                className={`relative inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
                  isManualButtonLocked
                    ? 'bg-neutral-200 dark:bg-[#262626] text-neutral-500 dark:text-neutral-400 border border-neutral-300 dark:border-neutral-700 cursor-not-allowed opacity-80'
                    : 'bg-[#FC4C13] hover:bg-[#e0400d] text-white shadow-xs cursor-pointer'
                }`}
              >
                {isManualButtonLocked ? (
                  <Lock className="h-3.5 w-3.5" />
                ) : (
                  <Play className="h-3.5 w-3.5" />
                )}
                <span>
                  {isManualButtonLocked
                    ? 'Generate Manual OFF'
                    : hasAutoRunCurrent && unbilledCountCurrent > 0
                    ? 'Generate Tagihan Pelanggan Baru'
                    : 'Generate Tagihan Manual'}
                </span>
                {unbilledCountCurrent > 0 && (
                  <span
                    className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-white text-[#FC4C13] font-extrabold text-[11px] shadow-xs"
                    title={`${unbilledCountCurrent} pelanggan aktif baru belum ditagih`}
                  >
                    {unbilledCountCurrent}
                  </span>
                )}
              </button>
            )}
          </div>
          {hasAutoRunCurrent && unbilledCountCurrent === 0 && (
            <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
              Semua {generationStatus?.totalEligibleActiveCustomers ?? 0} pelanggan aktif periode {currentPeriod} sudah tertagih otomatis.
            </span>
          )}
          {hasAutoRunCurrent && unbilledCountCurrent > 0 && (
            <span className="text-[11px] text-[#FC4C13] font-semibold">
              Terdeteksi {unbilledCountCurrent} pelanggan baru belum menerima tagihan periode {currentPeriod}.
            </span>
          )}
        </div>
      </div>

      {/* Quick Status Tabs + Multi-Filter Bar */}
      <div className="bg-white dark:bg-[#1D1D1D] rounded-xl border border-neutral-200 dark:border-neutral-800 overflow-hidden">
        {/* Quick Filter Tabs */}
        <div className="px-3.5 pt-2.5 border-b border-neutral-200 dark:border-neutral-800 flex items-center gap-2 overflow-x-auto no-scrollbar">
          {[
            { key: '', label: 'Semua', count: tabCounts.ALL },
            { key: 'UNPAID_ALL', label: 'Belum Bayar', count: tabCounts.UNPAID_ALL },
            { key: InvoiceStatus.OVERDUE, label: 'Jatuh Tempo', count: tabCounts.OVERDUE },
            { key: 'PENDING_VERIFICATION', label: 'Menunggu Verifikasi', count: tabCounts.PENDING_VERIFICATION },
            { key: InvoiceStatus.PARTIALLY_PAID, label: 'Sebagian', count: tabCounts.PARTIALLY_PAID },
            { key: InvoiceStatus.PAID, label: 'Lunas', count: tabCounts.PAID },
            { key: InvoiceStatus.VOID, label: 'Void', count: tabCounts.VOID }
          ].map((tab) => {
            const active = selectedStatus === tab.key;
            return (
              <button
                key={tab.key || 'ALL'}
                type="button"
                onClick={() => {
                  setSelectedStatus(tab.key);
                  setPage(1);
                }}
                className={`pb-2.5 px-2.5 border-b-2 text-xs font-semibold whitespace-nowrap flex items-center gap-1.5 transition-colors cursor-pointer ${
                  active
                    ? 'border-[#FC4C13] text-[#FC4C13]'
                    : 'border-transparent text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold tabular-nums ${
                    active
                      ? 'bg-[#FC4C13] text-white'
                      : 'bg-neutral-100 dark:bg-[#262626] text-neutral-700 dark:text-neutral-300'
                  }`}
                >
                  {tab.count ?? 0}
                </span>
              </button>
            );
          })}
        </div>

        {/* Filter Inputs */}
        <div className="p-3.5 flex flex-col lg:flex-row gap-2.5">
          <div className="flex-1 relative">
            <Search className="h-4 w-4 absolute left-3.5 top-2.5 text-neutral-600 dark:text-neutral-400" />
            <input
              type="text"
              placeholder="Cari nomor invoice, nama pelanggan, ID pelanggan, atau paket..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPage(1);
              }}
              className="w-full pl-9 pr-4 py-2 bg-neutral-50 dark:bg-[#242424] border border-neutral-200 dark:border-neutral-800 rounded-lg text-xs text-neutral-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Period Filter */}
            <select
              value={selectedPeriod}
              onChange={(e) => {
                setSelectedPeriod(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 bg-neutral-50 dark:bg-[#242424] border border-neutral-200 dark:border-neutral-800 rounded-lg text-xs font-medium text-neutral-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#FC4C13]/30"
              title="Filter Periode Tagihan"
            >
              <option value="">Semua Periode</option>
              {Array.from(new Set([currentPeriod, ...availablePeriods])).map((p) => (
                <option key={p} value={p}>
                  {formatPeriodIndo(p)}
                </option>
              ))}
            </select>

            {/* Region Filter */}
            <select
              value={selectedRegionId}
              onChange={(e) => {
                setSelectedRegionId(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 bg-neutral-50 dark:bg-[#242424] border border-neutral-200 dark:border-neutral-800 rounded-lg text-xs font-medium text-neutral-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#FC4C13]/30"
              title="Filter Wilayah"
            >
              <option value="">Semua Wilayah</option>
              {(regionsData || []).map((r: any) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>

            {/* Package Filter */}
            <select
              value={selectedPackageId}
              onChange={(e) => {
                setSelectedPackageId(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 bg-neutral-50 dark:bg-[#242424] border border-neutral-200 dark:border-neutral-800 rounded-lg text-xs font-medium text-neutral-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#FC4C13]/30"
              title="Filter Paket Layanan"
            >
              <option value="">Semua Paket</option>
              {(packagesData || []).map((pkg: any) => (
                <option key={pkg.id} value={pkg.id}>
                  {pkg.name}
                </option>
              ))}
            </select>

            {hasActiveFilter && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg bg-neutral-100 dark:bg-[#262626] hover:bg-neutral-200 dark:hover:bg-[#333] text-neutral-700 dark:text-neutral-200 text-xs font-semibold cursor-pointer"
                title="Reset Semua Filter"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Invoices Table */}
      <div className="bg-white dark:bg-[#1D1D1D] rounded-xl border border-neutral-200 dark:border-neutral-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-neutral-50 dark:bg-[#242424] text-neutral-600 dark:text-neutral-400 font-medium text-xs border-b border-neutral-200 dark:border-neutral-800">
              <tr>
                <th className="py-3 pl-4 pr-2 w-8">
                  <input
                    type="checkbox"
                    checked={allOnPageSelected}
                    onChange={toggleSelectAllOnPage}
                    className="rounded border-neutral-300 dark:border-neutral-700 accent-[#FC4C13] cursor-pointer"
                    title="Pilih semua invoice di halaman ini"
                  />
                </th>
                <th className="py-3 px-3">No. Invoice</th>
                <th className="py-3 px-4">Pelanggan</th>
                <th className="py-3 px-4">Periode & Paket</th>
                <th className="py-3 px-4 text-right">Total Tagihan</th>
                <th className="py-3 px-4 text-right">Sisa Tagihan</th>
                <th className="py-3 px-4">Jatuh Tempo</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
              {isLoading ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-neutral-600 dark:text-neutral-400 text-xs">Memuat tagihan...</td>
                </tr>
              ) : invoices.length > 0 ? (
                invoices.map((inv: any) => {
                  const service = inv.customer?.services?.[0];
                  const regionName = service?.odpPort?.odp?.odc?.region?.name || inv.regionNameSnap;
                  const pkgName = inv.packageNameSnap || service?.package?.name || '-';
                  const speedMbps = service?.package?.speedMbps;
                  const aging = getAgingMeta(inv);
                  const isChecked = selectedIds.includes(inv.id);
                  const displayCustomerName =
                    inv.customer?.fullName || inv.customerNameSnap || 'Pelanggan Dihapus';
                  const displayCustomerNumber =
                    inv.customer?.customerNumber || inv.customerNumberSnap || '-';

                  return (
                    <tr
                      key={inv.id}
                      onClick={() => setSelectedInvoiceForDetail(inv)}
                      className={`hover:bg-neutral-50 dark:hover:bg-[#242424]/70 transition-colors cursor-pointer ${
                        isChecked ? 'bg-[#FC4C13]/[0.04] dark:bg-[#FC4C13]/[0.08]' : ''
                      }`}
                    >
                      <td className="py-3.5 pl-4 pr-2" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleSelectOne(inv.id)}
                          className="rounded border-neutral-300 dark:border-neutral-700 accent-[#FC4C13] cursor-pointer"
                        />
                      </td>
                      <td className="py-3.5 px-3 font-mono font-medium text-neutral-950 dark:text-white text-xs whitespace-nowrap">
                        {inv.invoiceNumber}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-neutral-950 dark:text-white text-sm">
                          {displayCustomerName}
                          {!inv.customer && (
                            <span className="ml-1.5 px-1.5 py-0.5 rounded text-[9px] font-semibold bg-neutral-200 dark:bg-[#303030] text-neutral-600 dark:text-neutral-300">
                              Arsip
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-neutral-600 dark:text-neutral-400 mt-0.5">
                          <span className="font-mono">{displayCustomerNumber}</span>
                          {regionName && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded bg-neutral-100 dark:bg-[#262626] text-[10px] text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700">
                              <MapPin className="h-2.5 w-2.5 text-[#FC4C13]" />
                              {regionName}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-mono text-neutral-900 dark:text-neutral-200 text-xs font-semibold">
                          {inv.billingPeriod}
                        </div>
                        <div className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-0.5 truncate max-w-[180px]" title={pkgName}>
                          {pkgName}
                          {speedMbps ? ` · ${speedMbps} Mbps` : ''}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right font-semibold text-neutral-950 dark:text-white text-sm tabular-nums whitespace-nowrap">
                        {formatRupiah(inv.totalAmount)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-semibold text-rose-600 dark:text-rose-400 text-sm tabular-nums whitespace-nowrap">
                        {formatRupiah(inv.remainingAmount)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="text-neutral-800 dark:text-neutral-200 text-xs tabular-nums font-mono">
                          {new Date(inv.dueDate).toLocaleDateString('id-ID')}
                        </div>
                        <div className="mt-1">
                          <span className={`inline-block text-[10px] px-1.5 py-0.5 rounded-md ${aging.className}`}>
                            {aging.label}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">{getStatusBadge(inv.status)}</td>
                      <td className="py-3.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => setSelectedInvoiceForDetail(inv)}
                            className="p-2 text-neutral-600 dark:text-neutral-400 hover:text-[#FC4C13] hover:bg-neutral-100 dark:hover:bg-[#262626] rounded-lg transition-colors cursor-pointer"
                            title="Lihat Detail Invoice"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => setSelectedInvoiceForPrint(inv)}
                            className="p-2 text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-[#262626] rounded-lg transition-colors cursor-pointer"
                            title="Cetak / Ekspor PDF"
                          >
                            <Printer className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-neutral-600 dark:text-neutral-400 text-xs">Tidak ada tagihan ditemukan.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="px-4 py-3 border-t border-neutral-200 dark:border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs bg-neutral-50/50 dark:bg-[#171717]">
          <div className="flex items-center gap-3 text-neutral-600 dark:text-neutral-400">
            <span className="tabular-nums">
              Menampilkan{' '}
              <strong className="text-neutral-950 dark:text-white">
                {pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1}–
                {Math.min(pagination.page * pagination.limit, pagination.total)}
              </strong>{' '}
              dari <strong className="text-neutral-950 dark:text-white">{pagination.total}</strong> tagihan
            </span>
            {selectedIds.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="text-[#FC4C13] font-semibold hover:underline cursor-pointer"
              >
                Bersihkan {selectedIds.length} pilihan
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5">
              <span className="text-neutral-600 dark:text-neutral-400">Baris:</span>
              <select
                value={limit}
                onChange={(e) => {
                  setLimit(Number(e.target.value));
                  setPage(1);
                }}
                className="px-2 py-1 bg-white dark:bg-[#222] border border-neutral-200 dark:border-neutral-700 rounded-lg text-xs font-semibold text-neutral-900 dark:text-neutral-100"
              >
                {[10, 20, 50, 100].map((sz) => (
                  <option key={sz} value={sz}>
                    {sz}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={pagination.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="p-1.5 rounded-lg bg-white dark:bg-[#222] border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-[#2c2c2c] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                title="Halaman Sebelumnya"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <span className="px-2.5 font-mono font-semibold text-neutral-800 dark:text-neutral-200 tabular-nums">
                Hal {pagination.page} / {pagination.totalPages}
              </span>
              <button
                type="button"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                className="p-1.5 rounded-lg bg-white dark:bg-[#222] border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-[#2c2c2c] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                title="Halaman Berikutnya"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Modal Generate Invoices */}
      {showGenerateModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 dark:bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1D1D1D] rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3 border-neutral-200 dark:border-neutral-800">
              <h3 className="font-bold text-neutral-950 dark:text-neutral-100 text-base">Generate Tagihan Bulanan</h3>
              <button onClick={() => setShowGenerateModal(false)} className="text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-neutral-200 font-bold">✕</button>
            </div>

            <div className="p-3 bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-amber-800 dark:text-amber-300 rounded-xl text-xs space-y-1">
              <div className="font-bold flex items-center gap-1.5">
                <ShieldAlert className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                <span>Aturan Penagihan Terisolir</span>
              </div>
              <p className="text-[11px] leading-relaxed">
                Pelanggan yang berstatus <strong>Terisolir</strong> akan otomatis <strong>ditangguhkan</strong> dari pembuatan tagihan baru sampai tunggakan dibayar dan layanan diaktifkan kembali.
              </p>
            </div>

            {generateResult ? (
              <div className="p-4 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-300 rounded-xl text-xs space-y-2">
                <div className="font-bold flex items-center gap-1.5 text-sm">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Proses Generate Berhasil!</span>
                </div>
                <div className="space-y-1 font-mono text-[11px]">
                  <div>Periode: <strong>{generateResult.billingPeriod}</strong></div>
                  <div>Pelanggan Aktif Terproses: <strong>{generateResult.totalEligible}</strong></div>
                  <div>Invoice Baru Diterbitkan: <strong>{generateResult.generatedCount}</strong></div>
                  {generateResult.syncedCount > 0 && (
                    <div className="text-sky-800 dark:text-sky-300 font-bold">
                      Jatuh Tempo Disinkronkan: <strong>{generateResult.syncedCount}</strong>
                    </div>
                  )}
                  <div>Dilewati (Sudah ada / Ditangguhkan): <strong>{generateResult.skippedCount}</strong></div>
                </div>
                <button
                  onClick={() => setShowGenerateModal(false)}
                  className="w-full mt-2 py-2 bg-emerald-600 text-white rounded-lg font-semibold text-xs"
                >
                  Tutup
                </button>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  generateMutation.mutate(generatePeriod);
                }}
                className="space-y-4 text-xs"
              >
                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Periode Tagihan (YYYY-MM)</label>
                  <input
                    type="month"
                    required
                    value={generatePeriod}
                    onChange={(e) => setGeneratePeriod(e.target.value)}
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl font-mono text-sm"
                  />
                  <span className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-1 block">
                    Sistem idempoten: jika proses dijalankan dua kali, tidak akan membuat invoice ganda.
                  </span>
                </div>

                {/* Live Info Pelanggan Baru Belum Tertagih pada Periode Terpilih */}
                {(() => {
                  const mStatus = modalGenerationStatus || generationStatus;
                  if (!mStatus) return null;
                  const newList = mStatus.unbilledNewCustomers || [];
                  const modalLocked = mStatus.hasAutoGeneratedForPeriod && newList.length === 0;

                  if (modalLocked) {
                    return (
                      <div className="p-3 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 rounded-xl text-emerald-800 dark:text-emerald-300 space-y-1">
                        <div className="font-bold flex items-center gap-1.5">
                          <CheckCircle2 className="h-4 w-4 shrink-0" />
                          <span>Periode {mStatus.billingPeriod} Sudah Auto-Generate</span>
                        </div>
                        <p className="text-[11px]">
                          Seluruh {mStatus.totalEligibleActiveCustomers} pelanggan aktif telah mendapatkan invoice untuk periode ini.
                        </p>
                      </div>
                    );
                  }

                  if (newList.length > 0) {
                    return (
                      <div className="p-3 bg-sky-50 dark:bg-sky-500/10 border border-sky-200 dark:border-sky-500/30 rounded-xl space-y-2">
                        <div className="flex items-center justify-between text-sky-900 dark:text-sky-200 font-bold">
                          <span className="flex items-center gap-1.5">
                            <Users className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                            <span>Pelanggan Baru Belum Ditagih</span>
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-[#FC4C13] text-white text-[11px] font-extrabold">
                            {newList.length}
                          </span>
                        </div>
                        <div className="max-h-28 overflow-y-auto space-y-1 pr-1">
                          {newList.map((c: any) => (
                            <div
                              key={c.id}
                              className="flex items-center justify-between text-[11px] bg-white dark:bg-[#141414] px-2.5 py-1.5 rounded-lg border border-sky-200/70 dark:border-neutral-800"
                            >
                              <div>
                                <div className="font-semibold text-neutral-950 dark:text-white">{c.fullName}</div>
                                <div className="font-mono text-[10px] text-neutral-500">{c.customerNumber} · {c.packageName}</div>
                              </div>
                              <span className="text-[10px] text-neutral-500 font-mono">
                                Aktif {new Date(c.activatedAt).toLocaleDateString('id-ID')}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div className="p-3 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-[11px] text-neutral-600 dark:text-neutral-400">
                      Semua pelanggan aktif sudah memiliki tagihan untuk periode {mStatus.billingPeriod}.
                    </div>
                  );
                })()}

                <div className="pt-2 flex justify-end gap-2">
                  <button type="button" onClick={() => setShowGenerateModal(false)} className="px-4 py-2 bg-white hover:bg-neutral-50 dark:hover:bg-neutral-200 text-neutral-950 font-semibold rounded-lg cursor-pointer">Batal</button>
                  <button
                    type="submit"
                    disabled={
                      generateMutation.isPending ||
                      Boolean(
                        (modalGenerationStatus || generationStatus)?.hasAutoGeneratedForPeriod &&
                        ((modalGenerationStatus || generationStatus)?.unbilledNewCustomersCount ?? 0) === 0
                      )
                    }
                    className="px-4 py-2 bg-[#FC4C13] hover:bg-[#e0400d] disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg font-medium cursor-pointer"
                  >
                    {generateMutation.isPending ? 'Memproses Tagihan...' : 'Jalankan Generate'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Modal Invoice Detail */}
      {selectedInvoiceForDetail && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 dark:bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1D1D1D] rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3 border-neutral-200 dark:border-neutral-800">
              <div>
                <span className="font-mono text-xs font-bold text-sky-800 dark:text-sky-300">{selectedInvoiceForDetail.invoiceNumber}</span>
                <h3 className="font-bold text-neutral-950 dark:text-neutral-100 text-base">Rincian Invoice Pelanggan</h3>
              </div>
              <button onClick={() => setSelectedInvoiceForDetail(null)} className="text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-neutral-200 font-bold">✕</button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-neutral-50 dark:bg-[#141414] p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800">
              <div>
                <span className="text-neutral-600 dark:text-neutral-400 block">Nama Pelanggan</span>
                <strong className="text-neutral-950 dark:text-neutral-100">
                  {selectedInvoiceForDetail.customer?.fullName ||
                    selectedInvoiceForDetail.customerNameSnap ||
                    'Pelanggan Dihapus'}
                </strong>
              </div>
              <div>
                <span className="text-neutral-600 dark:text-neutral-400 block">Periode Tagihan</span>
                <strong className="text-neutral-950 dark:text-neutral-100 font-mono">{selectedInvoiceForDetail.billingPeriod}</strong>
              </div>
              <div>
                <span className="text-neutral-600 dark:text-neutral-400 block">Tanggal Terbit</span>
                <span className="text-neutral-900 dark:text-neutral-200">{new Date(selectedInvoiceForDetail.issueDate).toLocaleDateString('id-ID')}</span>
              </div>
              <div>
                <span className="text-neutral-600 dark:text-neutral-400 block">Jatuh Tempo</span>
                <span className="text-rose-600 dark:text-rose-400 font-semibold">{new Date(selectedInvoiceForDetail.dueDate).toLocaleDateString('id-ID')}</span>
              </div>
            </div>

            {/* Line items */}
            <div className="space-y-2">
              <span className="text-xs font-bold text-neutral-900 dark:text-neutral-200">Rincian Komponen Biaya</span>
              <div className="border border-neutral-200 dark:border-neutral-800 rounded-xl overflow-hidden text-xs">
                {selectedInvoiceForDetail.items?.map((item: any) => (
                  <div key={item.id} className="p-3 flex justify-between border-b last:border-0 border-neutral-200 dark:border-neutral-800">
                    <span className="text-neutral-900 dark:text-neutral-200">{item.description}</span>
                    <span className="font-bold text-neutral-950 dark:text-white">{formatRupiah(item.amount)}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-neutral-50 dark:bg-[#141414] p-3.5 rounded-xl space-y-1.5 text-xs">
              <div className="flex justify-between text-neutral-800 dark:text-neutral-300">
                <span>Total Tagihan</span>
                <span className="font-bold text-neutral-950 dark:text-neutral-100">{formatRupiah(selectedInvoiceForDetail.totalAmount)}</span>
              </div>
              <div className="flex justify-between text-emerald-800 dark:text-emerald-300">
                <span>Sudah Dibayar</span>
                <span className="font-bold">{formatRupiah(selectedInvoiceForDetail.paidAmount)}</span>
              </div>
              <div className="flex justify-between text-rose-600 dark:text-rose-400 text-sm font-extrabold pt-1 border-t border-neutral-200 dark:border-neutral-700">
                <span>Sisa Pembayaran</span>
                <span>{formatRupiah(selectedInvoiceForDetail.remainingAmount)}</span>
              </div>
            </div>

            <div className="pt-2 flex justify-between items-center gap-2">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    setSelectedInvoiceForPrint(selectedInvoiceForDetail);
                    setSelectedInvoiceForDetail(null);
                  }}
                  className="flex items-center gap-1.5 px-4 py-2 bg-[#FC4C13] hover:bg-[#e0400d] text-white rounded-xl text-xs font-semibold shadow-xs transition-all cursor-pointer"
                >
                  <Printer className="h-4 w-4" />
                  <span>Cetak / Ekspor PDF</span>
                </button>
                {isOwner &&
                  selectedInvoiceForDetail.status !== InvoiceStatus.VOID &&
                  selectedInvoiceForDetail.status !== InvoiceStatus.PAID &&
                  Number(selectedInvoiceForDetail.paidAmount || 0) === 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setVoidInvoiceError('');
                        setVoidInvoiceReason('');
                        setInvoiceToVoid(selectedInvoiceForDetail);
                      }}
                      className="px-3 py-2 bg-rose-50 dark:bg-rose-500/10 hover:bg-rose-100 dark:hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30 rounded-xl text-xs font-semibold cursor-pointer"
                    >
                      Void Invoice
                    </button>
                  )}
              </div>

              <button
                onClick={() => setSelectedInvoiceForDetail(null)}
                className="px-4 py-2 bg-white hover:bg-neutral-50 dark:hover:bg-neutral-200 text-neutral-950 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Buat Invoice Manual (Owner only) */}
      {showManualModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 dark:bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1D1D1D] rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3 border-neutral-200 dark:border-neutral-800">
              <h3 className="font-bold text-neutral-950 dark:text-neutral-100 text-base">Buat Invoice Manual</h3>
              <button onClick={() => setShowManualModal(false)} className="text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-neutral-200 font-bold">✕</button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setManualError('');
                createManualMutation.mutate({
                  customerId: manualCustomerId,
                  billingPeriod: manualPeriod,
                  dueDate: manualDueDate,
                  items: [
                    {
                      description: manualDescription.trim(),
                      amount: Number(manualAmount),
                      itemType: manualItemType
                    }
                  ],
                  notes: manualNotes.trim() || undefined
                });
              }}
              className="space-y-3 text-xs"
            >
              <div>
                <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Pelanggan</label>
                <select
                  required
                  value={manualCustomerId}
                  onChange={(e) => setManualCustomerId(e.target.value)}
                  className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl"
                >
                  <option value="">-- Pilih Pelanggan --</option>
                  {(customersForManual || []).map((c: any) => (
                    <option key={c.id} value={c.id}>
                      {c.fullName} ({c.customerNumber})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Periode</label>
                  <input
                    type="month"
                    required
                    value={manualPeriod}
                    onChange={(e) => setManualPeriod(e.target.value)}
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Jatuh Tempo</label>
                  <input
                    type="date"
                    required
                    value={manualDueDate}
                    onChange={(e) => setManualDueDate(e.target.value)}
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Jenis Item</label>
                  <select
                    value={manualItemType}
                    onChange={(e) => setManualItemType(e.target.value)}
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl"
                  >
                    <option value="INSTALLATION">Biaya Instalasi</option>
                    <option value="PENALTY">Denda / Penalti</option>
                    <option value="OTHER">Penyesuaian / Lainnya</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Nominal (Rp)</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={manualAmount}
                    onChange={(e) => setManualAmount(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl font-mono font-bold"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Deskripsi Item</label>
                <input
                  type="text"
                  required
                  placeholder="misal: Biaya pasang baru / penarikan kabel FO"
                  value={manualDescription}
                  onChange={(e) => setManualDescription(e.target.value)}
                  className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Catatan (Opsional)</label>
                <input
                  type="text"
                  value={manualNotes}
                  onChange={(e) => setManualNotes(e.target.value)}
                  className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl"
                />
              </div>
              {manualError && (
                <div className="p-2.5 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 rounded-lg text-rose-700 dark:text-rose-300 font-medium">
                  {manualError}
                </div>
              )}
              <div className="pt-2 flex justify-end gap-2">
                <button type="button" onClick={() => setShowManualModal(false)} className="px-4 py-2 bg-white hover:bg-neutral-50 text-neutral-950 font-semibold rounded-lg cursor-pointer">
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={createManualMutation.isPending}
                  className="px-4 py-2 bg-[#FC4C13] hover:bg-[#e0400d] text-white font-semibold rounded-lg cursor-pointer disabled:opacity-50"
                >
                  {createManualMutation.isPending ? 'Menyimpan...' : 'Terbitkan Invoice'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Void Invoice (Owner only) */}
      {invoiceToVoid && (
        <div className="fixed inset-0 z-[60] bg-slate-900/50 dark:bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1D1D1D] rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3 border-neutral-200 dark:border-neutral-800">
              <h3 className="font-bold text-rose-700 dark:text-rose-300 text-base">Batalkan Invoice (VOID)</h3>
              <button onClick={() => setInvoiceToVoid(null)} className="text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-neutral-200 font-bold">✕</button>
            </div>
            <p className="text-xs text-neutral-600 dark:text-neutral-400">
              Invoice <strong className="font-mono text-neutral-950 dark:text-white">{invoiceToVoid.invoiceNumber}</strong> senilai{' '}
              <strong>{formatRupiah(invoiceToVoid.totalAmount)}</strong> akan ditandai VOID (tidak dihapus dari riwayat).
            </p>
            <div>
              <label className="block text-xs font-bold text-neutral-900 dark:text-neutral-200 mb-1">Alasan Pembatalan (min 5 karakter)</label>
              <textarea
                rows={3}
                value={voidInvoiceReason}
                onChange={(e) => setVoidInvoiceReason(e.target.value)}
                placeholder="misal: Double tagihan atau salah nominal paket..."
                className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs"
              />
            </div>
            {voidInvoiceError && (
              <div className="p-2.5 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 rounded-lg text-rose-700 dark:text-rose-300 text-xs font-medium">
                {voidInvoiceError}
              </div>
            )}
            <div className="flex justify-end gap-2 text-xs">
              <button type="button" onClick={() => setInvoiceToVoid(null)} className="px-4 py-2 bg-white hover:bg-neutral-50 text-neutral-950 font-semibold rounded-lg cursor-pointer">
                Batal
              </button>
              <button
                type="button"
                disabled={voidInvoiceMutation.isPending || voidInvoiceReason.trim().length < 5}
                onClick={() => voidInvoiceMutation.mutate({ id: invoiceToVoid.id, reason: voidInvoiceReason })}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-semibold rounded-lg cursor-pointer disabled:opacity-50"
              >
                {voidInvoiceMutation.isPending ? 'Membatalkan...' : 'Eksekusi VOID'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Cetak / Ekspor PDF Invoice */}
      {selectedInvoiceForPrint && (
        <InvoicePrintModal
          invoice={selectedInvoiceForPrint}
          onClose={() => setSelectedInvoiceForPrint(null)}
        />
      )}

      {/* Modal Cetak Massal Tagihan */}
      {batchPrintInvoices && (
        <BatchInvoicePrintModal
          invoices={batchPrintInvoices}
          onClose={() => setBatchPrintInvoices(null)}
        />
      )}
    </div>
  );
};

