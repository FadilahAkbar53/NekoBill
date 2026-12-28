import React from 'react';
import { createPortal } from 'react-dom';
import { Printer, X, TrendingUp } from 'lucide-react';
import { formatRupiah } from '../../lib/format';

interface FinancialReportPrintModalProps {
  reportData: any;
  agingData: any;
  cashierData: any;
  regionalData?: any;
  regionId?: string;
  regionName?: string;
  billingPeriod?: string;
  tenant: any;
  staffUser: any;
  startDate: string;
  endDate: string;
  onClose: () => void;
}

function getTenantMonogram(name?: string): string {
  if (!name) return 'NB';
  const cleaned = name.replace(/\b(PT|CV|UD|PD|TBK)\b\.?/gi, '').trim();
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return (cleaned || name).slice(0, 2).toUpperCase();
}

function formatFullDateIndo(date: string | Date | null | undefined): string {
  if (!date) return '-';
  const d = new Date(date);
  if (isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });
}

function formatMonthLabelIndo(billingPeriod?: string): string {
  if (!billingPeriod || !/^\d{4}-\d{2}$/.test(billingPeriod)) return '';
  const [y, m] = billingPeriod.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('id-ID', {
    month: 'long',
    year: 'numeric'
  });
}

function formatPrintedTimestampWib(date: Date): string {
  const datePart = date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });
  const timePart = date
    .toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    })
    .replace(':', '.');
  return `${datePart}, ${timePart} WIB`;
}

function formatNumberId(value: number | null | undefined): string {
  const num = Number(value || 0);
  if (isNaN(num)) return '0';
  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(num);
}

export const FinancialReportPrintModal: React.FC<FinancialReportPrintModalProps> = ({
  reportData,
  agingData,
  cashierData,
  regionalData,
  regionId = 'ALL',
  regionName = 'Semua Wilayah (Global)',
  billingPeriod,
  tenant,
  staffUser,
  startDate,
  endDate,
  onClose
}) => {
  if (!reportData) return null;

  const summary = reportData.summary || {};
  const methods = reportData.paymentMethodsBreakdown || [];
  const packages = reportData.packagesBreakdown || [];
  const cashiers = cashierData?.cashiers || [];
  const cashierSummary = cashierData?.summary || {};
  const agingBuckets = agingData?.buckets || {};
  const regionalSummary = regionalData?.regionalSummary || [];
  const regionalCustomers = regionalData?.customers || [];
  const regionalTotals = regionalData?.totals || {};

  const totalRevenue = Number(summary.totalRevenue || 0);
  const totalTransactions = Number(summary.totalTransactions || 0);
  const totalPkgTx = packages.reduce((acc: number, pkg: any) => acc + Number(pkg.count || 0), 0);
  const totalPkgAmount = packages.reduce((acc: number, pkg: any) => acc + Number(pkg.totalAmount || 0), 0);
  const totalOutstanding = Number(agingData?.grandTotalOutstanding ?? 0);
  const totalUnpaidCount = Number(agingData?.totalUnpaidCount ?? 0);

  const printedAt = new Date();
  const monogram = getTenantMonogram(tenant?.name);
  const monthLabel = formatMonthLabelIndo(billingPeriod);

  const agingRows = [
    { no: 1, label: 'Belum jatuh tempo', bucket: agingBuckets?.current },
    { no: 2, label: 'Lewat jatuh tempo 1–30 hari', bucket: agingBuckets?.days1_30 },
    { no: 3, label: 'Lewat jatuh tempo 31–60 hari', bucket: agingBuckets?.days31_60 },
    { no: 4, label: 'Lewat jatuh tempo lebih dari 60 hari', bucket: agingBuckets?.daysOver60 }
  ];

  const handlePrint = () => {
    window.print();
  };

  return createPortal(
    <div className="print-modal-root fixed inset-0 z-[9999] bg-black/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
      {/* Modal Container */}
      <div className="print-modal-shell bg-[#1D1D1D] border border-neutral-800 rounded-2xl max-w-4xl w-full shadow-2xl flex flex-col max-h-[92vh] overflow-hidden">
        {/* Top Action Bar (Screen Only, Hidden on Print) */}
        <div className="no-print p-3.5 sm:p-4 bg-[#181818] text-white flex items-center justify-between border-b border-neutral-800 flex-shrink-0 gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <TrendingUp className="h-5 w-5 text-[#FC4C13] flex-shrink-0" />
            <h2 className="text-sm sm:text-base font-bold text-white truncate">
              Pratinjau Cetak Laporan Keuangan — {regionName}
            </h2>
          </div>
          <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
            <button
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 sm:gap-2 px-3.5 sm:px-4 py-2 bg-[#FC4C13] hover:bg-[#e0400d] text-white text-xs sm:text-sm font-semibold rounded-xl shadow-md transition-all cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              <span>Cetak / Simpan PDF</span>
            </button>
            <button
              onClick={onClose}
              title="Tutup"
              className="p-2 text-neutral-400 hover:text-white rounded-xl hover:bg-[#2A2A2A] transition-colors cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Printable Document Preview Area */}
        <div className="print-modal-scroll p-3 sm:p-8 overflow-y-auto bg-[#121212]">
          <div
            id="printable-document"
            className="mx-auto w-full max-w-[210mm] bg-white text-slate-900 p-6 sm:p-10 print:p-0 shadow-md rounded-lg text-[11px] leading-relaxed"
            style={{ boxSizing: 'border-box', colorScheme: 'light' }}
          >
            {/* Kop Surat Header */}
            <div className="flex flex-col sm:flex-row print:flex-row sm:items-start print:items-start justify-between border-b-[1.5px] border-slate-900 pb-4 mb-5 gap-3">
              <div className="flex items-center gap-3.5">
                {tenant?.logoUrl ? (
                  <img
                    src={tenant.logoUrl}
                    alt={tenant?.name || 'Logo ISP'}
                    className="h-11 w-11 object-contain rounded border border-slate-200 bg-white flex-shrink-0"
                  />
                ) : (
                  <div className="h-11 w-11 rounded bg-[#1E293B] flex items-center justify-center text-white font-bold text-sm tracking-wide flex-shrink-0">
                    {monogram}
                  </div>
                )}
                <div>
                  <h1 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight leading-snug">
                    {tenant?.name || 'Penyedia Layanan Internet FTTH'}
                  </h1>
                  <p className="text-[11px] text-slate-500 leading-snug mt-0.5">{tenant?.address || '-'}</p>
                  <p className="text-[11px] text-slate-500 leading-snug">
                    Telp/WA {tenant?.phone || '-'} · {tenant?.email || '-'}
                  </p>
                </div>
              </div>

              <div className="sm:text-right print:text-right flex-shrink-0">
                <div className="text-[11px] font-medium text-slate-600">Laporan Keuangan</div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Dicetak: {formatPrintedTimestampWib(printedAt)}
                </div>
              </div>
            </div>

            {/* Judul Laporan & Periode */}
            <div className="text-center mb-6">
              <h2 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">
                Rekapitulasi Arus Kas dan Kinerja Keuangan
              </h2>
              <p className="text-[11px] text-slate-500 mt-1">
                {monthLabel ? `Periode ${monthLabel}` : `Periode ${formatFullDateIndo(startDate)} s.d. ${formatFullDateIndo(endDate)}`}{' '}
                · Cakupan: <strong className="text-slate-700">{regionName}</strong>
              </p>
            </div>

            {/* 1. RINGKASAN EKSEKUTIF */}
            <div className="mb-5 break-inside-avoid">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-800 mb-1.5">
                1. RINGKASAN EKSEKUTIF
              </h3>
              <table className="w-full border-collapse border-t border-b border-slate-400 text-[11px] bg-white">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 border-b border-slate-300">
                    <th className="py-1.5 px-2.5 text-left font-semibold">Indikator</th>
                    <th className="py-1.5 px-2.5 text-right font-semibold w-36">Nilai</th>
                    <th className="py-1.5 px-2.5 text-left font-semibold w-52 sm:w-64">Keterangan</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-slate-200">
                  <tr>
                    <td className="py-1.5 px-2.5 text-slate-800">Total penerimaan kas</td>
                    <td className="py-1.5 px-2.5 text-right font-medium text-slate-900 tabular-nums">
                      {formatRupiah(totalRevenue)}
                    </td>
                    <td className="py-1.5 px-2.5 text-slate-600">{totalTransactions} transaksi lunas</td>
                  </tr>
                  <tr>
                    <td className="py-1.5 px-2.5 text-slate-800">Total tagihan diterbitkan</td>
                    <td className="py-1.5 px-2.5 text-right font-medium text-slate-900 tabular-nums">
                      {formatRupiah(regionalTotals.totalBilled ?? summary.totalInvoiced)}
                    </td>
                    <td className="py-1.5 px-2.5 text-slate-600">
                      {summary.totalInvoicesCount || 0} lembar tagihan
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1.5 px-2.5 text-slate-800">Saldo piutang berjalan</td>
                    <td className="py-1.5 px-2.5 text-right font-medium text-slate-900 tabular-nums">
                      {formatRupiah(regionalTotals.totalRemaining ?? summary.totalRemainingInvoiced)}
                    </td>
                    <td className="py-1.5 px-2.5 text-slate-600">
                      {regionalTotals.unpaidCount ?? summary.totalUnpaidInvoicesCount ?? 0} tagihan belum lunas
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1.5 px-2.5 text-slate-800">Tingkat penagihan</td>
                    <td className="py-1.5 px-2.5 text-right font-medium text-slate-900 tabular-nums">
                      {regionalTotals.collectionRate ?? summary.collectionRate ?? 0}%
                    </td>
                    <td className="py-1.5 px-2.5 text-slate-600">
                      {regionalTotals.paidCount ?? summary.totalPaidInvoicesCount ?? 0} dari{' '}
                      {regionalTotals.totalCustomers ?? summary.totalInvoicesCount ?? 0} pelanggan sudah bayar
                    </td>
                  </tr>
                  {Number(summary.totalVoidedCount || 0) > 0 && (
                    <tr>
                      <td className="py-1.5 px-2.5 text-rose-700">Pembayaran dibatalkan (VOID)</td>
                      <td className="py-1.5 px-2.5 text-right font-medium text-rose-700 tabular-nums">
                        {formatRupiah(summary.totalVoidedAmount)}
                      </td>
                      <td className="py-1.5 px-2.5 text-slate-600">
                        {summary.totalVoidedCount} transaksi dibatalkan
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* 2. RINGKASAN PER WILAYAH (GLOBAL) ATAU DAFTAR STATUS PELANGGAN (WILAYAH TERPILIH) */}
            {regionId === 'ALL' ? (
              <div className="mb-5 break-inside-avoid">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-800 mb-1.5">
                  2. REKAPITULASI PER WILAYAH LAYANAN
                </h3>
                <table className="w-full border-collapse border-t border-b border-slate-400 text-[11px] bg-white">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700 border-b border-slate-300">
                      <th className="py-1.5 px-2.5 text-center font-semibold w-10">No</th>
                      <th className="py-1.5 px-2.5 text-left font-semibold">Wilayah</th>
                      <th className="py-1.5 px-2.5 text-right font-semibold w-16">Plg</th>
                      <th className="py-1.5 px-2.5 text-right font-semibold w-20">Lunas</th>
                      <th className="py-1.5 px-2.5 text-right font-semibold w-20">Belum</th>
                      <th className="py-1.5 px-2.5 text-right font-semibold w-28">Tagihan (Rp)</th>
                      <th className="py-1.5 px-2.5 text-right font-semibold w-28">Piutang (Rp)</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-slate-200">
                    {regionalSummary.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-3 px-2.5 text-center italic text-slate-500">
                          Belum ada data wilayah.
                        </td>
                      </tr>
                    ) : (
                      regionalSummary.map((r: any, idx: number) => (
                        <tr key={r.regionId}>
                          <td className="py-1.5 px-2.5 text-center text-slate-600 tabular-nums">{idx + 1}</td>
                          <td className="py-1.5 px-2.5 text-slate-800">{r.regionName}</td>
                          <td className="py-1.5 px-2.5 text-right text-slate-700 tabular-nums">{r.totalCustomers}</td>
                          <td className="py-1.5 px-2.5 text-right text-slate-800 tabular-nums">{r.paidCount}</td>
                          <td className="py-1.5 px-2.5 text-right text-slate-800 tabular-nums">
                            {(r.unpaidCount || 0) + (r.noInvoiceCount || 0)}
                          </td>
                          <td className="py-1.5 px-2.5 text-right text-slate-900 tabular-nums">
                            {formatNumberId(r.totalBilled)}
                          </td>
                          <td className="py-1.5 px-2.5 text-right text-slate-900 tabular-nums">
                            {formatNumberId(r.totalRemaining)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                  {regionalSummary.length > 0 && (
                    <tfoot>
                      <tr className="border-t border-slate-300 font-semibold text-slate-900 bg-white">
                        <td className="py-1.5 px-2.5"></td>
                        <td className="py-1.5 px-2.5 text-left">Total Global</td>
                        <td className="py-1.5 px-2.5 text-right tabular-nums">{regionalTotals.totalCustomers || 0}</td>
                        <td className="py-1.5 px-2.5 text-right tabular-nums">{regionalTotals.paidCount || 0}</td>
                        <td className="py-1.5 px-2.5 text-right tabular-nums">
                          {(regionalTotals.unpaidCount || 0) + (regionalTotals.noInvoiceCount || 0)}
                        </td>
                        <td className="py-1.5 px-2.5 text-right tabular-nums">
                          {formatNumberId(regionalTotals.totalBilled)}
                        </td>
                        <td className="py-1.5 px-2.5 text-right tabular-nums">
                          {formatNumberId(regionalTotals.totalRemaining)}
                        </td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            ) : (
              <div className="mb-5">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-800 mb-1.5">
                  2. STATUS PEMBAYARAN PELANGGAN ({regionName.toUpperCase()})
                </h3>
                <table className="w-full border-collapse border-t border-b border-slate-400 text-[11px] bg-white">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700 border-b border-slate-300">
                      <th className="py-1.5 px-2.5 text-center font-semibold w-10">No</th>
                      <th className="py-1.5 px-2.5 text-left font-semibold">Nama Pelanggan</th>
                      <th className="py-1.5 px-2.5 text-left font-semibold">Paket</th>
                      <th className="py-1.5 px-2.5 text-right font-semibold w-28">Tagihan (Rp)</th>
                      <th className="py-1.5 px-2.5 text-left font-semibold w-36">Status Pembayaran</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-slate-200">
                    {regionalCustomers.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-3 px-2.5 text-center italic text-slate-500">
                          Tidak ada pelanggan pada wilayah ini.
                        </td>
                      </tr>
                    ) : (
                      regionalCustomers.map((c: any, idx: number) => (
                        <tr key={c.customerId}>
                          <td className="py-1.5 px-2.5 text-center text-slate-600 tabular-nums">{idx + 1}</td>
                          <td className="py-1.5 px-2.5 text-slate-800">
                            {c.fullName} <span className="text-slate-500">({c.customerNumber})</span>
                          </td>
                          <td className="py-1.5 px-2.5 text-slate-700">{c.packageName}</td>
                          <td className="py-1.5 px-2.5 text-right text-slate-900 tabular-nums">
                            {formatNumberId(c.totalAmount)}
                          </td>
                          <td className="py-1.5 px-2.5 text-slate-800">
                            {c.isPaid
                              ? 'Sudah Bayar'
                              : c.paymentState === 'OVERDUE'
                              ? 'Jatuh Tempo'
                              : c.paymentState === 'PARTIAL'
                              ? 'Sebagian'
                              : c.paymentState === 'NO_INVOICE'
                              ? 'Tagihan Belum Terbit'
                              : 'Belum Bayar'}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* 3. PENERIMAAN BERDASARKAN METODE PEMBAYARAN */}
            <div className="mb-5 break-inside-avoid">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-800 mb-1.5">
                3. PENERIMAAN BERDASARKAN METODE PEMBAYARAN
              </h3>
              <table className="w-full border-collapse border-t border-b border-slate-400 text-[11px] bg-white">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 border-b border-slate-300">
                    <th className="py-1.5 px-2.5 text-center font-semibold w-10">No</th>
                    <th className="py-1.5 px-2.5 text-left font-semibold">Metode Pembayaran</th>
                    <th className="py-1.5 px-2.5 text-right font-semibold w-28">Jml. Transaksi</th>
                    <th className="py-1.5 px-2.5 text-right font-semibold w-32">Nominal (Rp)</th>
                    <th className="py-1.5 px-2.5 text-right font-semibold w-16">Porsi</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-slate-200">
                  {methods.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-3 px-2.5 text-center italic text-slate-500">
                        Tidak ada transaksi pembayaran pada periode ini.
                      </td>
                    </tr>
                  ) : (
                    methods.map((m: any, idx: number) => (
                      <tr key={idx}>
                        <td className="py-1.5 px-2.5 text-center text-slate-600 tabular-nums">{idx + 1}</td>
                        <td className="py-1.5 px-2.5 text-slate-800">{m.name}</td>
                        <td className="py-1.5 px-2.5 text-right text-slate-700 tabular-nums">{m.count}</td>
                        <td className="py-1.5 px-2.5 text-right text-slate-900 tabular-nums">
                          {formatNumberId(m.totalAmount)}
                        </td>
                        <td className="py-1.5 px-2.5 text-right text-slate-700 tabular-nums">{m.percentage}%</td>
                      </tr>
                    ))
                  )}
                </tbody>
                <tfoot>
                  <tr className="border-t border-slate-300 font-semibold text-slate-900 bg-white">
                    <td className="py-1.5 px-2.5"></td>
                    <td className="py-1.5 px-2.5 text-left">Total Penerimaan</td>
                    <td className="py-1.5 px-2.5 text-right tabular-nums">{totalTransactions}</td>
                    <td className="py-1.5 px-2.5 text-right tabular-nums">{formatNumberId(totalRevenue)}</td>
                    <td className="py-1.5 px-2.5 text-right tabular-nums">{totalRevenue > 0 ? '100%' : '-'}</td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* 4. PENERIMAAN BERDASARKAN PAKET & KASIR */}
            <div className="mb-5 break-inside-avoid">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-800 mb-1.5">
                4. PENERIMAAN BERDASARKAN PAKET LAYANAN
              </h3>
              <table className="w-full border-collapse border-t border-b border-slate-400 text-[11px] bg-white">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 border-b border-slate-300">
                    <th className="py-1.5 px-2.5 text-center font-semibold w-10">No</th>
                    <th className="py-1.5 px-2.5 text-left font-semibold">Paket Layanan</th>
                    <th className="py-1.5 px-2.5 text-right font-semibold w-28">Jml. Transaksi</th>
                    <th className="py-1.5 px-2.5 text-right font-semibold w-32">Nominal (Rp)</th>
                    <th className="py-1.5 px-2.5 text-right font-semibold w-16">Porsi</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-slate-200">
                  {packages.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-3 px-2.5 text-center italic text-slate-500">
                        Tidak ada transaksi pada periode ini.
                      </td>
                    </tr>
                  ) : (
                    packages.map((pkg: any, idx: number) => (
                      <tr key={idx}>
                        <td className="py-1.5 px-2.5 text-center text-slate-600 tabular-nums">{idx + 1}</td>
                        <td className="py-1.5 px-2.5 text-slate-800">{pkg.packageName}</td>
                        <td className="py-1.5 px-2.5 text-right text-slate-700 tabular-nums">{pkg.count}</td>
                        <td className="py-1.5 px-2.5 text-right text-slate-900 tabular-nums">
                          {formatNumberId(pkg.totalAmount)}
                        </td>
                        <td className="py-1.5 px-2.5 text-right text-slate-700 tabular-nums">{pkg.percentage}%</td>
                      </tr>
                    ))
                  )}
                </tbody>
                {packages.length > 0 && (
                  <tfoot>
                    <tr className="border-t border-slate-300 font-semibold text-slate-900 bg-white">
                      <td className="py-1.5 px-2.5"></td>
                      <td className="py-1.5 px-2.5 text-left">Total Penerimaan</td>
                      <td className="py-1.5 px-2.5 text-right tabular-nums">{totalPkgTx}</td>
                      <td className="py-1.5 px-2.5 text-right tabular-nums">{formatNumberId(totalPkgAmount)}</td>
                      <td className="py-1.5 px-2.5 text-right tabular-nums">{totalPkgAmount > 0 ? '100%' : '-'}</td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>

            {/* 5. REKAPITULASI PENERIMAAN PER PETUGAS KASIR */}
            <div className="mb-5 break-inside-avoid">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-800 mb-1.5">
                5. REKAPITULASI PENERIMAAN PER PETUGAS KASIR
              </h3>
              <table className="w-full border-collapse border-t border-b border-slate-400 text-[11px] bg-white">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 border-b border-slate-300">
                    <th className="py-1.5 px-2.5 text-center font-semibold w-10">No</th>
                    <th className="py-1.5 px-2.5 text-left font-semibold">Petugas Kasir</th>
                    <th className="py-1.5 px-2.5 text-right font-semibold w-28">Jml. Transaksi</th>
                    <th className="py-1.5 px-2.5 text-right font-semibold w-28">Tunai (Rp)</th>
                    <th className="py-1.5 px-2.5 text-right font-semibold w-28">Non-Tunai (Rp)</th>
                    <th className="py-1.5 px-2.5 text-right font-semibold w-28">Total (Rp)</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-slate-200">
                  {cashiers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-3 px-2.5 text-center italic text-slate-500">
                        Tidak ada transaksi kasir pada periode ini.
                      </td>
                    </tr>
                  ) : (
                    cashiers.map((c: any, idx: number) => {
                      const nonCashAmount =
                        Number(c.transferAmount || 0) + Number(c.qrisAmount || 0) + Number(c.otherAmount || 0);
                      return (
                        <tr key={idx}>
                          <td className="py-1.5 px-2.5 text-center text-slate-600 tabular-nums">{idx + 1}</td>
                          <td className="py-1.5 px-2.5 text-slate-800">{c.cashierName}</td>
                          <td className="py-1.5 px-2.5 text-right text-slate-700 tabular-nums">{c.transactionCount}</td>
                          <td className="py-1.5 px-2.5 text-right text-slate-800 tabular-nums">
                            {formatNumberId(c.cashAmount)}
                          </td>
                          <td className="py-1.5 px-2.5 text-right text-slate-800 tabular-nums">
                            {formatNumberId(nonCashAmount)}
                          </td>
                          <td className="py-1.5 px-2.5 text-right font-medium text-slate-900 tabular-nums">
                            {formatNumberId(c.totalAmount)}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
                {cashiers.length > 0 && (
                  <tfoot>
                    <tr className="border-t border-slate-300 font-semibold text-slate-900 bg-white">
                      <td className="py-1.5 px-2.5"></td>
                      <td className="py-1.5 px-2.5 text-left">Total Kasir</td>
                      <td className="py-1.5 px-2.5 text-right tabular-nums">
                        {cashierSummary.totalTransactions || 0}
                      </td>
                      <td className="py-1.5 px-2.5 text-right tabular-nums">
                        {formatNumberId(cashierSummary.grandTotalCash)}
                      </td>
                      <td className="py-1.5 px-2.5 text-right tabular-nums">
                        {formatNumberId(cashierSummary.grandTotalNonCash)}
                      </td>
                      <td className="py-1.5 px-2.5 text-right tabular-nums">
                        {formatNumberId(cashierSummary.grandTotalAll)}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>

            {/* 6. ANALISIS UMUR PIUTANG */}
            <div className="mb-7 print:mb-6 break-inside-avoid">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-800 mb-1.5">
                6. ANALISIS UMUR PIUTANG
              </h3>
              <table className="w-full border-collapse border-t border-b border-slate-400 text-[11px] bg-white">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 border-b border-slate-300">
                    <th className="py-1.5 px-2.5 text-center font-semibold w-10">No</th>
                    <th className="py-1.5 px-2.5 text-left font-semibold">Kategori Umur</th>
                    <th className="py-1.5 px-2.5 text-right font-semibold w-28">Jml. Tagihan</th>
                    <th className="py-1.5 px-2.5 text-right font-semibold w-32">Nominal Piutang (Rp)</th>
                    <th className="py-1.5 px-2.5 text-right font-semibold w-16">Porsi</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-slate-200">
                  {agingRows.map((row) => (
                    <tr key={row.no}>
                      <td className="py-1.5 px-2.5 text-center text-slate-600 tabular-nums">{row.no}</td>
                      <td className="py-1.5 px-2.5 text-slate-800">{row.label}</td>
                      <td className="py-1.5 px-2.5 text-right text-slate-700 tabular-nums">
                        {row.bucket?.count || 0}
                      </td>
                      <td className="py-1.5 px-2.5 text-right text-slate-900 tabular-nums">
                        {formatNumberId(row.bucket?.totalAmount)}
                      </td>
                      <td className="py-1.5 px-2.5 text-right text-slate-700 tabular-nums">
                        {row.bucket?.percentage || 0}%
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-slate-300 font-semibold text-slate-900 bg-white">
                    <td className="py-1.5 px-2.5"></td>
                    <td className="py-1.5 px-2.5 text-left">Total Piutang</td>
                    <td className="py-1.5 px-2.5 text-right tabular-nums">{totalUnpaidCount}</td>
                    <td className="py-1.5 px-2.5 text-right tabular-nums">{formatNumberId(totalOutstanding)}</td>
                    <td className="py-1.5 px-2.5 text-right tabular-nums">
                      {totalOutstanding > 0 ? '100%' : '0%'}
                    </td>
                  </tr>
                </tfoot>
              </table>
              <p className="text-[10px] text-slate-500 mt-1.5">Posisi piutang per tanggal cetak.</p>
            </div>

            {/* Signature & Sign-Off Section */}
            <div className="grid grid-cols-2 gap-12 sm:gap-20 pt-2 text-center text-[11px] break-inside-avoid">
              <div>
                <p className="text-slate-600">Dibuat oleh,</p>
                <div className="mt-10 sm:mt-12 print:mt-10 pt-1.5 border-t border-slate-800 w-44 sm:w-52 mx-auto font-semibold text-slate-900">
                  {staffUser?.fullName || 'Admin Keuangan'}
                </div>
                <p className="text-[10px] text-slate-500 mt-0.5">Admin Keuangan</p>
              </div>

              <div>
                <p className="text-slate-600">Disetujui oleh,</p>
                <div className="mt-10 sm:mt-12 print:mt-10 pt-1.5 border-t border-slate-800 w-44 sm:w-52 mx-auto font-semibold text-slate-900">
                  {tenant?.ownerName || 'Direktur'}
                </div>
                <p className="text-[10px] text-slate-500 mt-0.5">Direktur</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
