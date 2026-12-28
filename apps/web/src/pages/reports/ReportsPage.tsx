import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { formatRupiah, formatDateIndo } from '../../lib/format';
import { FinancialReportPrintModal } from '../../components/documents/FinancialReportPrintModal';
import {
  Wallet,
  FileSpreadsheet,
  Layers,
  RefreshCw,
  Phone,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Printer,
  MapPin,
  Search,
  Calendar,
  CheckCircle2,
  Clock
} from 'lucide-react';

function getMonthRangeYmd(billingPeriod: string) {
  const [y, m] = billingPeriod.split('-').map(Number);
  const start = new Date(y, m - 1, 1);
  const end = new Date(y, m, 0);
  const fmt = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return { startDate: fmt(start), endDate: fmt(end) };
}

function formatMonthLabelIndo(billingPeriod: string) {
  if (!/^\d{4}-\d{2}$/.test(billingPeriod)) return billingPeriod;
  const [y, m] = billingPeriod.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('id-ID', {
    month: 'long',
    year: 'numeric'
  });
}

export const ReportsPage: React.FC = () => {
  const { staffUser } = useAuth();

  const now = new Date();
  const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevMonthStr = `${prevMonthDate.getFullYear()}-${String(prevMonthDate.getMonth() + 1).padStart(2, '0')}`;

  // Simple Controls: 2 Tabs, Monthly Period, Region Dropdown
  const [activeTab, setActiveTab] = useState<'summary' | 'cashier'>('summary');
  const [billingPeriod, setBillingPeriod] = useState<string>(currentMonthStr);
  const [selectedRegionId, setSelectedRegionId] = useState<string>('ALL');

  // Checklist Filters
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<'ALL' | 'PAID' | 'UNPAID' | 'NO_INVOICE'>('ALL');
  const [customerSearch, setCustomerSearch] = useState<string>('');
  const [showBreakdownAndAging, setShowBreakdownAndAging] = useState<boolean>(false);
  const [showDebtorDetails, setShowDebtorDetails] = useState<boolean>(false);
  const [showPrintModal, setShowPrintModal] = useState<boolean>(false);

  const { startDate, endDate } = useMemo(() => getMonthRangeYmd(billingPeriod), [billingPeriod]);

  // Queries
  const { data: tenantProfile } = useQuery({
    queryKey: ['tenant-profile'],
    queryFn: async () => {
      const res = await api.get('/tenant/profile');
      return res.data?.data;
    }
  });

  const {
    data: regionalData,
    isLoading: isRegionalLoading,
    refetch: refetchRegional
  } = useQuery({
    queryKey: ['reports-regional-billing', billingPeriod, selectedRegionId],
    queryFn: async () => {
      const res = await api.get('/reports/regional-billing', {
        params: { billingPeriod, regionId: selectedRegionId }
      });
      return res.data?.data;
    }
  });

  const {
    data: financialData,
    isLoading: isFinancialLoading,
    refetch: refetchFinancial
  } = useQuery({
    queryKey: ['reports-financial', billingPeriod, selectedRegionId],
    queryFn: async () => {
      const res = await api.get('/reports/financial', {
        params: { startDate, endDate, billingPeriod, regionId: selectedRegionId }
      });
      return res.data?.data;
    }
  });

  const { data: agingData, refetch: refetchAging } = useQuery({
    queryKey: ['reports-aging-ar', selectedRegionId],
    queryFn: async () => {
      const res = await api.get('/reports/aging-ar', {
        params: { regionId: selectedRegionId }
      });
      return res.data?.data;
    }
  });

  const { data: cashierData, refetch: refetchCashier } = useQuery({
    queryKey: ['reports-cashier-recap', billingPeriod, selectedRegionId],
    queryFn: async () => {
      const res = await api.get('/reports/cashier-recap', {
        params: { startDate, endDate, billingPeriod, regionId: selectedRegionId }
      });
      return res.data?.data;
    }
  });

  const refreshAll = () => {
    refetchRegional();
    refetchFinancial();
    refetchAging();
    refetchCashier();
  };

  const regionsList = regionalData?.regions || [];
  const regionalSummary = regionalData?.regionalSummary || [];
  const regionalTotals = regionalData?.totals || {
    totalCustomers: 0,
    paidCount: 0,
    unpaidCount: 0,
    noInvoiceCount: 0,
    totalBilled: 0,
    totalPaid: 0,
    totalRemaining: 0,
    collectionRate: 0
  };
  const allRegionCustomers = regionalData?.customers || [];

  const selectedRegionLabel = useMemo(() => {
    if (selectedRegionId === 'ALL') return 'Semua Wilayah (Global)';
    const matched = regionsList.find((r: any) => r.id === selectedRegionId);
    return matched ? matched.name : 'Wilayah Terpilih';
  }, [selectedRegionId, regionsList]);

  const filteredCustomers = useMemo(() => {
    return allRegionCustomers.filter((c: any) => {
      if (paymentStatusFilter === 'PAID' && !c.isPaid) return false;
      if (paymentStatusFilter === 'UNPAID' && (c.isPaid || !c.invoiceId)) return false;
      if (paymentStatusFilter === 'NO_INVOICE' && c.invoiceId) return false;
      if (customerSearch.trim()) {
        const q = customerSearch.toLowerCase();
        const hitName = (c.fullName || '').toLowerCase().includes(q);
        const hitNo = (c.customerNumber || '').toLowerCase().includes(q);
        const hitOdp = (c.odpCode || '').toLowerCase().includes(q);
        const hitRegion = (c.regionName || '').toLowerCase().includes(q);
        if (!hitName && !hitNo && !hitOdp && !hitRegion) return false;
      }
      return true;
    });
  }, [allRegionCustomers, paymentStatusFilter, customerSearch]);

  const paidFilterCount = regionalTotals.paidCount || 0;
  const unpaidFilterCount = regionalTotals.unpaidCount || 0;
  const noInvoiceFilterCount = regionalTotals.noInvoiceCount || 0;

  // CSV Exporter Helper
  const exportCsv = (filename: string, headers: string[], rows: (string | number)[][]) => {
    const csvContent =
      '\uFEFF' +
      headers.join(',') +
      '\n' +
      rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `${filename}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportRegionalCustomers = () => {
    const headers = [
      'No Pelanggan',
      'Nama Pelanggan',
      'No WhatsApp',
      'Wilayah',
      'Kode ODP',
      'Paket',
      'Periode',
      'No Invoice',
      'Total Tagihan (Rp)',
      'Sudah Dibayar (Rp)',
      'Sisa Tagihan (Rp)',
      'Status Bayar',
      'Tanggal Bayar'
    ];
    const rows = filteredCustomers.map((c: any) => [
      c.customerNumber,
      c.fullName,
      c.phone || '-',
      c.regionName,
      c.odpCode,
      c.packageName,
      c.billingPeriod,
      c.invoiceNumber || 'Belum Terbit',
      c.totalAmount,
      c.paidAmount,
      c.remainingAmount,
      c.isPaid
        ? 'Sudah Bayar'
        : c.paymentState === 'OVERDUE'
        ? 'Jatuh Tempo'
        : c.paymentState === 'PARTIAL'
        ? 'Sebagian'
        : c.paymentState === 'NO_INVOICE'
        ? 'Tagihan Belum Terbit'
        : 'Belum Bayar',
      c.paidAt ? formatDateIndo(c.paidAt) : '-'
    ]);
    const scopeSlug = selectedRegionId === 'ALL' ? 'Global' : selectedRegionLabel.replace(/\s+/g, '_');
    exportCsv(`Laporan_Status_Bayar_${scopeSlug}_${billingPeriod}`, headers, rows);
  };

  const handleExportAging = () => {
    if (!agingData) return;
    const headers = [
      'No Tagihan',
      'No Pelanggan',
      'Nama Pelanggan',
      'Wilayah',
      'No WhatsApp',
      'Paket Internet',
      'Jatuh Tempo',
      'Umur Tunggakan (Hari)',
      'Total Tagihan (Rp)',
      'Sisa Piutang (Rp)',
      'Kategori'
    ];
    const rows = (agingData.invoices || []).map((i: any) => [
      i.invoiceNumber,
      i.customerNumber,
      i.customerName,
      i.regionName || '-',
      i.customerPhone,
      i.packageName,
      formatDateIndo(i.dueDate),
      i.daysOverdue,
      i.totalAmount,
      i.remainingAmount,
      i.category
    ]);
    const todayYmd = new Date().toLocaleDateString('en-CA');
    exportCsv(`Laporan_Piutang_per_${todayYmd}`, headers, rows);
  };

  const handleSendWhatsAppReminder = (item: {
    fullName: string;
    customerNumber: string;
    phone?: string;
    packageName?: string;
    invoiceNumber?: string | null;
    remainingAmount?: number;
    totalAmount?: number;
    dueDate?: string | null;
  }) => {
    const phone = item.phone ? item.phone.replace(/[^0-9]/g, '') : '';
    const cleanPhone = phone.startsWith('0') ? '62' + phone.slice(1) : phone;
    const nominal = item.remainingAmount && item.remainingAmount > 0 ? item.remainingAmount : item.totalAmount || 0;

    const text =
      `Halo Bapak/Ibu *${item.fullName}* (${item.customerNumber}),%0A%0A` +
      `Kami dari *${tenantProfile?.name || 'Layanan Internet ISP'}* mengingatkan tagihan internet periode *${formatMonthLabelIndo(billingPeriod)}*:%0A` +
      (item.invoiceNumber ? `📄 No. Tagihan: *${item.invoiceNumber}*%0A` : '') +
      `📦 Paket: *${item.packageName || 'Internet FTTH'}*%0A` +
      `💰 Tagihan: *${formatRupiah(nominal)}*%0A` +
      (item.dueDate ? `⏰ Jatuh Tempo: *${formatDateIndo(item.dueDate)}*%0A` : '') +
      `%0AMohon segera melakukan pembayaran agar koneksi tetap aktif. Terima kasih! 🙏`;

    const waUrl = cleanPhone ? `https://wa.me/${cleanPhone}?text=${text}` : `https://wa.me/?text=${text}`;
    window.open(waUrl, '_blank');
  };

  const summary = financialData?.summary || {};
  const methods = financialData?.paymentMethodsBreakdown || [];
  const packages = financialData?.packagesBreakdown || [];
  const agingBuckets = agingData?.buckets || {};

  const renderPaymentStatusBadge = (c: any) => {
    switch (c.paymentState) {
      case 'PAID':
        return (
          <div className="space-y-0.5">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30">
              <CheckCircle2 className="h-3 w-3" />
              Sudah Bayar
            </span>
            {c.paidAt && (
              <div className="text-[10px] text-neutral-600 dark:text-neutral-400">
                {formatDateIndo(c.paidAt)}
                {c.paymentMethodName ? ` · ${c.paymentMethodName}` : ''}
              </div>
            )}
          </div>
        );
      case 'PARTIAL':
        return (
          <div className="space-y-0.5">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30">
              Sebagian
            </span>
            <div className="text-[10px] text-rose-600 dark:text-rose-400 font-medium">
              Sisa {formatRupiah(c.remainingAmount)}
            </div>
          </div>
        );
      case 'OVERDUE':
        return (
          <div className="space-y-0.5">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30">
              Jatuh Tempo
            </span>
            {c.dueDate && (
              <div className="text-[10px] text-neutral-600 dark:text-neutral-400">
                JT {formatDateIndo(c.dueDate)}
              </div>
            )}
          </div>
        );
      case 'UNPAID':
        return (
          <div className="space-y-0.5">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30">
              <Clock className="h-3 w-3" />
              Belum Bayar
            </span>
            {c.dueDate && (
              <div className="text-[10px] text-neutral-600 dark:text-neutral-400">
                JT {formatDateIndo(c.dueDate)}
              </div>
            )}
          </div>
        );
      case 'NO_INVOICE':
      default:
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-neutral-100 dark:bg-[#262626] text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700">
            Tagihan Belum Terbit
          </span>
        );
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-neutral-200 dark:border-neutral-800">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#FC4C13]">
            Laporan Keuangan & Wilayah
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-950 dark:text-white mt-0.5">
            Laporan Keuangan ISP
          </h1>
          <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-0.5">
            Pantau kas masuk global maupun per wilayah layanan beserta daftar pelanggan yang sudah atau belum bayar.
          </p>
        </div>

        {/* Global Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={refreshAll}
            title="Muat ulang data"
            className="p-2 bg-white hover:bg-neutral-50 dark:hover:bg-neutral-200 border border-neutral-200 dark:border-neutral-300 text-neutral-950 rounded-lg transition-colors cursor-pointer shadow-xs"
          >
            <RefreshCw className="h-4 w-4 text-neutral-950" />
          </button>

          <button
            onClick={handleExportRegionalCustomers}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-neutral-50 dark:hover:bg-neutral-200 border border-neutral-200 dark:border-neutral-300 text-neutral-950 text-xs font-semibold rounded-lg transition-colors cursor-pointer shadow-xs"
          >
            <FileSpreadsheet className="h-4 w-4 text-neutral-950" />
            <span>Ekspor CSV</span>
          </button>

          <button
            onClick={() => setShowPrintModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#FC4C13] hover:bg-[#e0400d] text-white text-xs font-medium rounded-lg transition-colors cursor-pointer"
          >
            <Printer className="h-4 w-4" />
            <span>Cetak / Simpan PDF</span>
          </button>
        </div>
      </div>

      {/* Simple Scope Bar: Dropdown Wilayah + Periode Bulan */}
      <div className="bg-white dark:bg-[#1D1D1D] p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        {/* Region Dropdown */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 flex-1">
          <label className="text-xs font-semibold text-neutral-800 dark:text-neutral-300 flex items-center gap-1.5 flex-shrink-0">
            <MapPin className="h-3.5 w-3.5 text-[#FC4C13]" />
            <span>Wilayah:</span>
          </label>
          <select
            value={selectedRegionId}
            onChange={(e) => setSelectedRegionId(e.target.value)}
            className="w-full sm:w-72 px-3 py-2 bg-neutral-50 dark:bg-[#242424] border border-neutral-200 dark:border-neutral-700 rounded-lg text-xs font-semibold text-neutral-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13]"
          >
            <option value="ALL">Semua Wilayah (Global)</option>
            {regionsList.map((r: any) => (
              <option key={r.id} value={r.id}>
                {r.name} {r.code !== '-' ? `(${r.code})` : ''} · {r.totalCustomers} plg
              </option>
            ))}
          </select>
        </div>

        {/* Monthly Period Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => setBillingPeriod(currentMonthStr)}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                billingPeriod === currentMonthStr
                  ? 'bg-[#FC4C13] text-white'
                  : 'bg-neutral-100 dark:bg-[#262626] text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-[#303030]'
              }`}
            >
              Bulan Ini
            </button>
            <button
              type="button"
              onClick={() => setBillingPeriod(prevMonthStr)}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                billingPeriod === prevMonthStr
                  ? 'bg-[#FC4C13] text-white'
                  : 'bg-neutral-100 dark:bg-[#262626] text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-[#303030]'
              }`}
            >
              Bulan Lalu
            </button>
          </div>

          <div className="flex items-center gap-1.5 bg-neutral-50 dark:bg-[#242424] border border-neutral-200 dark:border-neutral-700 rounded-lg px-2.5 py-1.5 text-xs">
            <Calendar className="h-3.5 w-3.5 text-neutral-600 dark:text-neutral-400 flex-shrink-0" />
            <input
              type="month"
              value={billingPeriod}
              onChange={(e) => {
                if (e.target.value) setBillingPeriod(e.target.value);
              }}
              className="bg-transparent text-neutral-950 dark:text-white font-semibold focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* 2 Simple Tabs */}
      <div className="flex items-center border-b border-neutral-200 dark:border-neutral-800 gap-6 text-[13px] overflow-x-auto no-scrollbar">
        <button
          onClick={() => setActiveTab('summary')}
          className={`pb-3 border-b-2 font-medium transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'summary'
              ? 'border-[#FC4C13] text-neutral-950 dark:text-white font-semibold'
              : 'border-transparent text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
          }`}
        >
          Laporan Global &amp; Wilayah
        </button>

        <button
          onClick={() => setActiveTab('cashier')}
          className={`pb-3 border-b-2 font-medium transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'cashier'
              ? 'border-[#FC4C13] text-neutral-950 dark:text-white font-semibold'
              : 'border-transparent text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
          }`}
        >
          Rekap Setoran Kasir
        </button>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: LAPORAN GLOBAL & WILAYAH + CHECKLIST STATUS BAYAR PELANGGAN        */}
      {/* ========================================================================= */}
      {activeTab === 'summary' && (
        <div className="space-y-5">
          {/* Hairline-Divided Financial KPI Strip (2x2 Mobile, 4 Cols Desktop) */}
          <div className="bg-neutral-200 dark:bg-neutral-800 rounded-xl border border-neutral-200 dark:border-neutral-800 border-t-2 border-t-[#FC4C13] grid grid-cols-2 lg:grid-cols-4 gap-px overflow-hidden">
            <div className="bg-white dark:bg-[#1D1D1D] p-3.5 sm:p-5 flex flex-col justify-between">
              <span className="text-[11px] sm:text-xs font-medium text-neutral-600 dark:text-neutral-400">
                Kas Masuk ({formatMonthLabelIndo(billingPeriod)})
              </span>
              <div className="mt-2">
                <div className="text-lg sm:text-2xl font-semibold text-neutral-950 dark:text-white tabular-nums">
                  {isFinancialLoading ? '...' : formatRupiah(summary.totalRevenue)}
                </div>
                <div className="text-[11px] sm:text-xs text-neutral-600 dark:text-neutral-400 mt-1">
                  <span className="text-emerald-800 dark:text-emerald-300 font-semibold">
                    +{summary.totalTransactions || 0}
                  </span>{' '}
                  transaksi lunas
                  {Number(summary.totalVoidedCount || 0) > 0 && (
                    <span className="block text-[10px] text-rose-600 dark:text-rose-400 font-medium mt-0.5">
                      {summary.totalVoidedCount} VOID ({formatRupiah(summary.totalVoidedAmount)})
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-[#1D1D1D] p-3.5 sm:p-5 flex flex-col justify-between">
              <span className="text-[11px] sm:text-xs font-medium text-neutral-600 dark:text-neutral-400">
                Total Tagihan Terbit
              </span>
              <div className="mt-2">
                <div className="text-lg sm:text-2xl font-semibold text-neutral-950 dark:text-white tabular-nums">
                  {isRegionalLoading ? '...' : formatRupiah(regionalTotals.totalBilled)}
                </div>
                <div className="text-[11px] sm:text-xs text-neutral-600 dark:text-neutral-400 mt-1">
                  <span className="text-neutral-950 dark:text-white font-medium">
                    {regionalTotals.totalCustomers}
                  </span>{' '}
                  pelanggan ({regionalTotals.noInvoiceCount} belum terbit)
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-[#1D1D1D] p-3.5 sm:p-5 flex flex-col justify-between">
              <span className="text-[11px] sm:text-xs font-medium text-neutral-600 dark:text-neutral-400">
                Sisa Piutang Bulan Ini
              </span>
              <div className="mt-2">
                <div className="text-lg sm:text-2xl font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
                  {isRegionalLoading ? '...' : formatRupiah(regionalTotals.totalRemaining)}
                </div>
                <div className="text-[11px] sm:text-xs text-neutral-600 dark:text-neutral-400 mt-1">
                  <span className="text-rose-600 dark:text-rose-400 font-semibold">
                    {regionalTotals.unpaidCount}
                  </span>{' '}
                  tagihan belum lunas
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-[#1D1D1D] p-3.5 sm:p-5 flex flex-col justify-between">
              <span className="text-[11px] sm:text-xs font-medium text-neutral-600 dark:text-neutral-400">
                Pelanggan Sudah Bayar
              </span>
              <div className="mt-2">
                <div className="text-lg sm:text-2xl font-semibold text-emerald-800 dark:text-emerald-300 tabular-nums">
                  {regionalTotals.paidCount} / {regionalTotals.totalCustomers}
                </div>
                <div className="w-full bg-neutral-100 dark:bg-[#262626] rounded-full h-1.5 mt-2 overflow-hidden">
                  <div
                    className="bg-[#FC4C13] h-1.5 rounded-full"
                    style={{
                      width: `${
                        regionalTotals.totalCustomers > 0
                          ? Math.min(100, Math.round((regionalTotals.paidCount / regionalTotals.totalCustomers) * 100))
                          : 0
                      }%`
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Rekap Per Wilayah Table (Ditampilkan saat mode Global 'ALL') */}
          {selectedRegionId === 'ALL' && (
            <div className="bg-white dark:bg-[#1D1D1D] rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-xs overflow-hidden">
              <div className="px-4 py-3 border-b border-neutral-200 dark:border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-xs font-bold text-neutral-950 dark:text-white flex items-center gap-1.5">
                    <MapPin className="h-4 w-4 text-[#FC4C13]" />
                    <span>Rekapitulasi Keuangan Per Wilayah — {formatMonthLabelIndo(billingPeriod)}</span>
                  </h2>
                  <p className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-0.5">
                    Klik salah satu wilayah untuk melihat langsung daftar pelanggan yang sudah atau belum bayar.
                  </p>
                </div>
                <span className="text-[11px] text-neutral-600 dark:text-neutral-400 font-mono">
                  {regionalSummary.length} Wilayah
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-neutral-50 dark:bg-[#141414] text-neutral-800 dark:text-neutral-300 font-bold border-b border-neutral-200 dark:border-neutral-800">
                    <tr>
                      <th className="px-4 py-2.5">Wilayah Layanan</th>
                      <th className="px-3 py-2.5 text-center">Pelanggan</th>
                      <th className="px-3 py-2.5 text-center">Sudah Bayar</th>
                      <th className="px-3 py-2.5 text-center">Belum Bayar</th>
                      <th className="px-3 py-2.5 text-right">Total Tagihan</th>
                      <th className="px-3 py-2.5 text-right">Sudah Masuk</th>
                      <th className="px-3 py-2.5 text-right">Sisa Piutang</th>
                      <th className="px-3 py-2.5 text-center">Rasio</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
                    {isRegionalLoading ? (
                      <tr>
                        <td colSpan={8} className="text-center py-6 text-neutral-600 dark:text-neutral-400">
                          Memuat rekap wilayah...
                        </td>
                      </tr>
                    ) : regionalSummary.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="text-center py-6 text-neutral-600 dark:text-neutral-400">
                          Belum ada data wilayah atau pelanggan aktif.
                        </td>
                      </tr>
                    ) : (
                      regionalSummary.map((r: any) => {
                        const totalBelum = (r.unpaidCount || 0) + (r.noInvoiceCount || 0);
                        return (
                          <tr
                            key={r.regionId}
                            onClick={() => setSelectedRegionId(r.regionId)}
                            className="hover:bg-neutral-50 dark:hover:bg-[#242424] cursor-pointer transition-colors"
                          >
                            <td className="px-4 py-2.5">
                              <div className="font-semibold text-neutral-950 dark:text-white flex items-center gap-1.5">
                                <span>{r.regionName}</span>
                                {r.regionCode !== '-' && (
                                  <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-[#262626] text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700">
                                    {r.regionCode}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-3 py-2.5 text-center font-mono font-semibold text-neutral-900 dark:text-neutral-200">
                              {r.totalCustomers}
                            </td>
                            <td className="px-3 py-2.5 text-center">
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 tabular-nums">
                                {r.paidCount}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 text-center">
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums ${
                                  totalBelum > 0
                                    ? 'bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300'
                                    : 'bg-neutral-100 dark:bg-[#262626] text-neutral-600 dark:text-neutral-400'
                                }`}
                              >
                                {totalBelum}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono text-neutral-900 dark:text-neutral-200">
                              {formatRupiah(r.totalBilled)}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono font-semibold text-emerald-800 dark:text-emerald-300">
                              {formatRupiah(r.totalPaid)}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono font-semibold text-rose-600 dark:text-rose-400">
                              {formatRupiah(r.totalRemaining)}
                            </td>
                            <td className="px-3 py-2.5 text-center font-mono font-bold text-[#FC4C13]">
                              {r.collectionRate}%
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Checklist Pelanggan Sudah Bayar / Belum Bayar Per Wilayah & Bulan */}
          <div className="bg-white dark:bg-[#1D1D1D] rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-xs overflow-hidden">
            <div className="px-4 py-3.5 border-b border-neutral-200 dark:border-neutral-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h2 className="text-xs sm:text-sm font-bold text-neutral-950 dark:text-white">
                  Daftar Status Pembayaran Pelanggan — {selectedRegionLabel}
                </h2>
                <p className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-0.5">
                  Periode {formatMonthLabelIndo(billingPeriod)} · Menampilkan pelanggan Aktif &amp; Terisolir
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                {/* Status Pills */}
                <div className="inline-flex items-center p-0.5 rounded-lg bg-neutral-100 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 text-xs">
                  <button
                    type="button"
                    onClick={() => setPaymentStatusFilter('ALL')}
                    className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                      paymentStatusFilter === 'ALL'
                        ? 'bg-white dark:bg-[#262626] text-neutral-950 dark:text-white shadow-xs'
                        : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
                    }`}
                  >
                    Semua ({regionalTotals.totalCustomers})
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentStatusFilter('PAID')}
                    className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                      paymentStatusFilter === 'PAID'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
                    }`}
                  >
                    Sudah Bayar ({paidFilterCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentStatusFilter('UNPAID')}
                    className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                      paymentStatusFilter === 'UNPAID'
                        ? 'bg-rose-600 text-white shadow-xs'
                        : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
                    }`}
                  >
                    Belum Bayar ({unpaidFilterCount})
                  </button>
                  {noInvoiceFilterCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setPaymentStatusFilter('NO_INVOICE')}
                      className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                        paymentStatusFilter === 'NO_INVOICE'
                          ? 'bg-neutral-700 text-white shadow-xs'
                          : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
                      }`}
                    >
                      Belum Terbit ({noInvoiceFilterCount})
                    </button>
                  )}
                </div>

                {/* Search Input */}
                <div className="relative sm:w-56">
                  <Search className="h-3.5 w-3.5 absolute left-3 top-2.5 text-neutral-600 dark:text-neutral-400" />
                  <input
                    type="text"
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    placeholder="Cari nama, ID, ODP..."
                    className="w-full pl-8 pr-3 py-1.5 bg-neutral-50 dark:bg-[#242424] border border-neutral-200 dark:border-neutral-700 rounded-lg text-xs text-neutral-950 dark:text-white placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13]"
                  />
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-neutral-50 dark:bg-[#141414] text-neutral-800 dark:text-neutral-300 font-bold border-b border-neutral-200 dark:border-neutral-800">
                  <tr>
                    <th className="px-4 py-2.5 w-10 text-center">No</th>
                    <th className="px-3 py-2.5">Pelanggan</th>
                    <th className="px-3 py-2.5">Wilayah &amp; ODP</th>
                    <th className="px-3 py-2.5">Paket</th>
                    <th className="px-3 py-2.5 text-right">Tagihan</th>
                    <th className="px-3 py-2.5">Status Bulan Ini</th>
                    <th className="px-4 py-2.5 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
                  {isRegionalLoading ? (
                    <tr>
                      <td colSpan={7} className="text-center py-8 text-neutral-600 dark:text-neutral-400">
                        Memuat daftar pelanggan...
                      </td>
                    </tr>
                  ) : filteredCustomers.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-center py-8 text-neutral-600 dark:text-neutral-400">
                        Tidak ada pelanggan yang sesuai dengan filter wilayah/status ini.
                      </td>
                    </tr>
                  ) : (
                    filteredCustomers.map((c: any, idx: number) => (
                      <tr key={c.customerId} className="hover:bg-neutral-50 dark:hover:bg-[#242424] transition-colors">
                        <td className="px-4 py-2.5 text-center text-neutral-600 dark:text-neutral-400 font-mono">
                          {idx + 1}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-neutral-950 dark:text-white flex items-center gap-1.5 flex-wrap">
                            <span>{c.fullName}</span>
                            {c.customerStatus === 'ISOLATED' && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 font-semibold">
                                Terisolir
                              </span>
                            )}
                            {c.customerStatus === 'TERMINATED' && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-neutral-200 dark:bg-[#303030] text-neutral-700 dark:text-neutral-300 font-semibold">
                                Nonaktif
                              </span>
                            )}
                            {c.customerStatus === 'DELETED' && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-neutral-200 dark:bg-[#303030] text-neutral-600 dark:text-neutral-300 font-semibold">
                                Arsip
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-neutral-600 dark:text-neutral-400 font-mono">
                            {c.customerNumber}
                            {c.invoiceNumber ? ` · ${c.invoiceNumber}` : ''}
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-medium text-neutral-900 dark:text-neutral-200">{c.regionName}</div>
                          <div className="text-[11px] text-neutral-600 dark:text-neutral-400 font-mono">
                            {c.odpCode !== '-' ? `${c.odpCode}${c.portNumber ? ` · P${c.portNumber}` : ''}` : c.village || '-'}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-neutral-900 dark:text-neutral-200">{c.packageName}</td>
                        <td className="px-3 py-2.5 text-right font-mono font-semibold text-neutral-950 dark:text-white">
                          {formatRupiah(c.totalAmount)}
                        </td>
                        <td className="px-3 py-2.5">{renderPaymentStatusBadge(c)}</td>
                        <td className="px-4 py-2.5 text-center">
                          {!c.isPaid && c.invoiceId ? (
                            <button
                              type="button"
                              onClick={() => handleSendWhatsAppReminder(c)}
                              title="Kirim pengingat tagihan via WhatsApp"
                              className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30 hover:bg-emerald-100 dark:hover:bg-emerald-500/25 rounded-md text-[11px] font-semibold transition-colors cursor-pointer"
                            >
                              <Phone className="h-3 w-3" />
                              <span>WA</span>
                            </button>
                          ) : (
                            <span className="text-[11px] text-neutral-500 dark:text-neutral-400">—</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Collapsible Rincian Tambahan (Metode, Paket, Umur Piutang) agar tetap simpel */}
          <div className="bg-white dark:bg-[#1D1D1D] rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-xs overflow-hidden">
            <button
              type="button"
              onClick={() => setShowBreakdownAndAging(!showBreakdownAndAging)}
              className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-neutral-50 dark:hover:bg-[#242424] transition-colors cursor-pointer"
            >
              <div>
                <div className="text-xs font-bold text-neutral-950 dark:text-white">
                  Rincian Metode Pembayaran, Paket Layanan &amp; Umur Piutang ({selectedRegionLabel})
                </div>
                <div className="text-[11px] text-neutral-600 dark:text-neutral-400">
                  Klik untuk membuka atau menutup detail breakdown metode bayar, paket, dan aging piutang.
                </div>
              </div>
              {showBreakdownAndAging ? (
                <ChevronUp className="h-4 w-4 text-neutral-600 dark:text-neutral-400 flex-shrink-0" />
              ) : (
                <ChevronDown className="h-4 w-4 text-neutral-600 dark:text-neutral-400 flex-shrink-0" />
              )}
            </button>

            {showBreakdownAndAging && (
              <div className="p-4 border-t border-neutral-200 dark:border-neutral-800 space-y-5">
                {/* Side-by-side Tables: Metode Pembayaran & Paket Layanan */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {/* Metode Pembayaran */}
                  <div className="bg-white dark:bg-[#1D1D1D] rounded-xl border border-neutral-200 dark:border-neutral-800 overflow-hidden">
                    <div className="px-4 py-2.5 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
                      <h3 className="text-xs font-bold text-neutral-950 dark:text-neutral-100 flex items-center gap-1.5">
                        <Wallet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                        <span>Berdasarkan Metode Pembayaran</span>
                      </h3>
                      <span className="text-[11px] text-neutral-600 dark:text-neutral-400 font-mono">{methods.length} Saluran</span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-neutral-50 dark:bg-[#141414] text-neutral-800 dark:text-neutral-300 font-bold border-b border-neutral-200 dark:border-neutral-800">
                          <tr>
                            <th className="px-3.5 py-2">Metode</th>
                            <th className="px-3 py-2 text-center">Trx</th>
                            <th className="px-3.5 py-2 text-right">Total Masuk</th>
                            <th className="px-3 py-2 text-center">Porsi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
                          {methods.length === 0 ? (
                            <tr>
                              <td colSpan={4} className="text-center py-4 text-neutral-600 dark:text-neutral-400">
                                Belum ada transaksi pembayaran
                              </td>
                            </tr>
                          ) : (
                            methods.map((m: any, idx: number) => (
                              <tr key={idx}>
                                <td className="px-3.5 py-2 font-semibold text-neutral-950 dark:text-neutral-100">{m.name}</td>
                                <td className="px-3 py-2 text-center text-neutral-800 dark:text-neutral-300">{m.count}</td>
                                <td className="px-3.5 py-2 text-right font-mono font-medium text-neutral-950 dark:text-white">{formatRupiah(m.totalAmount)}</td>
                                <td className="px-3 py-2 text-center font-bold text-[#FC4C13]">{m.percentage}%</td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Paket Layanan */}
                  <div className="bg-white dark:bg-[#1D1D1D] rounded-xl border border-neutral-200 dark:border-neutral-800 overflow-hidden">
                    <div className="px-4 py-2.5 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
                      <h3 className="text-xs font-bold text-neutral-950 dark:text-neutral-100 flex items-center gap-1.5">
                        <Layers className="h-4 w-4 text-[#FC4C13]" />
                        <span>Berdasarkan Paket Layanan</span>
                      </h3>
                      <span className="text-[11px] text-neutral-600 dark:text-neutral-400 font-mono">{packages.length} Paket</span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-neutral-50 dark:bg-[#141414] text-neutral-800 dark:text-neutral-300 font-bold border-b border-neutral-200 dark:border-neutral-800">
                          <tr>
                            <th className="px-3.5 py-2">Nama Paket</th>
                            <th className="px-3 py-2 text-center">Trx</th>
                            <th className="px-3.5 py-2 text-right">Total Masuk</th>
                            <th className="px-3 py-2 text-center">Porsi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
                          {packages.length === 0 ? (
                            <tr>
                              <td colSpan={4} className="text-center py-4 text-neutral-600 dark:text-neutral-400">
                                Belum ada transaksi paket
                              </td>
                            </tr>
                          ) : (
                            packages.map((pkg: any, idx: number) => (
                              <tr key={idx}>
                                <td className="px-3.5 py-2 font-semibold text-neutral-950 dark:text-neutral-100">{pkg.packageName}</td>
                                <td className="px-3 py-2 text-center text-neutral-800 dark:text-neutral-300">{pkg.count}</td>
                                <td className="px-3.5 py-2 text-right font-mono font-medium text-neutral-950 dark:text-white">{formatRupiah(pkg.totalAmount)}</td>
                                <td className="px-3 py-2 text-center font-bold text-emerald-600 dark:text-emerald-400">{pkg.percentage}%</td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>

                {/* Aging AR Summary */}
                <div className="bg-white dark:bg-[#1D1D1D] rounded-xl border border-neutral-200 dark:border-neutral-800 overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-neutral-200 dark:border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-bold text-neutral-950 dark:text-white flex items-center gap-1.5">
                        <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                        <span>Analisis Umur Piutang (Semua Periode Belum Lunas)</span>
                      </h3>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowDebtorDetails(!showDebtorDetails)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-white hover:bg-neutral-50 dark:hover:bg-neutral-200 text-neutral-950 border border-neutral-200 dark:border-neutral-300 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                      >
                        <span>{showDebtorDetails ? 'Tutup Daftar Tunggakan' : 'Lihat Daftar Tunggakan'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleExportAging}
                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-white hover:bg-neutral-50 dark:hover:bg-neutral-200 border border-neutral-200 dark:border-neutral-300 text-neutral-950 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                      >
                        <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
                        <span>CSV Piutang</span>
                      </button>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-neutral-50 dark:bg-[#141414] text-neutral-800 dark:text-neutral-300 font-bold border-b border-neutral-200 dark:border-neutral-800">
                        <tr>
                          <th className="px-4 py-2">Kategori Umur</th>
                          <th className="px-3 py-2 text-center">Tagihan</th>
                          <th className="px-4 py-2 text-right">Nominal Piutang</th>
                          <th className="px-3 py-2 text-center">Porsi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
                        <tr>
                          <td className="px-4 py-2 font-medium text-neutral-950 dark:text-neutral-100">Lancar (s/d Jatuh Tempo)</td>
                          <td className="px-3 py-2 text-center font-mono">{agingBuckets?.current?.count || 0}</td>
                          <td className="px-4 py-2 text-right font-mono font-semibold">{formatRupiah(agingBuckets?.current?.totalAmount)}</td>
                          <td className="px-3 py-2 text-center font-bold">{agingBuckets?.current?.percentage || 0}%</td>
                        </tr>
                        <tr>
                          <td className="px-4 py-2 font-medium text-amber-900 dark:text-amber-200">Tunggakan 1 – 30 Hari</td>
                          <td className="px-3 py-2 text-center font-mono text-amber-800 dark:text-amber-300">{agingBuckets?.days1_30?.count || 0}</td>
                          <td className="px-4 py-2 text-right font-mono font-semibold text-amber-800 dark:text-amber-300">{formatRupiah(agingBuckets?.days1_30?.totalAmount)}</td>
                          <td className="px-3 py-2 text-center font-bold text-amber-800 dark:text-amber-300">{agingBuckets?.days1_30?.percentage || 0}%</td>
                        </tr>
                        <tr>
                          <td className="px-4 py-2 font-medium text-amber-900 dark:text-amber-200">Tunggakan 31 – 60 Hari</td>
                          <td className="px-3 py-2 text-center font-mono text-amber-800 dark:text-amber-300">{agingBuckets?.days31_60?.count || 0}</td>
                          <td className="px-4 py-2 text-right font-mono font-semibold text-amber-800 dark:text-amber-300">{formatRupiah(agingBuckets?.days31_60?.totalAmount)}</td>
                          <td className="px-3 py-2 text-center font-bold text-amber-800 dark:text-amber-300">{agingBuckets?.days31_60?.percentage || 0}%</td>
                        </tr>
                        <tr>
                          <td className="px-4 py-2 font-bold text-rose-900 dark:text-rose-200">Tunggakan &gt; 60 Hari</td>
                          <td className="px-3 py-2 text-center font-mono text-rose-700 dark:text-rose-300 font-bold">{agingBuckets?.daysOver60?.count || 0}</td>
                          <td className="px-4 py-2 text-right font-mono font-bold text-rose-700 dark:text-rose-300">{formatRupiah(agingBuckets?.daysOver60?.totalAmount)}</td>
                          <td className="px-3 py-2 text-center font-bold text-rose-700 dark:text-rose-300">{agingBuckets?.daysOver60?.percentage || 0}%</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  {showDebtorDetails && (
                    <div className="border-t border-neutral-200 dark:border-neutral-700 p-3 bg-neutral-50 dark:bg-[#202020] overflow-x-auto">
                      <table className="w-full text-left text-xs bg-white dark:bg-[#1D1D1D] rounded-lg overflow-hidden">
                        <thead className="bg-neutral-100 dark:bg-[#262626] text-neutral-900 dark:text-neutral-200 font-bold border-b border-neutral-200 dark:border-neutral-700">
                          <tr>
                            <th className="px-3 py-2">Pelanggan</th>
                            <th className="px-3 py-2">Wilayah</th>
                            <th className="px-3 py-2 text-center">Jatuh Tempo</th>
                            <th className="px-3 py-2 text-right">Sisa Tagihan</th>
                            <th className="px-3 py-2 text-center">Aksi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
                          {(!agingData?.invoices || agingData.invoices.length === 0) ? (
                            <tr>
                              <td colSpan={5} className="text-center py-4 text-neutral-600 dark:text-neutral-400">
                                Tidak ada invoice yang menunggak
                              </td>
                            </tr>
                          ) : (
                            agingData.invoices.map((inv: any) => (
                              <tr key={inv.id}>
                                <td className="px-3 py-2">
                                  <div className="font-bold text-neutral-950 dark:text-white">{inv.customerName}</div>
                                  <div className="text-[10px] text-neutral-600 dark:text-neutral-400 font-mono">{inv.invoiceNumber}</div>
                                </td>
                                <td className="px-3 py-2 text-neutral-800 dark:text-neutral-300">{inv.regionName || '-'}</td>
                                <td className="px-3 py-2 text-center font-mono">{formatDateIndo(inv.dueDate)}</td>
                                <td className="px-3 py-2 text-right font-mono font-bold">{formatRupiah(inv.remainingAmount)}</td>
                                <td className="px-3 py-2 text-center">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleSendWhatsAppReminder({
                                        fullName: inv.customerName,
                                        customerNumber: inv.customerNumber,
                                        phone: inv.customerPhone,
                                        packageName: inv.packageName,
                                        invoiceNumber: inv.invoiceNumber,
                                        remainingAmount: inv.remainingAmount,
                                        dueDate: inv.dueDate
                                      })
                                    }
                                    className="inline-flex items-center gap-1 px-2 py-1 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30 rounded text-[11px] font-semibold cursor-pointer"
                                  >
                                    <Phone className="h-3 w-3" />
                                    <span>WA</span>
                                  </button>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: REKAP SETORAN KASIR                                                */}
      {/* ========================================================================= */}
      {activeTab === 'cashier' && (
        <div className="space-y-5">
          {/* Top Cashier Totals */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-3.5">
            <div className="bg-white dark:bg-[#1D1D1D] p-3.5 sm:p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-xs">
              <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-400">
                Total Kas Fisik (Tunai)
              </span>
              <div className="text-lg sm:text-xl font-extrabold text-emerald-800 dark:text-emerald-300 mt-1 tabular-nums">
                {formatRupiah(cashierData?.summary?.grandTotalCash)}
              </div>
              <p className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-0.5">
                Serah terima tutup shift
              </p>
            </div>

            <div className="bg-white dark:bg-[#1D1D1D] p-3.5 sm:p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-xs">
              <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-400">
                Non-Tunai (Bank / QRIS)
              </span>
              <div className="text-lg sm:text-xl font-extrabold text-sky-800 dark:text-sky-300 mt-1 tabular-nums">
                {formatRupiah(cashierData?.summary?.grandTotalNonCash)}
              </div>
              <p className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-0.5">
                Masuk mutasi rekening ISP
              </p>
            </div>

            <div className="col-span-2 sm:col-span-1 bg-white dark:bg-[#1D1D1D] p-3.5 sm:p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-xs">
              <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-400">
                Total Setoran ({selectedRegionLabel})
              </span>
              <div className="text-lg sm:text-xl font-extrabold text-neutral-950 dark:text-white mt-1 tabular-nums">
                {formatRupiah(cashierData?.summary?.grandTotalAll)}
              </div>
              <p className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-0.5">
                {cashierData?.summary?.totalTransactions || 0} total transaksi terverifikasi
              </p>
            </div>
          </div>

          {/* Cashier Performance Table */}
          <div className="bg-white dark:bg-[#1D1D1D] rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-xs overflow-hidden">
            <div className="px-4 py-3 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
              <div>
                <h2 className="text-xs font-bold text-neutral-950 dark:text-white">
                  Rekapitulasi Penerimaan per Petugas Kasir
                </h2>
                <p className="text-[11px] text-neutral-600 dark:text-neutral-400">
                  Periode {formatMonthLabelIndo(billingPeriod)} · {selectedRegionLabel}
                </p>
              </div>
              <span className="text-xs text-neutral-600 dark:text-neutral-400 font-mono">
                {cashierData?.cashiers?.length || 0} Petugas
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-neutral-900 dark:text-neutral-200">
                <thead className="bg-neutral-50 dark:bg-[#141414] border-b border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-300 font-bold text-[11px]">
                  <tr>
                    <th className="px-4 py-2">Petugas Kasir</th>
                    <th className="px-4 py-2 text-center">Jumlah Trx</th>
                    <th className="px-4 py-2 text-right">Uang Tunai</th>
                    <th className="px-4 py-2 text-right">Transfer / E-Wallet</th>
                    <th className="px-4 py-2 text-right">QRIS</th>
                    <th className="px-4 py-2 text-right font-extrabold text-neutral-950 dark:text-white">Total Diterima</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
                  {(!cashierData?.cashiers || cashierData.cashiers.length === 0) ? (
                    <tr>
                      <td colSpan={6} className="text-center py-5 text-neutral-600 dark:text-neutral-400">
                        Tidak ada aktivitas kasir pada periode ini
                      </td>
                    </tr>
                  ) : (
                    cashierData.cashiers.map((c: any, idx: number) => (
                      <tr key={idx} className="hover:bg-neutral-50 dark:hover:bg-[#141414]/50">
                        <td className="px-4 py-2">
                          <div className="font-bold text-neutral-950 dark:text-white">{c.cashierName}</div>
                          <div className="text-[10px] text-neutral-600 dark:text-neutral-400 font-mono">{c.email}</div>
                        </td>
                        <td className="px-4 py-2 text-center font-mono font-semibold">{c.transactionCount}</td>
                        <td className="px-4 py-2 text-right font-mono font-medium text-emerald-800 dark:text-emerald-300">
                          {formatRupiah(c.cashAmount)}
                        </td>
                        <td className="px-4 py-2 text-right font-mono font-medium text-sky-800 dark:text-sky-300">
                          {formatRupiah((c.transferAmount || 0) + (c.otherAmount || 0))}
                        </td>
                        <td className="px-4 py-2 text-right font-mono font-medium text-[#FC4C13] dark:text-[#FF8259]">
                          {formatRupiah(c.qrisAmount)}
                        </td>
                        <td className="px-4 py-2 text-right font-mono font-extrabold text-neutral-950 dark:text-white">
                          {formatRupiah(c.totalAmount)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Daily Cashbook Breakdown */}
          <div className="bg-white dark:bg-[#1D1D1D] rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-xs overflow-hidden">
            <div className="px-4 py-3 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
              <div>
                <h2 className="text-xs font-bold text-neutral-950 dark:text-white">Buku Kas Harian (Daily Cashbook Log)</h2>
                <p className="text-[11px] text-neutral-600 dark:text-neutral-400">
                  Rekap harian untuk pencocokan fisik laci kasir / brankas
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-neutral-900 dark:text-neutral-200">
                <thead className="bg-neutral-50 dark:bg-[#141414] border-b border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-300 font-bold text-[11px]">
                  <tr>
                    <th className="px-4 py-2">Tanggal Buku</th>
                    <th className="px-4 py-2">Petugas yang Bertugas</th>
                    <th className="px-4 py-2 text-center">Volume Trx</th>
                    <th className="px-4 py-2 text-right">Kas Tunai Masuk</th>
                    <th className="px-4 py-2 text-right">Bank / Digital</th>
                    <th className="px-4 py-2 text-right font-extrabold text-neutral-950 dark:text-white">Total Harian</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
                  {(!cashierData?.dailyCashbook || cashierData.dailyCashbook.length === 0) ? (
                    <tr>
                      <td colSpan={6} className="text-center py-5 text-neutral-600 dark:text-neutral-400">
                        Belum ada pencatatan buku kas harian
                      </td>
                    </tr>
                  ) : (
                    cashierData.dailyCashbook.map((b: any, idx: number) => (
                      <tr key={idx} className="hover:bg-neutral-50 dark:hover:bg-[#141414]/50">
                        <td className="px-4 py-2 font-medium text-neutral-950 dark:text-neutral-100">
                          {formatDateIndo(b.date)}
                        </td>
                        <td className="px-4 py-2">
                          <span className="text-neutral-800 dark:text-neutral-300">
                            {b.cashiersInvolved.join(', ') || '-'}
                          </span>
                        </td>
                        <td className="px-4 py-2 text-center font-mono">{b.transactionCount}</td>
                        <td className="px-4 py-2 text-right font-mono text-emerald-800 dark:text-emerald-300">
                          {formatRupiah(b.cashTotal)}
                        </td>
                        <td className="px-4 py-2 text-right font-mono text-sky-800 dark:text-sky-300">
                          {formatRupiah(b.nonCashTotal)}
                        </td>
                        <td className="px-4 py-2 text-right font-mono font-bold text-neutral-950 dark:text-white">
                          {formatRupiah(b.grandTotal)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Printable Report Modal */}
      {showPrintModal && (
        <FinancialReportPrintModal
          reportData={financialData}
          agingData={agingData}
          cashierData={cashierData}
          regionalData={regionalData}
          regionId={selectedRegionId}
          regionName={selectedRegionLabel}
          billingPeriod={billingPeriod}
          tenant={tenantProfile}
          staffUser={staffUser}
          startDate={startDate}
          endDate={endDate}
          onClose={() => setShowPrintModal(false)}
        />
      )}
    </div>
  );
};
