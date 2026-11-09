import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { formatRupiah, formatDateIndo } from '../../lib/format';
import { FinancialReportPrintModal } from '../../components/documents/FinancialReportPrintModal';
import {
  TrendingUp,
  Receipt,
  Calendar,
  Filter,
  Download,
  Printer,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Users,
  Wallet,
  FileSpreadsheet,
  Layers,
  MapPin,
  UserCheck,
  RefreshCw,
  Phone,
  ShieldAlert,
  ArrowRight
} from 'lucide-react';

export const ReportsPage: React.FC = () => {
  const { staffUser } = useAuth();

  // Active Tab: 'financial' | 'aging' | 'cashier' | 'efficiency'
  const [activeTab, setActiveTab] = useState<'financial' | 'aging' | 'cashier' | 'efficiency'>('financial');

  // Date Presets
  const [datePreset, setDatePreset] = useState<'TODAY' | 'LAST_7_DAYS' | 'THIS_MONTH' | 'LAST_MONTH' | 'THIS_YEAR' | 'CUSTOM'>('THIS_MONTH');

  // Dates state
  const todayStr = new Date().toISOString().slice(0, 10);
  const now = new Date();
  const firstDayOfMonthStr = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
  const lastDayOfMonthStr = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().slice(0, 10);

  const [startDate, setStartDate] = useState<string>(firstDayOfMonthStr);
  const [endDate, setEndDate] = useState<string>(lastDayOfMonthStr);

  // Print Modal State
  const [showPrintModal, setShowPrintModal] = useState<boolean>(false);

  // Search filter for Aging table
  const [agingSearch, setAgingSearch] = useState<string>('');
  const [agingCategoryFilter, setAgingCategoryFilter] = useState<'ALL' | 'current' | 'days1_30' | 'days31_60' | 'daysOver60'>('ALL');

  // Handle Preset Changes
  const applyPreset = (preset: 'TODAY' | 'LAST_7_DAYS' | 'THIS_MONTH' | 'LAST_MONTH' | 'THIS_YEAR' | 'CUSTOM') => {
    setDatePreset(preset);
    const d = new Date();

    if (preset === 'TODAY') {
      const today = d.toISOString().slice(0, 10);
      setStartDate(today);
      setEndDate(today);
    } else if (preset === 'LAST_7_DAYS') {
      const sevenDaysAgo = new Date(d.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      setStartDate(sevenDaysAgo);
      setEndDate(d.toISOString().slice(0, 10));
    } else if (preset === 'THIS_MONTH') {
      const start = new Date(d.getFullYear(), d.getMonth(), 1).toISOString().slice(0, 10);
      const end = new Date(d.getFullYear(), d.getMonth() + 1, 0).toISOString().slice(0, 10);
      setStartDate(start);
      setEndDate(end);
    } else if (preset === 'LAST_MONTH') {
      const start = new Date(d.getFullYear(), d.getMonth() - 1, 1).toISOString().slice(0, 10);
      const end = new Date(d.getFullYear(), d.getMonth(), 0).toISOString().slice(0, 10);
      setStartDate(start);
      setEndDate(end);
    } else if (preset === 'THIS_YEAR') {
      const start = new Date(d.getFullYear(), 0, 1).toISOString().slice(0, 10);
      const end = new Date(d.getFullYear(), 11, 31).toISOString().slice(0, 10);
      setStartDate(start);
      setEndDate(end);
    }
  };

  // Queries
  const { data: tenantProfile } = useQuery({
    queryKey: ['tenant-profile'],
    queryFn: async () => {
      const res = await api.get('/tenant/profile');
      return res.data?.data;
    }
  });

  const {
    data: financialData,
    isLoading: isFinancialLoading,
    refetch: refetchFinancial
  } = useQuery({
    queryKey: ['reports-financial', startDate, endDate],
    queryFn: async () => {
      const res = await api.get('/reports/financial', {
        params: { startDate, endDate }
      });
      return res.data?.data;
    }
  });

  const {
    data: agingData,
    isLoading: isAgingLoading,
    refetch: refetchAging
  } = useQuery({
    queryKey: ['reports-aging-ar'],
    queryFn: async () => {
      const res = await api.get('/reports/aging-ar');
      return res.data?.data;
    }
  });

  const {
    data: cashierData,
    isLoading: isCashierLoading,
    refetch: refetchCashier
  } = useQuery({
    queryKey: ['reports-cashier-recap', startDate, endDate],
    queryFn: async () => {
      const res = await api.get('/reports/cashier-recap', {
        params: { startDate, endDate }
      });
      return res.data?.data;
    }
  });

  const {
    data: efficiencyData,
    isLoading: isEfficiencyLoading,
    refetch: refetchEfficiency
  } = useQuery({
    queryKey: ['reports-billing-efficiency', startDate, endDate],
    queryFn: async () => {
      const res = await api.get('/reports/billing-efficiency', {
        params: { startDate, endDate }
      });
      return res.data?.data;
    }
  });

  const refreshCurrentTab = () => {
    if (activeTab === 'financial') refetchFinancial();
    if (activeTab === 'aging') refetchAging();
    if (activeTab === 'cashier') refetchCashier();
    if (activeTab === 'efficiency') refetchEfficiency();
  };

  // CSV Exporter Helper (Standard RFC with UTF-8 BOM)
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

  // Export Actions
  const handleExportFinancial = () => {
    if (!financialData) return;
    const headers = ['Metode Pembayaran', 'Tipe', 'Jumlah Transaksi', 'Total Masuk (Rp)', 'Kontribusi (%)'];
    const rows = (financialData.paymentMethodsBreakdown || []).map((m: any) => [
      m.name,
      m.type,
      m.count,
      m.totalAmount,
      `${m.percentage}%`
    ]);
    exportCsv(`Laporan_Pendapatan_ISP_${startDate}_sd_${endDate}`, headers, rows);
  };

  const handleExportAging = () => {
    if (!agingData) return;
    const headers = [
      'No Tagihan',
      'No Pelanggan',
      'Nama Pelanggan',
      'No WhatsApp',
      'Desa/Kelurahan',
      'Paket Internet',
      'Jatuh Tempo',
      'Umur Tunggakan (Hari)',
      'Total Tagihan (Rp)',
      'Telah Dibayar (Rp)',
      'Sisa Piutang (Rp)',
      'Kategori'
    ];
    const rows = (agingData.invoices || []).map((i: any) => [
      i.invoiceNumber,
      i.customerNumber,
      i.customerName,
      i.customerPhone,
      i.customerVillage,
      i.packageName,
      formatDateIndo(i.dueDate),
      i.daysOverdue,
      i.totalAmount,
      i.paidAmount,
      i.remainingAmount,
      i.category
    ]);
    exportCsv(`Laporan_Aging_Tunggakan_Piutang_${todayStr}`, headers, rows);
  };

  const handleExportCashier = () => {
    if (!cashierData) return;
    const headers = [
      'Nama Kasir',
      'Peran',
      'Email',
      'Jml Transaksi',
      'Penerimaan Tunai (Rp)',
      'Penerimaan Non-Tunai (Rp)',
      'Total Diterima (Rp)'
    ];
    const rows = (cashierData.cashiers || []).map((c: any) => [
      c.cashierName,
      c.subRole || c.role,
      c.email,
      c.transactionCount,
      c.cashAmount,
      c.transferAmount + (c.qrisAmount || 0) + (c.otherAmount || 0),
      c.totalAmount
    ]);
    exportCsv(`Rekap_Setoran_Kasir_${startDate}_sd_${endDate}`, headers, rows);
  };

  // WhatsApp reminder generator for aging debtors
  const handleSendWhatsAppReminder = (inv: any) => {
    const phone = inv.customerPhone ? inv.customerPhone.replace(/[^0-9]/g, '') : '';
    const cleanPhone = phone.startsWith('0') ? '62' + phone.slice(1) : phone;

    const text =
      `Halo Bapak/Ibu *${inv.customerName}* (${inv.customerNumber}),%0A%0A` +
      `Kami dari *${tenantProfile?.name || 'Layanan Internet ISP'}* ingin menginformasikan bahwa tagihan internet Anda:%0A` +
      `📄 No. Tagihan: *${inv.invoiceNumber}*%0A` +
      `📦 Paket: *${inv.packageName}*%0A` +
      `💰 Sisa Tagihan: *${formatRupiah(inv.remainingAmount)}*%0A` +
      `⏰ Tanggal Jatuh Tempo: *${formatDateIndo(inv.dueDate)}* (${inv.daysOverdue} hari yang lalu)%0A%0A` +
      `Mohon segera melakukan konfirmasi atau pembayaran agar koneksi internet Anda tetap lancar dan terhindar dari pemutusan/isolir otomatis. Terima kasih! 🙏`;

    const waUrl = cleanPhone ? `https://wa.me/${cleanPhone}?text=${text}` : `https://wa.me/?text=${text}`;
    window.open(waUrl, '_blank');
  };

  // Filtered Aging list
  const filteredAgingInvoices = useMemo(() => {
    if (!agingData?.invoices) return [];
    return agingData.invoices.filter((inv: any) => {
      const matchSearch =
        inv.customerName.toLowerCase().includes(agingSearch.toLowerCase()) ||
        inv.customerNumber.toLowerCase().includes(agingSearch.toLowerCase()) ||
        inv.invoiceNumber.toLowerCase().includes(agingSearch.toLowerCase()) ||
        inv.customerVillage.toLowerCase().includes(agingSearch.toLowerCase());

      const matchCategory = agingCategoryFilter === 'ALL' || inv.category === agingCategoryFilter;

      return matchSearch && matchCategory;
    });
  }, [agingData, agingSearch, agingCategoryFilter]);

  const summary = financialData?.summary || {};
  const methods = financialData?.paymentMethodsBreakdown || [];
  const packages = financialData?.packagesBreakdown || [];
  const areas = financialData?.areasBreakdown || [];
  const dailyCashflow = financialData?.dailyCashflow || [];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2.5">
            <TrendingUp className="h-7 w-7 text-sky-600" />
            <span>Laporan & Rekapitulasi Keuangan</span>
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Analisis arus kas riil, efisiensi penagihan, analisis umur piutang (Aging AR), dan buku kas harian ISP FTTH.
          </p>
        </div>

        {/* Global Action Buttons */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={refreshCurrentTab}
            title="Muat ulang data terkini"
            className="p-2.5 bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-xl shadow-sm transition-all cursor-pointer"
          >
            <RefreshCw className="h-4 w-4" />
          </button>

          <button
            onClick={() => {
              if (activeTab === 'aging') handleExportAging();
              else if (activeTab === 'cashier') handleExportCashier();
              else handleExportFinancial();
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold rounded-xl shadow-sm transition-all cursor-pointer"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
            <span>Ekspor Excel/CSV</span>
          </button>

          <button
            onClick={() => setShowPrintModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-sky-600 hover:bg-sky-500 text-white text-xs sm:text-sm font-semibold rounded-xl shadow-sm shadow-sky-600/30 transition-all cursor-pointer"
          >
            <Printer className="h-4 w-4" />
            <span>Cetak / Simpan PDF</span>
          </button>
        </div>
      </div>

      {/* Date Range & Presets Filter Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        {/* Preset Pills */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider mr-1">
            Periode:
          </span>
          {[
            { id: 'TODAY', label: 'Hari Ini' },
            { id: 'LAST_7_DAYS', label: '7 Hari' },
            { id: 'THIS_MONTH', label: 'Bulan Ini' },
            { id: 'LAST_MONTH', label: 'Bulan Lalu' },
            { id: 'THIS_YEAR', label: 'Tahun Ini' },
            { id: 'CUSTOM', label: 'Kustom' }
          ].map((preset) => (
            <button
              key={preset.id}
              onClick={() => applyPreset(preset.id as any)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                datePreset === preset.id
                  ? 'bg-sky-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        {/* Custom Date Pickers */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs">
            <Calendar className="h-3.5 w-3.5 text-slate-400" />
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setDatePreset('CUSTOM');
              }}
              className="bg-transparent text-slate-800 font-semibold focus:outline-none"
            />
          </div>
          <span className="text-slate-400 text-xs font-bold">s/d</span>
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs">
            <Calendar className="h-3.5 w-3.5 text-slate-400" />
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setDatePreset('CUSTOM');
              }}
              className="bg-transparent text-slate-800 font-semibold focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Main Tabs Navigation */}
      <div className="flex items-center border-b border-slate-200 gap-2 overflow-x-auto">
        <button
          onClick={() => setActiveTab('financial')}
          className={`flex items-center gap-2 py-3 px-4 border-b-2 font-bold text-sm transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'financial'
              ? 'border-sky-600 text-sky-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <TrendingUp className="h-4 w-4" />
          <span>Arus Kas & Pendapatan</span>
        </button>

        <button
          onClick={() => setActiveTab('aging')}
          className={`flex items-center gap-2 py-3 px-4 border-b-2 font-bold text-sm transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'aging'
              ? 'border-sky-600 text-sky-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <AlertTriangle className="h-4 w-4 text-amber-500" />
          <span>Analisis Umur Piutang (Aging AR)</span>
          {agingData?.totalUnpaidCount > 0 && (
            <span className="px-2 py-0.5 bg-amber-100 text-amber-800 text-[10px] font-extrabold rounded-full">
              {agingData.totalUnpaidCount}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('cashier')}
          className={`flex items-center gap-2 py-3 px-4 border-b-2 font-bold text-sm transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'cashier'
              ? 'border-sky-600 text-sky-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <UserCheck className="h-4 w-4" />
          <span>Rekap Kasir & Buku Kas</span>
        </button>

        <button
          onClick={() => setActiveTab('efficiency')}
          className={`flex items-center gap-2 py-3 px-4 border-b-2 font-bold text-sm transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'efficiency'
              ? 'border-sky-600 text-sky-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <CheckCircle2 className="h-4 w-4" />
          <span>Efisiensi Penagihan</span>
        </button>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: ARUS KAS & PENDAPATAN                                              */}
      {/* ========================================================================= */}
      {activeTab === 'financial' && (
        <div className="space-y-6">
          {/* Top 4 KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Omset / Kas Masuk */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Total Pendapatan Riil
                </span>
                <div className="h-9 w-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
                  <Wallet className="h-5 w-5" />
                </div>
              </div>
              <div className="mt-2">
                <div className="text-2xl font-black text-slate-900">
                  {formatRupiah(summary.totalRevenue)}
                </div>
                <div className="text-xs text-slate-500 mt-1 flex items-center gap-1.5 font-medium">
                  <span className="text-emerald-600 font-bold">+{summary.totalTransactions || 0}</span>
                  <span>transaksi berhasil diverifikasi</span>
                </div>
              </div>
            </div>

            {/* Total Tagihan Terbit */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Total Tagihan Terbit
                </span>
                <div className="h-9 w-9 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center font-bold">
                  <Receipt className="h-5 w-5" />
                </div>
              </div>
              <div className="mt-2">
                <div className="text-2xl font-black text-slate-900">
                  {formatRupiah(summary.totalInvoiced)}
                </div>
                <div className="text-xs text-slate-500 mt-1 flex items-center gap-1.5 font-medium">
                  <span className="text-sky-600 font-bold">{summary.totalInvoicesCount || 0}</span>
                  <span>lembar invoice diterbitkan</span>
                </div>
              </div>
            </div>

            {/* Sisa Piutang Berjalan */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Sisa Piutang Berjalan
                </span>
                <div className="h-9 w-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center font-bold">
                  <Clock className="h-5 w-5" />
                </div>
              </div>
              <div className="mt-2">
                <div className="text-2xl font-black text-rose-700">
                  {formatRupiah(summary.totalRemainingInvoiced)}
                </div>
                <div className="text-xs text-slate-500 mt-1 flex items-center gap-1.5 font-medium">
                  <span className="text-rose-600 font-bold">{summary.totalUnpaidInvoicesCount || 0}</span>
                  <span>invoice belum lunas</span>
                </div>
              </div>
            </div>

            {/* Collection Rate */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Collection Rate
                </span>
                <div className="h-9 w-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
              </div>
              <div className="mt-2">
                <div className="text-2xl font-black text-indigo-700">
                  {summary.collectionRate || 0}%
                </div>
                {/* Progress bar */}
                <div className="w-full bg-slate-100 rounded-full h-2 mt-2 overflow-hidden">
                  <div
                    className="bg-indigo-600 h-2 rounded-full transition-all duration-500"
                    style={{ width: `${Math.min(100, summary.collectionRate || 0)}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* 3-Column Breakdown Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* 1. Payment Methods Breakdown */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col">
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
                <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                  <Wallet className="h-4 w-4 text-sky-600" />
                  <span>Metode Pembayaran</span>
                </h2>
                <span className="text-xs text-slate-400 font-mono">Porsi Omset</span>
              </div>

              <div className="space-y-4 flex-1">
                {methods.length === 0 ? (
                  <div className="text-center py-8 text-slate-400 text-xs">
                    Belum ada data pembayaran dalam periode ini
                  </div>
                ) : (
                  methods.map((m: any, idx: number) => (
                    <div key={idx} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-800">{m.name}</span>
                        <span className="font-mono font-bold text-slate-900">{formatRupiah(m.totalAmount)}</span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span>{m.count} Transaksi</span>
                        <span className="font-bold text-sky-600">{m.percentage}%</span>
                      </div>
                      <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                        <div
                          className="bg-sky-500 h-1.5 rounded-full"
                          style={{ width: `${Math.min(100, m.percentage)}%` }}
                        />
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* 2. Packages Breakdown */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col">
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
                <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                  <Layers className="h-4 w-4 text-emerald-600" />
                  <span>Pendapatan per Paket</span>
                </h2>
                <span className="text-xs text-slate-400 font-mono">Top Paket</span>
              </div>

              <div className="space-y-4 flex-1">
                {packages.length === 0 ? (
                  <div className="text-center py-8 text-slate-400 text-xs">
                    Belum ada data pendapatan paket
                  </div>
                ) : (
                  packages.map((pkg: any, idx: number) => (
                    <div key={idx} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-800">{pkg.packageName}</span>
                        <span className="font-mono font-bold text-slate-900">{formatRupiah(pkg.totalAmount)}</span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span>{pkg.count} Pembayaran</span>
                        <span className="font-bold text-emerald-600">{pkg.percentage}%</span>
                      </div>
                      <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                        <div
                          className="bg-emerald-500 h-1.5 rounded-full"
                          style={{ width: `${Math.min(100, pkg.percentage)}%` }}
                        />
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* 3. Areas Breakdown */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col">
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
                <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-amber-600" />
                  <span>Distribusi Wilayah (Desa)</span>
                </h2>
                <span className="text-xs text-slate-400 font-mono">Geografis</span>
              </div>

              <div className="space-y-4 flex-1">
                {areas.length === 0 ? (
                  <div className="text-center py-8 text-slate-400 text-xs">
                    Belum ada data wilayah
                  </div>
                ) : (
                  areas.map((a: any, idx: number) => (
                    <div key={idx} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-800">{a.areaName}</span>
                        <span className="font-mono font-bold text-slate-900">{formatRupiah(a.totalAmount)}</span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span>{a.count} Transaksi</span>
                        <span className="font-bold text-amber-600">{a.percentage}%</span>
                      </div>
                      <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                        <div
                          className="bg-amber-500 h-1.5 rounded-full"
                          style={{ width: `${Math.min(100, a.percentage)}%` }}
                        />
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Daily Cashflow Table */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Arus Kas Masuk Harian (Daily Cash Flow)</h2>
                <p className="text-xs text-slate-500 mt-0.5">Rincian uang kas masuk setiap hari dalam rentang periode</p>
              </div>
              <span className="text-xs text-slate-500 font-mono">
                {dailyCashflow.length} Hari Aktif Transaksi
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[11px]">
                  <tr>
                    <th className="px-5 py-3">Tanggal</th>
                    <th className="px-5 py-3 text-center">Jumlah Transaksi</th>
                    <th className="px-5 py-3 text-right">Kas Fisik (Tunai)</th>
                    <th className="px-5 py-3 text-right">Non-Tunai (Bank / QRIS)</th>
                    <th className="px-5 py-3 text-right font-extrabold text-slate-900">Total Kas Masuk</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dailyCashflow.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="text-center py-6 text-slate-400">
                        Tidak ada transaksi kas masuk pada periode yang dipilih
                      </td>
                    </tr>
                  ) : (
                    dailyCashflow.map((d: any, idx: number) => (
                      <tr key={idx} className="hover:bg-slate-50/50">
                        <td className="px-5 py-3 font-semibold text-slate-800">
                          {formatDateIndo(d.date)}
                        </td>
                        <td className="px-5 py-3 text-center">
                          <span className="px-2.5 py-1 bg-slate-100 text-slate-700 font-mono rounded-lg text-xs font-semibold">
                            {d.count} trx
                          </span>
                        </td>
                        <td className="px-5 py-3 text-right font-mono font-medium text-emerald-700">
                          {formatRupiah(d.cashAmount)}
                        </td>
                        <td className="px-5 py-3 text-right font-mono font-medium text-sky-700">
                          {formatRupiah(d.nonCashAmount)}
                        </td>
                        <td className="px-5 py-3 text-right font-mono font-bold text-slate-900">
                          {formatRupiah(d.totalAmount)}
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

      {/* ========================================================================= */}
      {/* TAB 2: ANALISIS UMUR PIUTANG (AGING AR)                                   */}
      {/* ========================================================================= */}
      {activeTab === 'aging' && (
        <div className="space-y-6">
          {/* 4 Aging Buckets Overview */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Belum Jatuh Tempo */}
            <div
              onClick={() => setAgingCategoryFilter(agingCategoryFilter === 'current' ? 'ALL' : 'current')}
              className={`p-5 rounded-2xl border transition-all cursor-pointer ${
                agingCategoryFilter === 'current'
                  ? 'bg-emerald-50/80 border-emerald-300 ring-2 ring-emerald-500 shadow-sm'
                  : 'bg-white border-slate-200/80 hover:border-emerald-200 shadow-sm'
              }`}
            >
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 block">
                Lancar (s/d Jatuh Tempo)
              </span>
              <div className="text-2xl font-black text-slate-900 mt-2">
                {formatRupiah(agingData?.buckets?.current?.totalAmount)}
              </div>
              <div className="flex items-center justify-between text-xs text-slate-500 mt-1 font-medium">
                <span>{agingData?.buckets?.current?.count || 0} Invoice</span>
                <span className="font-bold text-emerald-600">{agingData?.buckets?.current?.percentage || 0}%</span>
              </div>
            </div>

            {/* 1 - 30 Hari */}
            <div
              onClick={() => setAgingCategoryFilter(agingCategoryFilter === 'days1_30' ? 'ALL' : 'days1_30')}
              className={`p-5 rounded-2xl border transition-all cursor-pointer ${
                agingCategoryFilter === 'days1_30'
                  ? 'bg-amber-50/80 border-amber-300 ring-2 ring-amber-500 shadow-sm'
                  : 'bg-white border-slate-200/80 hover:border-amber-200 shadow-sm'
              }`}
            >
              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700 block">
                Tunggakan 1 – 30 Hari
              </span>
              <div className="text-2xl font-black text-slate-900 mt-2">
                {formatRupiah(agingData?.buckets?.days1_30?.totalAmount)}
              </div>
              <div className="flex items-center justify-between text-xs text-slate-500 mt-1 font-medium">
                <span>{agingData?.buckets?.days1_30?.count || 0} Invoice</span>
                <span className="font-bold text-amber-600">{agingData?.buckets?.days1_30?.percentage || 0}%</span>
              </div>
            </div>

            {/* 31 - 60 Hari */}
            <div
              onClick={() => setAgingCategoryFilter(agingCategoryFilter === 'days31_60' ? 'ALL' : 'days31_60')}
              className={`p-5 rounded-2xl border transition-all cursor-pointer ${
                agingCategoryFilter === 'days31_60'
                  ? 'bg-orange-50/80 border-orange-300 ring-2 ring-orange-500 shadow-sm'
                  : 'bg-white border-slate-200/80 hover:border-orange-200 shadow-sm'
              }`}
            >
              <span className="text-[11px] font-bold uppercase tracking-wider text-orange-700 block">
                Tunggakan 31 – 60 Hari
              </span>
              <div className="text-2xl font-black text-slate-900 mt-2">
                {formatRupiah(agingData?.buckets?.days31_60?.totalAmount)}
              </div>
              <div className="flex items-center justify-between text-xs text-slate-500 mt-1 font-medium">
                <span>{agingData?.buckets?.days31_60?.count || 0} Invoice</span>
                <span className="font-bold text-orange-600">{agingData?.buckets?.days31_60?.percentage || 0}%</span>
              </div>
            </div>

            {/* > 60 Hari */}
            <div
              onClick={() => setAgingCategoryFilter(agingCategoryFilter === 'daysOver60' ? 'ALL' : 'daysOver60')}
              className={`p-5 rounded-2xl border transition-all cursor-pointer ${
                agingCategoryFilter === 'daysOver60'
                  ? 'bg-rose-50/80 border-rose-300 ring-2 ring-rose-500 shadow-sm'
                  : 'bg-white border-slate-200/80 hover:border-rose-200 shadow-sm'
              }`}
            >
              <span className="text-[11px] font-bold uppercase tracking-wider text-rose-700 block flex items-center gap-1">
                <ShieldAlert className="h-3.5 w-3.5" />
                <span>Tunggakan &gt; 60 Hari (Macet)</span>
              </span>
              <div className="text-2xl font-black text-rose-700 mt-2">
                {formatRupiah(agingData?.buckets?.daysOver60?.totalAmount)}
              </div>
              <div className="flex items-center justify-between text-xs text-slate-500 mt-1 font-medium">
                <span>{agingData?.buckets?.daysOver60?.count || 0} Invoice</span>
                <span className="font-bold text-rose-600">{agingData?.buckets?.daysOver60?.percentage || 0}%</span>
              </div>
            </div>
          </div>

          {/* Aging Search & Filter Bar */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="relative w-full sm:w-80">
              <input
                type="text"
                placeholder="Cari nama, ID pelanggan, tagihan, desa..."
                value={agingSearch}
                onChange={(e) => setAgingSearch(e.target.value)}
                className="w-full pl-3 pr-4 py-2 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div className="flex items-center gap-2 self-end sm:self-auto text-xs">
              <span className="text-slate-500 font-medium">Kategori:</span>
              <select
                value={agingCategoryFilter}
                onChange={(e) => setAgingCategoryFilter(e.target.value as any)}
                className="px-3 py-1.5 border border-slate-200 rounded-xl bg-white text-slate-700 font-semibold focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                <option value="ALL">Semua Kategori ({agingData?.totalUnpaidCount || 0})</option>
                <option value="current">Lancar (Belum Jatuh Tempo)</option>
                <option value="days1_30">Tunggakan 1 – 30 Hari</option>
                <option value="days31_60">Tunggakan 31 – 60 Hari</option>
                <option value="daysOver60">Tunggakan &gt; 60 Hari (Macet)</option>
              </select>
            </div>
          </div>

          {/* Detailed Debtors Table */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Daftar Rinci Piutang & Keterlambatan Pelanggan</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Daftar seluruh invoice belum lunas beserta umur piutang dan akses penagihan cepat
                </p>
              </div>
              <span className="text-xs text-slate-500 font-mono">
                Menampilkan {filteredAgingInvoices.length} Data
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[11px]">
                  <tr>
                    <th className="px-5 py-3">No. Pelanggan & Nama</th>
                    <th className="px-5 py-3">Paket & Wilayah</th>
                    <th className="px-5 py-3 text-center">Jatuh Tempo</th>
                    <th className="px-5 py-3 text-center">Umur Tunggakan</th>
                    <th className="px-5 py-3 text-right">Sisa Tunggakan</th>
                    <th className="px-5 py-3 text-center">Status</th>
                    <th className="px-5 py-3 text-center">Aksi Cepat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredAgingInvoices.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-center py-8 text-slate-400">
                        Tidak ada data piutang / tunggakan sesuai kriteria pencarian
                      </td>
                    </tr>
                  ) : (
                    filteredAgingInvoices.map((inv: any) => (
                      <tr key={inv.id} className="hover:bg-slate-50/50">
                        <td className="px-5 py-3">
                          <div className="font-bold text-slate-900">{inv.customerName}</div>
                          <div className="text-[11px] text-slate-400 font-mono">
                            {inv.customerNumber} • {inv.invoiceNumber}
                          </div>
                        </td>
                        <td className="px-5 py-3">
                          <div className="font-semibold text-slate-800">{inv.packageName}</div>
                          <div className="text-[11px] text-slate-500 flex items-center gap-1">
                            <MapPin className="h-3 w-3 text-slate-400" />
                            <span>{inv.customerVillage}</span>
                          </div>
                        </td>
                        <td className="px-5 py-3 text-center font-mono">
                          {formatDateIndo(inv.dueDate)}
                        </td>
                        <td className="px-5 py-3 text-center">
                          {inv.daysOverdue === 0 ? (
                            <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded-full font-bold text-[10px]">
                              Lancar
                            </span>
                          ) : (
                            <span
                              className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                                inv.daysOverdue > 60
                                  ? 'bg-rose-100 text-rose-800'
                                  : inv.daysOverdue > 30
                                  ? 'bg-orange-100 text-orange-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {inv.daysOverdue} Hari Terlambat
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-3 text-right font-mono font-bold text-slate-900">
                          {formatRupiah(inv.remainingAmount)}
                        </td>
                        <td className="px-5 py-3 text-center">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                              inv.customerStatus === 'ACTIVE'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : inv.customerStatus === 'ISOLATED'
                                ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                : 'bg-slate-100 text-slate-700 border border-slate-200'
                            }`}
                          >
                            {inv.customerStatus}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-center">
                          <button
                            onClick={() => handleSendWhatsAppReminder(inv)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                          >
                            <Phone className="h-3 w-3" />
                            <span>Ingatkan WA</span>
                          </button>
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

      {/* ========================================================================= */}
      {/* TAB 3: REKAP KASIR & BUKU KAS                                             */}
      {/* ========================================================================= */}
      {activeTab === 'cashier' && (
        <div className="space-y-6">
          {/* Top Cashier Totals */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Total Uang Kas Fisik (Tunai)
              </span>
              <div className="text-2xl font-black text-emerald-700 mt-2">
                {formatRupiah(cashierData?.summary?.grandTotalCash)}
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Wajib diserahterimakan kasir pada tutup shift
              </p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Total Penerimaan Non-Tunai (Bank / QRIS)
              </span>
              <div className="text-2xl font-black text-sky-700 mt-2">
                {formatRupiah(cashierData?.summary?.grandTotalNonCash)}
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Telah masuk mutasi rekening / rekening penampung
              </p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Total Penerimaan Keseluruhan
              </span>
              <div className="text-2xl font-black text-slate-900 mt-2">
                {formatRupiah(cashierData?.summary?.grandTotalAll)}
              </div>
              <p className="text-xs text-slate-500 mt-1">
                {cashierData?.summary?.totalTransactions || 0} total transaksi selesai diverifikasi
              </p>
            </div>
          </div>

          {/* Cashier Performance Table */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Rekapitulasi Penerimaan per Kasir / Petugas</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Rincian setoran kas fisik dan transfer yang diverifikasi oleh masing-masing kasir
                </p>
              </div>
              <span className="text-xs text-slate-500 font-mono">
                {cashierData?.cashiers?.length || 0} Petugas
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[11px]">
                  <tr>
                    <th className="px-5 py-3">Petugas Kasir</th>
                    <th className="px-5 py-3 text-center">Peran</th>
                    <th className="px-5 py-3 text-center">Jumlah Trx</th>
                    <th className="px-5 py-3 text-right">Uang Tunai (Cash)</th>
                    <th className="px-5 py-3 text-right">Transfer / Bank</th>
                    <th className="px-5 py-3 text-right">QRIS</th>
                    <th className="px-5 py-3 text-right font-extrabold text-slate-900">Total Diterima</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(!cashierData?.cashiers || cashierData.cashiers.length === 0) ? (
                    <tr>
                      <td colSpan={7} className="text-center py-6 text-slate-400">
                        Tidak ada data aktivitas kasir pada periode ini
                      </td>
                    </tr>
                  ) : (
                    cashierData.cashiers.map((c: any, idx: number) => (
                      <tr key={idx} className="hover:bg-slate-50/50">
                        <td className="px-5 py-3">
                          <div className="font-bold text-slate-900">{c.cashierName}</div>
                          <div className="text-[11px] text-slate-400 font-mono">{c.email}</div>
                        </td>
                        <td className="px-5 py-3 text-center">
                          <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded font-mono text-[10px] uppercase font-bold">
                            {c.subRole || c.role}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-center font-mono font-semibold">
                          {c.transactionCount}
                        </td>
                        <td className="px-5 py-3 text-right font-mono font-medium text-emerald-700">
                          {formatRupiah(c.cashAmount)}
                        </td>
                        <td className="px-5 py-3 text-right font-mono font-medium text-sky-700">
                          {formatRupiah(c.transferAmount)}
                        </td>
                        <td className="px-5 py-3 text-right font-mono font-medium text-indigo-700">
                          {formatRupiah(c.qrisAmount)}
                        </td>
                        <td className="px-5 py-3 text-right font-mono font-extrabold text-slate-900">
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
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Buku Kas Harian (Daily Cashbook Log)</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Laporan rekap harian untuk keperluan pencocokan fisik brankas / laci kasir
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[11px]">
                  <tr>
                    <th className="px-5 py-3">Tanggal Buku</th>
                    <th className="px-5 py-3">Petugas yang Bertugas</th>
                    <th className="px-5 py-3 text-center">Volume Trx</th>
                    <th className="px-5 py-3 text-right">Kas Tunai Masuk</th>
                    <th className="px-5 py-3 text-right">Bank / Digital</th>
                    <th className="px-5 py-3 text-right font-extrabold text-slate-900">Total Harian</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(!cashierData?.dailyCashbook || cashierData.dailyCashbook.length === 0) ? (
                    <tr>
                      <td colSpan={6} className="text-center py-6 text-slate-400">
                        Belum ada pencatatan buku kas harian
                      </td>
                    </tr>
                  ) : (
                    cashierData.dailyCashbook.map((b: any, idx: number) => (
                      <tr key={idx} className="hover:bg-slate-50/50">
                        <td className="px-5 py-3 font-semibold text-slate-800">
                          {formatDateIndo(b.date)}
                        </td>
                        <td className="px-5 py-3">
                          <span className="text-slate-600 font-medium">
                            {b.cashiersInvolved.join(', ') || '-'}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-center font-mono">
                          {b.transactionCount}
                        </td>
                        <td className="px-5 py-3 text-right font-mono font-medium text-emerald-700">
                          {formatRupiah(b.cashTotal)}
                        </td>
                        <td className="px-5 py-3 text-right font-mono font-medium text-sky-700">
                          {formatRupiah(b.nonCashTotal)}
                        </td>
                        <td className="px-5 py-3 text-right font-mono font-bold text-slate-900">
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

      {/* ========================================================================= */}
      {/* TAB 4: EFISIENSI PENAGIHAN                                                */}
      {/* ========================================================================= */}
      {activeTab === 'efficiency' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Tingkat Pembayaran Tepat Waktu
              </span>
              <div className="text-3xl font-black text-emerald-700 mt-2">
                {efficiencyData?.onTimeRate || 0}%
              </div>
              <p className="text-xs text-slate-500 mt-1">
                {efficiencyData?.paidOnTimeCount || 0} dari {efficiencyData?.totalInvoices || 0} tagihan dibayar sebelum/pada jatuh tempo
              </p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Pembayaran Terlambat
              </span>
              <div className="text-3xl font-black text-amber-600 mt-2">
                {efficiencyData?.paidLateCount || 0}
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Invoice berhasil dibayar namun melewati tanggal jatuh tempo
              </p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Invoice Masih Menunggak
              </span>
              <div className="text-3xl font-black text-rose-700 mt-2">
                {efficiencyData?.unpaidCount || 0}
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Belum melakukan pembayaran pada siklus penagihan ini
              </p>
            </div>
          </div>

          {/* Business Insights Card */}
          <div className="bg-sky-50 border border-sky-200 p-5 rounded-2xl flex items-start gap-4">
            <CheckCircle2 className="h-6 w-6 text-sky-600 flex-shrink-0 mt-0.5" />
            <div className="text-xs text-sky-900 leading-relaxed space-y-2">
              <h3 className="font-extrabold text-sm text-sky-950">
                Rekomendasi Optimalisasi Penagihan FTTH
              </h3>
              <p>
                1. <strong>Pengingat WhatsApp Otomatis:</strong> Jadwalkan notifikasi H-3 dan H-1 sebelum jatuh tempo untuk meningkatkan On-Time Payment Rate.
              </p>
              <p>
                2. <strong>Penanganan Aging Kritis (&gt; 60 Hari):</strong> Pelanggan yang menunggak lebih dari 60 hari disarankan untuk segera ditindaklanjuti dengan kunjungan teknisi lapangan atau pencabutan perangkat modem (ONT) sesuai SOP ISP.
              </p>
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

