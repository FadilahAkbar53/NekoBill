import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { formatRupiah, formatDateIndo } from '../../lib/format';
import { FinancialReportPrintModal } from '../../components/documents/FinancialReportPrintModal';
import {
  TrendingUp,
  Receipt,
  Calendar,
  Wallet,
  FileSpreadsheet,
  Layers,
  UserCheck,
  RefreshCw,
  Phone,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Printer
} from 'lucide-react';

export const ReportsPage: React.FC = () => {
  const { staffUser } = useAuth();

  // Active Tab: 'summary' (Ringkasan Keuangan & Piutang) | 'cashier' (Rekap Kasir & Buku Kas)
  const [activeTab, setActiveTab] = useState<'summary' | 'cashier'>('summary');

  // Toggle detail daftar pelanggan menunggak di bawah tabel Aging AR
  const [showDebtorDetails, setShowDebtorDetails] = useState<boolean>(false);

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

  const refreshAll = () => {
    refetchFinancial();
    refetchAging();
    refetchCashier();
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

  const handleExportSummary = () => {
    if (!financialData) return;
    const headers = ['Kategori', 'Nama Saluran / Paket', 'Jumlah Transaksi', 'Total Masuk (Rp)', 'Porsi (%)'];
    const rows: (string | number)[][] = [];

    (financialData.paymentMethodsBreakdown || []).forEach((m: any) => {
      rows.push(['Metode Pembayaran', m.name, m.count, m.totalAmount, `${m.percentage}%`]);
    });

    (financialData.packagesBreakdown || []).forEach((p: any) => {
      rows.push(['Paket Layanan', p.packageName, p.count, p.totalAmount, `${p.percentage}%`]);
    });

    exportCsv(`Rekap_Keuangan_ISP_${startDate}_sd_${endDate}`, headers, rows);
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
      i.remainingAmount,
      i.category
    ]);
    exportCsv(`Laporan_Aging_Tunggakan_Piutang_${todayStr}`, headers, rows);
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
      `Mohon segera melakukan pembayaran agar koneksi internet tetap aktif. Terima kasih! 🙏`;

    const waUrl = cleanPhone ? `https://wa.me/${cleanPhone}?text=${text}` : `https://wa.me/?text=${text}`;
    window.open(waUrl, '_blank');
  };

  const summary = financialData?.summary || {};
  const methods = financialData?.paymentMethodsBreakdown || [];
  const packages = financialData?.packagesBreakdown || [];
  const dailyCashflow = financialData?.dailyCashflow || [];
  const agingBuckets = agingData?.buckets || {};

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2.5">
            <TrendingUp className="h-6 w-6 text-sky-600" />
            <span>Laporan & Rekapitulasi Keuangan</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Ringkasan omset riil, penerimaan per metode & paket, buku kas harian, dan analisis umur piutang (Aging AR).
          </p>
        </div>

        {/* Global Action Buttons */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={refreshAll}
            title="Muat ulang data"
            className="p-2 bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-xl shadow-xs transition-all cursor-pointer"
          >
            <RefreshCw className="h-4 w-4" />
          </button>

          <button
            onClick={handleExportSummary}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-xl shadow-xs transition-all cursor-pointer"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
            <span>Ekspor Excel/CSV</span>
          </button>

          <button
            onClick={() => setShowPrintModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold rounded-xl shadow-xs shadow-sky-600/30 transition-all cursor-pointer"
          >
            <Printer className="h-4 w-4" />
            <span>Cetak / Simpan PDF</span>
          </button>
        </div>
      </div>

      {/* Date Range & Presets Filter Bar */}
      <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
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
                  ? 'bg-sky-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        {/* Custom Date Pickers */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1 text-xs">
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
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1 text-xs">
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

      {/* Main Tabs Navigation: Simplified into 2 clean focus areas */}
      <div className="flex items-center border-b border-slate-200 gap-2">
        <button
          onClick={() => setActiveTab('summary')}
          className={`flex items-center gap-2 py-2.5 px-4 border-b-2 font-bold text-sm transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'summary'
              ? 'border-sky-600 text-sky-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <TrendingUp className="h-4 w-4" />
          <span>Ringkasan Keuangan & Piutang</span>
        </button>

        <button
          onClick={() => setActiveTab('cashier')}
          className={`flex items-center gap-2 py-2.5 px-4 border-b-2 font-bold text-sm transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'cashier'
              ? 'border-sky-600 text-sky-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <UserCheck className="h-4 w-4" />
          <span>Rekap Kasir & Buku Kas</span>
        </button>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: RINGKASAN KEUANGAN & PIUTANG                                      */}
      {/* ========================================================================= */}
      {activeTab === 'summary' && (
        <div className="space-y-5">
          {/* 4 KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {/* Omset / Kas Masuk */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Total Omset (Kas Masuk)
                </span>
                <div className="h-8 w-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
                  <Wallet className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-2">
                <div className="text-xl font-extrabold text-slate-900">
                  {formatRupiah(summary.totalRevenue)}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  <span className="text-emerald-600 font-bold">+{summary.totalTransactions || 0}</span> transaksi lunas
                </div>
              </div>
            </div>

            {/* Total Tagihan Terbit */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Total Tagihan Terbit
                </span>
                <div className="h-8 w-8 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center font-bold">
                  <Receipt className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-2">
                <div className="text-xl font-extrabold text-slate-900">
                  {formatRupiah(summary.totalInvoiced)}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  <span className="text-sky-600 font-bold">{summary.totalInvoicesCount || 0}</span> lembar tagihan
                </div>
              </div>
            </div>

            {/* Sisa Piutang Berjalan */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Sisa Piutang Berjalan
                </span>
                <div className="h-8 w-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center font-bold">
                  <AlertTriangle className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-2">
                <div className="text-xl font-extrabold text-rose-700">
                  {formatRupiah(summary.totalRemainingInvoiced)}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  <span className="text-rose-600 font-bold">{summary.totalUnpaidInvoicesCount || 0}</span> belum terbayar
                </div>
              </div>
            </div>

            {/* Collection Rate */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Tingkat Penagihan
                </span>
                <div className="h-8 w-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
                  <CheckCircle2 className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-2">
                <div className="text-xl font-extrabold text-indigo-700">
                  {summary.collectionRate || 0}%
                </div>
                <div className="w-full bg-slate-100 rounded-full h-1.5 mt-2 overflow-hidden">
                  <div
                    className="bg-indigo-600 h-1.5 rounded-full"
                    style={{ width: `${Math.min(100, summary.collectionRate || 0)}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Side-by-side Tables: Metode Pembayaran & Paket Layanan */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* 1. Metode Pembayaran Table */}
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                <h2 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Wallet className="h-4 w-4 text-emerald-600" />
                  <span>Penerimaan Berdasarkan Metode Pembayaran</span>
                </h2>
                <span className="text-[11px] text-slate-400 font-mono">{methods.length} Saluran</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-100">
                    <tr>
                      <th className="px-3.5 py-2">Metode</th>
                      <th className="px-3 py-2 text-center">Trx</th>
                      <th className="px-3.5 py-2 text-right">Total Masuk (Rp)</th>
                      <th className="px-3 py-2 text-center">Porsi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {methods.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="text-center py-5 text-slate-400">
                          Belum ada transaksi pembayaran
                        </td>
                      </tr>
                    ) : (
                      methods.map((m: any, idx: number) => (
                        <tr key={idx} className="hover:bg-slate-50/50">
                          <td className="px-3.5 py-2 font-semibold text-slate-800">{m.name}</td>
                          <td className="px-3 py-2 text-center text-slate-600">{m.count}</td>
                          <td className="px-3.5 py-2 text-right font-mono font-medium text-slate-900">{formatRupiah(m.totalAmount)}</td>
                          <td className="px-3 py-2 text-center font-bold text-sky-600">{m.percentage}%</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* 2. Paket Layanan Table */}
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                <h2 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Layers className="h-4 w-4 text-sky-600" />
                  <span>Penerimaan Berdasarkan Paket Layanan</span>
                </h2>
                <span className="text-[11px] text-slate-400 font-mono">{packages.length} Paket</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-100">
                    <tr>
                      <th className="px-3.5 py-2">Nama Paket</th>
                      <th className="px-3 py-2 text-center">Trx</th>
                      <th className="px-3.5 py-2 text-right">Total Masuk (Rp)</th>
                      <th className="px-3 py-2 text-center">Porsi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {packages.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="text-center py-5 text-slate-400">
                          Belum ada transaksi paket
                        </td>
                      </tr>
                    ) : (
                      packages.map((pkg: any, idx: number) => (
                        <tr key={idx} className="hover:bg-slate-50/50">
                          <td className="px-3.5 py-2 font-semibold text-slate-800">{pkg.packageName}</td>
                          <td className="px-3 py-2 text-center text-slate-600">{pkg.count}</td>
                          <td className="px-3.5 py-2 text-right font-mono font-medium text-slate-900">{formatRupiah(pkg.totalAmount)}</td>
                          <td className="px-3 py-2 text-center font-bold text-emerald-600">{pkg.percentage}%</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Daily Cashflow Table */}
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 className="text-xs font-bold text-slate-900">Arus Kas Harian (Daily Cash Flow)</h2>
                <p className="text-[11px] text-slate-500">Rincian uang kas masuk setiap hari dalam rentang periode</p>
              </div>
              <span className="text-xs text-slate-500 font-mono">
                {dailyCashflow.length} Hari Aktif
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="bg-slate-50 border-b border-slate-100 text-slate-600 font-bold text-[11px]">
                  <tr>
                    <th className="px-4 py-2">Tanggal</th>
                    <th className="px-4 py-2 text-center">Jumlah Transaksi</th>
                    <th className="px-4 py-2 text-right">Kas Tunai (Cash)</th>
                    <th className="px-4 py-2 text-right">Non-Tunai (Bank / QRIS)</th>
                    <th className="px-4 py-2 text-right font-extrabold text-slate-900">Total Masuk</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dailyCashflow.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="text-center py-5 text-slate-400">
                        Tidak ada transaksi kas masuk pada periode yang dipilih
                      </td>
                    </tr>
                  ) : (
                    dailyCashflow.map((d: any, idx: number) => (
                      <tr key={idx} className="hover:bg-slate-50/50">
                        <td className="px-4 py-2 font-medium text-slate-800">
                          {formatDateIndo(d.date)}
                        </td>
                        <td className="px-4 py-2 text-center">
                          <span className="px-2 py-0.5 bg-slate-100 text-slate-700 font-mono rounded text-[11px] font-semibold">
                            {d.count} trx
                          </span>
                        </td>
                        <td className="px-4 py-2 text-right font-mono text-emerald-700">
                          {formatRupiah(d.cashAmount)}
                        </td>
                        <td className="px-4 py-2 text-right font-mono text-sky-700">
                          {formatRupiah(d.nonCashAmount)}
                        </td>
                        <td className="px-4 py-2 text-right font-mono font-bold text-slate-900">
                          {formatRupiah(d.totalAmount)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* ========================================================================= */}
          {/* TABEL ANALISIS UMUR PIUTANG (AGING AR) - DILETAKKAN DI BAWAH YANG LAIN   */}
          {/* ========================================================================= */}
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                  <span>Analisis Umur Piutang (Aging Accounts Receivable)</span>
                </h2>
                <p className="text-[11px] text-slate-500">
                  Rekapitulasi keterlambatan penagihan invoice pelanggan berdasarkan rentang umur hari
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowDebtorDetails(!showDebtorDetails)}
                  className="inline-flex items-center gap-1 px-3 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                >
                  <span>{showDebtorDetails ? 'Sembunyikan Rincian Pelanggan' : 'Lihat Rincian Pelanggan Menunggak'}</span>
                  {showDebtorDetails ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>

            {/* Tabel Ringkasan Aging AR */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-100">
                  <tr>
                    <th className="px-4 py-2 text-center w-12">No</th>
                    <th className="px-4 py-2">Kategori Umur Tunggakan</th>
                    <th className="px-4 py-2 text-center w-28">Jumlah Tagihan</th>
                    <th className="px-4 py-2 text-right w-44">Total Nominal Piutang</th>
                    <th className="px-4 py-2 text-center w-24">Porsi (%)</th>
                    <th className="px-4 py-2">Status / Tindakan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr className="hover:bg-slate-50/50">
                    <td className="px-4 py-2 text-center text-slate-400">1</td>
                    <td className="px-4 py-2 font-medium text-slate-800">Lancar (s/d Jatuh Tempo)</td>
                    <td className="px-4 py-2 text-center font-mono">{agingBuckets?.current?.count || 0}</td>
                    <td className="px-4 py-2 text-right font-mono font-semibold text-slate-800">{formatRupiah(agingBuckets?.current?.totalAmount)}</td>
                    <td className="px-4 py-2 text-center font-bold text-slate-700">{agingBuckets?.current?.percentage || 0}%</td>
                    <td className="px-4 py-2 text-emerald-700 font-medium">Tagihan periode berjalan</td>
                  </tr>
                  <tr className="hover:bg-slate-50/50">
                    <td className="px-4 py-2 text-center text-slate-400">2</td>
                    <td className="px-4 py-2 font-medium text-amber-900">Tunggakan 1 – 30 Hari</td>
                    <td className="px-4 py-2 text-center font-mono text-amber-800 font-semibold">{agingBuckets?.days1_30?.count || 0}</td>
                    <td className="px-4 py-2 text-right font-mono font-semibold text-amber-800">{formatRupiah(agingBuckets?.days1_30?.totalAmount)}</td>
                    <td className="px-4 py-2 text-center font-bold text-amber-800">{agingBuckets?.days1_30?.percentage || 0}%</td>
                    <td className="px-4 py-2 text-amber-800 font-medium">Peringatan awal / kirim pesan WhatsApp</td>
                  </tr>
                  <tr className="hover:bg-slate-50/50">
                    <td className="px-4 py-2 text-center text-slate-400">3</td>
                    <td className="px-4 py-2 font-medium text-orange-900">Tunggakan 31 – 60 Hari</td>
                    <td className="px-4 py-2 text-center font-mono text-orange-800 font-semibold">{agingBuckets?.days31_60?.count || 0}</td>
                    <td className="px-4 py-2 text-right font-mono font-semibold text-orange-800">{formatRupiah(agingBuckets?.days31_60?.totalAmount)}</td>
                    <td className="px-4 py-2 text-center font-bold text-orange-800">{agingBuckets?.days31_60?.percentage || 0}%</td>
                    <td className="px-4 py-2 text-orange-800 font-medium">Isolir sambungan PPPoE</td>
                  </tr>
                  <tr className="hover:bg-slate-50/50">
                    <td className="px-4 py-2 text-center text-slate-400">4</td>
                    <td className="px-4 py-2 font-bold text-rose-900">Tunggakan &gt; 60 Hari (Macet)</td>
                    <td className="px-4 py-2 text-center font-mono text-rose-800 font-bold">{agingBuckets?.daysOver60?.count || 0}</td>
                    <td className="px-4 py-2 text-right font-mono font-bold text-rose-800">{formatRupiah(agingBuckets?.daysOver60?.totalAmount)}</td>
                    <td className="px-4 py-2 text-center font-bold text-rose-700">{agingBuckets?.daysOver60?.percentage || 0}%</td>
                    <td className="px-4 py-2 text-rose-700 font-bold">Kunjungan penagihan / penarikan modem ONT</td>
                  </tr>
                </tbody>
                <tfoot>
                  <tr className="bg-slate-50 font-bold text-slate-900">
                    <td colSpan={2} className="px-4 py-2.5 text-center">TOTAL PIUTANG MENUNGGAK</td>
                    <td className="px-4 py-2.5 text-center font-mono">{agingData?.totalUnpaidCount || 0} Tagihan</td>
                    <td className="px-4 py-2.5 text-right font-mono text-rose-700">{formatRupiah(agingData?.grandTotalOutstanding || summary.totalRemainingInvoiced)}</td>
                    <td className="px-4 py-2.5 text-center">100%</td>
                    <td className="px-4 py-2.5 text-slate-500 font-normal text-[11px]">Posisi s/d hari ini</td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Optional Collapsible: Rincian Pelanggan Menunggak */}
            {showDebtorDetails && (
              <div className="border-t border-slate-200 p-4 bg-slate-50/60 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-800">
                    Daftar Pelanggan Menunggak ({agingData?.invoices?.length || 0} Tagihan)
                  </h3>
                  <button
                    onClick={handleExportAging}
                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-slate-200 text-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
                    <span>Ekspor CSV Piutang</span>
                  </button>
                </div>

                <div className="overflow-x-auto bg-white rounded-xl border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100/80 text-slate-700 font-bold border-b border-slate-200">
                      <tr>
                        <th className="px-3.5 py-2">Pelanggan</th>
                        <th className="px-3 py-2">Paket</th>
                        <th className="px-3 py-2 text-center">Jatuh Tempo</th>
                        <th className="px-3 py-2 text-center">Keterlambatan</th>
                        <th className="px-3 py-2 text-right">Sisa Tagihan</th>
                        <th className="px-3 py-2 text-center">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(!agingData?.invoices || agingData.invoices.length === 0) ? (
                        <tr>
                          <td colSpan={6} className="text-center py-4 text-slate-400">
                            Tidak ada invoice yang menunggak
                          </td>
                        </tr>
                      ) : (
                        agingData.invoices.map((inv: any) => (
                          <tr key={inv.id} className="hover:bg-slate-50/50">
                            <td className="px-3.5 py-2">
                              <div className="font-bold text-slate-900">{inv.customerName}</div>
                              <div className="text-[10px] text-slate-400 font-mono">{inv.customerNumber} • {inv.invoiceNumber}</div>
                            </td>
                            <td className="px-3 py-2 text-slate-700">{inv.packageName}</td>
                            <td className="px-3 py-2 text-center font-mono">{formatDateIndo(inv.dueDate)}</td>
                            <td className="px-3 py-2 text-center">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                  inv.daysOverdue > 60
                                    ? 'bg-rose-100 text-rose-800'
                                    : inv.daysOverdue > 30
                                    ? 'bg-orange-100 text-orange-800'
                                    : inv.daysOverdue > 0
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-emerald-100 text-emerald-800'
                                }`}
                              >
                                {inv.daysOverdue === 0 ? 'Lancar' : `${inv.daysOverdue} Hari`}
                              </span>
                            </td>
                            <td className="px-3 py-2 text-right font-mono font-bold text-slate-900">{formatRupiah(inv.remainingAmount)}</td>
                            <td className="px-3 py-2 text-center">
                              <button
                                onClick={() => handleSendWhatsAppReminder(inv)}
                                className="inline-flex items-center gap-1 px-2 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 rounded text-[11px] font-semibold transition-colors cursor-pointer"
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
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: REKAP KASIR & BUKU KAS                                             */}
      {/* ========================================================================= */}
      {activeTab === 'cashier' && (
        <div className="space-y-5">
          {/* Top Cashier Totals */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-xs">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Total Uang Kas Fisik (Tunai)
              </span>
              <div className="text-xl font-extrabold text-emerald-700 mt-1">
                {formatRupiah(cashierData?.summary?.grandTotalCash)}
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Wajib diserahterimakan pada tutup shift
              </p>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-xs">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Total Penerimaan Non-Tunai (Bank / QRIS)
              </span>
              <div className="text-xl font-extrabold text-sky-700 mt-1">
                {formatRupiah(cashierData?.summary?.grandTotalNonCash)}
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Telah masuk mutasi rekening ISP
              </p>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-xs">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Total Penerimaan Keseluruhan
              </span>
              <div className="text-xl font-extrabold text-slate-900 mt-1">
                {formatRupiah(cashierData?.summary?.grandTotalAll)}
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {cashierData?.summary?.totalTransactions || 0} total transaksi selesai diverifikasi
              </p>
            </div>
          </div>

          {/* Cashier Performance Table */}
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 className="text-xs font-bold text-slate-900">Rekapitulasi Penerimaan per Kasir / Petugas</h2>
                <p className="text-[11px] text-slate-500">
                  Rincian setoran kas fisik dan transfer yang diverifikasi oleh masing-masing kasir
                </p>
              </div>
              <span className="text-xs text-slate-500 font-mono">
                {cashierData?.cashiers?.length || 0} Petugas
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="bg-slate-50 border-b border-slate-100 text-slate-600 font-bold text-[11px]">
                  <tr>
                    <th className="px-4 py-2">Petugas Kasir</th>
                    <th className="px-4 py-2 text-center">Jumlah Trx</th>
                    <th className="px-4 py-2 text-right">Uang Tunai (Cash)</th>
                    <th className="px-4 py-2 text-right">Transfer / Bank</th>
                    <th className="px-4 py-2 text-right">QRIS</th>
                    <th className="px-4 py-2 text-right font-extrabold text-slate-900">Total Diterima</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(!cashierData?.cashiers || cashierData.cashiers.length === 0) ? (
                    <tr>
                      <td colSpan={6} className="text-center py-5 text-slate-400">
                        Tidak ada aktivitas kasir pada periode ini
                      </td>
                    </tr>
                  ) : (
                    cashierData.cashiers.map((c: any, idx: number) => (
                      <tr key={idx} className="hover:bg-slate-50/50">
                        <td className="px-4 py-2">
                          <div className="font-bold text-slate-900">{c.cashierName}</div>
                          <div className="text-[10px] text-slate-400 font-mono">{c.email}</div>
                        </td>
                        <td className="px-4 py-2 text-center font-mono font-semibold">
                          {c.transactionCount}
                        </td>
                        <td className="px-4 py-2 text-right font-mono font-medium text-emerald-700">
                          {formatRupiah(c.cashAmount)}
                        </td>
                        <td className="px-4 py-2 text-right font-mono font-medium text-sky-700">
                          {formatRupiah(c.transferAmount)}
                        </td>
                        <td className="px-4 py-2 text-right font-mono font-medium text-indigo-700">
                          {formatRupiah(c.qrisAmount)}
                        </td>
                        <td className="px-4 py-2 text-right font-mono font-extrabold text-slate-900">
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
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 className="text-xs font-bold text-slate-900">Buku Kas Harian (Daily Cashbook Log)</h2>
                <p className="text-[11px] text-slate-500">
                  Laporan rekap harian untuk keperluan pencocokan fisik brankas / laci kasir
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="bg-slate-50 border-b border-slate-100 text-slate-600 font-bold text-[11px]">
                  <tr>
                    <th className="px-4 py-2">Tanggal Buku</th>
                    <th className="px-4 py-2">Petugas yang Bertugas</th>
                    <th className="px-4 py-2 text-center">Volume Trx</th>
                    <th className="px-4 py-2 text-right">Kas Tunai Masuk</th>
                    <th className="px-4 py-2 text-right">Bank / Digital</th>
                    <th className="px-4 py-2 text-right font-extrabold text-slate-900">Total Harian</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(!cashierData?.dailyCashbook || cashierData.dailyCashbook.length === 0) ? (
                    <tr>
                      <td colSpan={6} className="text-center py-5 text-slate-400">
                        Belum ada pencatatan buku kas harian
                      </td>
                    </tr>
                  ) : (
                    cashierData.dailyCashbook.map((b: any, idx: number) => (
                      <tr key={idx} className="hover:bg-slate-50/50">
                        <td className="px-4 py-2 font-medium text-slate-800">
                          {formatDateIndo(b.date)}
                        </td>
                        <td className="px-4 py-2">
                          <span className="text-slate-600">
                            {b.cashiersInvolved.join(', ') || '-'}
                          </span>
                        </td>
                        <td className="px-4 py-2 text-center font-mono">
                          {b.transactionCount}
                        </td>
                        <td className="px-4 py-2 text-right font-mono text-emerald-700">
                          {formatRupiah(b.cashTotal)}
                        </td>
                        <td className="px-4 py-2 text-right font-mono text-sky-700">
                          {formatRupiah(b.nonCashTotal)}
                        </td>
                        <td className="px-4 py-2 text-right font-mono font-bold text-slate-900">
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
