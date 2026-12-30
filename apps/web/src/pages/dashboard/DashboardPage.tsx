import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { Link } from 'react-router-dom';
import { StaffSubRole } from '@isp/shared';
import { useAuth } from '../../contexts/AuthContext';
import { buildInvoiceReminderMessage, buildWaUrl } from '../../lib/whatsappTemplates';
import {
  CreditCard,
  UserPlus,
  Receipt,
  CheckCircle2,
  Send
} from 'lucide-react';

export const DashboardPage: React.FC = () => {
  const { staffUser } = useAuth();
  const isTechnician =
    staffUser?.role === 'STAFF' && staffUser?.subRole === StaffSubRole.TECHNICIAN;

  const { data, isLoading } = useQuery({
    queryKey: ['dashboard-summary'],
    queryFn: async () => {
      const res = await api.get('/dashboard/summary');
      return res.data.data;
    }
  });

  const formatRupiah = (val: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0
    }).format(val || 0);
  };

  const sanitizeWhatsAppNumber = (phone: string) => {
    if (!phone) return '';
    let cleaned = phone.replace(/\D/g, '');
    if (cleaned.startsWith('0')) {
      cleaned = '62' + cleaned.slice(1);
    }
    return cleaned;
  };

  const getDueDateLabel = (dueDateStr: string) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const due = new Date(dueDateStr);
    due.setHours(0, 0, 0, 0);
    const diffTime = due.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays < 0) {
      return (
        <span className="inline-flex items-center gap-1.5 text-rose-700 dark:text-rose-300 bg-rose-100 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 px-2 py-0.5 rounded-md text-xs font-medium">
          <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />
          Lewat {Math.abs(diffDays)} hari
        </span>
      );
    } else if (diffDays === 0) {
      return (
        <span className="inline-flex items-center gap-1.5 text-amber-800 dark:text-amber-300 bg-amber-100 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 px-2 py-0.5 rounded-md text-xs font-medium">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
          Hari Ini
        </span>
      );
    } else if (diffDays <= 3) {
      return (
        <span className="inline-flex items-center gap-1.5 text-amber-800 dark:text-amber-300 bg-amber-100 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 px-2 py-0.5 rounded-md text-xs font-medium">
          {diffDays} hari lagi
        </span>
      );
    } else {
      return (
        <span className="text-neutral-600 dark:text-neutral-400 text-xs tabular-nums">
          {due.toLocaleDateString('id-ID')}
        </span>
      );
    }
  };

  const maxTrendAmount = Math.max(
    ...(data?.monthlyTrend?.map((m: any) => Math.max(m.billed || 0, m.paid || 0)) || [1000000])
  );

  return (
    <div className="space-y-6">
      {/* Clean Editorial Page Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-neutral-200 dark:border-neutral-800">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#FC4C13]">
            Ringkasan Operasional
          </p>
          <h2 className="text-2xl font-semibold tracking-tight text-neutral-950 dark:text-white mt-0.5">
            Keuangan & Performa Jaringan
          </h2>
          <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1">
            Arus kas bulanan, tagihan jatuh tempo, utilisasi port ODP, dan pipeline pelanggan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/customers/new"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-neutral-50 dark:hover:bg-neutral-200 text-neutral-950 border border-neutral-200 dark:border-neutral-300 rounded-lg text-xs font-semibold transition-colors shadow-xs"
          >
            <UserPlus className="h-3.5 w-3.5 text-neutral-950" />
            <span>Pendaftaran Baru</span>
          </Link>
          <Link
            to="/billing"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-neutral-50 dark:hover:bg-neutral-200 text-neutral-950 border border-neutral-200 dark:border-neutral-300 rounded-lg text-xs font-semibold transition-colors shadow-xs"
          >
            <Receipt className="h-3.5 w-3.5 text-neutral-950" />
            <span>Generate Tagihan</span>
          </Link>
          <Link
            to="/payments"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#FC4C13] hover:bg-[#e0400d] text-white rounded-lg text-xs font-medium transition-colors"
          >
            <CreditCard className="h-3.5 w-3.5" />
            <span>Catat Bayar</span>
          </Link>
        </div>
      </div>

      {/* Asymmetric Focal Summary: Financial Ledger (Left 7 cols) vs Customer Pulse (Right 5 cols) */}
      {!isTechnician && (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Primary Financial Focus */}
        <div className="lg:col-span-7 bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-800 rounded-xl grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-neutral-200 dark:divide-neutral-800">
          <div className="p-4 sm:p-6 flex flex-col justify-between">
            <div>
              <span className="text-md font-medium text-neutral-600 dark:text-neutral-400">Pendapatan Bulan Ini</span>
              <div className="text-2xl sm:text-3xl font-semibold tracking-tight text-neutral-950 dark:text-white mt-2 tabular-nums">
                {isLoading ? '...' : formatRupiah(data?.revenueThisMonth)}
              </div>
            </div>
            <div className="mt-5 pt-3 border-t border-neutral-200 dark:border-neutral-800 flex items-center justify-between text-xs">
              <span className="text-neutral-600 dark:text-neutral-400">Collection Rate</span>
              <span className="font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                {isLoading ? '...' : `${data?.collectionRate ?? 100}%`}
              </span>
            </div>
          </div>

          <div className="p-4 sm:p-6 flex flex-col justify-between">
            <div>
              <span className="text-md font-medium text-neutral-600 dark:text-neutral-400">Total Tunggakan</span>
              <div
                className={`text-2xl sm:text-3xl font-semibold tracking-tight mt-2 tabular-nums ${(data?.unpaidAmount || 0) > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-neutral-950 dark:text-white'
                  }`}
              >
                {isLoading ? '...' : formatRupiah(data?.unpaidAmount)}
              </div>
            </div>
            <div className="mt-5 pt-3 border-t border-neutral-200 dark:border-neutral-800 flex items-center justify-between text-xs">
              <span className="text-neutral-600 dark:text-neutral-400">Invoice Belum Lunas</span>
              <span className="font-semibold text-neutral-950 dark:text-white tabular-nums">
                {isLoading ? '...' : `${data?.unpaidInvoiceCount || 0} tagihan`}
              </span>
            </div>
          </div>
        </div>

        {/* Secondary Operational Summary */}
        <div className="lg:col-span-5 bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-800 rounded-xl grid grid-cols-2 divide-x divide-neutral-200 dark:divide-neutral-800">
          <div className="p-4 sm:p-6 flex flex-col justify-between">
            <div>
              <span className="text-md font-medium text-neutral-600 dark:text-neutral-400">Pelanggan Aktif</span>
              <div className="text-xl sm:text-2xl font-semibold tracking-tight text-neutral-950 dark:text-white mt-2 tabular-nums">
                {isLoading ? '...' : data?.activeCustomerCount || 0}
              </div>
              <div className="text-xs text-neutral-600 dark:text-neutral-400 mt-1 tabular-nums">
                ARPU {isLoading ? '...' : formatRupiah(data?.arpu)}
              </div>
            </div>
            <div className="mt-4 pt-3 border-t border-neutral-200 dark:border-neutral-800 text-xs text-neutral-600 dark:text-neutral-400 tabular-nums">
              MRR <span className="text-neutral-950 dark:text-white font-medium">{isLoading ? '...' : formatRupiah(data?.mrr)}</span>
            </div>
          </div>

          <div className="p-4 sm:p-6 flex flex-col justify-between">
            <div>
              <span className="text-md font-medium text-neutral-600 dark:text-neutral-400">Terisolir</span>
              <div
                className={`text-xl sm:text-2xl font-semibold tracking-tight mt-2 tabular-nums ${(data?.isolatedCustomerCount || 0) > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-neutral-950 dark:text-white'
                  }`}
              >
                {isLoading ? '...' : data?.isolatedCustomerCount || 0}
              </div>
              <div className="text-xs text-neutral-600 dark:text-neutral-400 mt-1">Layanan ditangguhkan</div>
            </div>
            <div className="mt-4 pt-3 border-t border-neutral-200 dark:border-neutral-800 text-xs">
              <Link to="/customers" className="font-medium text-neutral-950 dark:text-white hover:text-[#FC4C13] transition-colors">
                Lihat Pelanggan →
              </Link>
            </div>
          </div>
        </div>
      </div>
      )}

      {/* Pipeline Status Pelanggan (Hairline Segmented Strip) */}
      <div className="bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-800 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-neutral-950 dark:text-white">
            Pipeline Pemasangan & Status Pelanggan
          </h3>
          <Link to="/customers" className="text-xs font-medium text-neutral-600 dark:text-neutral-400 hover:text-[#FC4C13] transition-colors">
            Kelola Pelanggan →
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-neutral-200 dark:divide-neutral-800">
          <Link to="/customers" className="p-4 hover:bg-neutral-50 dark:hover:bg-[#242424] transition-colors block">
            <div className="flex items-center gap-2 text-xs font-medium text-neutral-800 dark:text-neutral-400">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
              <span>Menunggu Survei</span>
            </div>
            <div className="text-xl font-semibold text-neutral-950 dark:text-white mt-2 tabular-nums">
              {isLoading ? '...' : data?.surveyPendingCount || 0}
            </div>
            <div className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-0.5">Perlu cek jalur kabel</div>
          </Link>

          <Link to="/customers" className="p-4 hover:bg-neutral-50 dark:hover:bg-[#242424] transition-colors block">
            <div className="flex items-center gap-2 text-xs font-medium text-neutral-800 dark:text-neutral-400">
              <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
              <span>Jadwal Pasang</span>
            </div>
            <div className="text-xl font-semibold text-neutral-950 dark:text-white mt-2 tabular-nums">
              {isLoading ? '...' : data?.scheduledCount || 0}
            </div>
            <div className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-0.5">Siap tarik kabel & ONT</div>
          </Link>

          <div className="p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-neutral-800 dark:text-neutral-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              <span>Aktif Normal</span>
            </div>
            <div className="text-xl font-semibold text-emerald-600 dark:text-emerald-400 mt-2 tabular-nums">
              {isLoading ? '...' : data?.activeCustomerCount || 0}
            </div>
            <div className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-0.5">Koneksi PPPoE aktif</div>
          </div>

          <div className="p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-neutral-800 dark:text-neutral-400">
              <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
              <span>Terisolir</span>
            </div>
            <div className="text-xl font-semibold text-rose-600 dark:text-rose-400 mt-2 tabular-nums">
              {isLoading ? '...' : data?.isolatedCustomerCount || 0}
            </div>
            <div className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-0.5">Menunggak tagihan</div>
          </div>

          <div className="p-4 col-span-2 sm:col-span-1">
            <div className="flex items-center gap-2 text-xs font-medium text-neutral-800 dark:text-neutral-400">
              <span className="h-1.5 w-1.5 rounded-full bg-[#808080]" />
              <span>Berhenti</span>
            </div>
            <div className="text-xl font-semibold text-neutral-950 dark:text-white mt-2 tabular-nums">
              {isLoading ? '...' : data?.terminatedCount || 0}
            </div>
            <div className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-0.5">Port sudah dilepas</div>
          </div>
        </div>
      </div>

      {/* Row: Tren Arus Kas 6 Bulan & Komposisi Paket */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Bar Chart */}
        <div className="lg:col-span-8 bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-800 rounded-xl p-4 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-neutral-200 dark:border-neutral-800">
            <div>
              <h3 className="text-sm font-semibold text-neutral-950 dark:text-white">
                Tren Arus Kas 6 Bulan Terakhir
              </h3>
              <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5">
                Perbandingan invoice terbit terhadap realisasi pembayaran masuk.
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-neutral-600 dark:text-neutral-400">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-neutral-200 dark:bg-neutral-700 inline-block" />
                Tagihan Terbit
              </span>
              <span className="flex items-center gap-1.5 text-neutral-950 dark:text-white font-medium">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#FC4C13] inline-block" />
                Pembayaran Masuk
              </span>
            </div>
          </div>

          <div className="pt-2">
            <div className="grid grid-cols-6 gap-2 sm:gap-4 h-40 sm:h-48 items-end border-b border-neutral-200 dark:border-neutral-800 pb-2">
              {data?.monthlyTrend?.map((m: any, idx: number) => {
                const billedHeight = maxTrendAmount > 0 ? Math.round((m.billed / maxTrendAmount) * 100) : 0;
                const paidHeight = maxTrendAmount > 0 ? Math.round((m.paid / maxTrendAmount) * 100) : 0;

                return (
                  <div key={idx} className="flex flex-col items-center h-full justify-end group relative">
                    <div className="absolute -top-12 z-20 hidden group-hover:flex flex-col items-center bg-neutral-100 dark:bg-[#262626] text-neutral-950 dark:text-white border border-neutral-200 dark:border-neutral-700 text-[10px] py-1.5 px-2.5 rounded-md whitespace-nowrap pointer-events-none">
                      <div>Tagihan: {formatRupiah(m.billed)}</div>
                      <div className="text-[#FC4C13] font-medium">Bayar: {formatRupiah(m.paid)}</div>
                      <div className="text-neutral-600 dark:text-neutral-400">Rate: {m.collectionRate}%</div>
                    </div>

                    <div className="flex items-end gap-1 sm:gap-1.5 h-full w-full justify-center">
                      <div
                        className="w-3.5 sm:w-6 bg-neutral-200 dark:bg-neutral-700 hover:bg-neutral-300 dark:hover:bg-neutral-600 rounded-t-sm transition-colors"
                        style={{ height: `${Math.max(6, billedHeight)}%` }}
                        title={`Tagihan Terbit: ${formatRupiah(m.billed)}`}
                      />
                      <div
                        className="w-3.5 sm:w-6 bg-[#FC4C13] hover:bg-[#e0400d] rounded-t-sm transition-colors"
                        style={{ height: `${Math.max(6, paidHeight)}%` }}
                        title={`Pembayaran Diterima: ${formatRupiah(m.paid)}`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-6 gap-2 sm:gap-4 pt-2.5 text-center">
              {data?.monthlyTrend?.map((m: any, idx: number) => (
                <div key={idx} className="text-xs">
                  <div className="font-medium text-neutral-950 dark:text-white">{m.label}</div>
                  <div className="text-[11px] text-neutral-600 dark:text-neutral-400 tabular-nums">{m.collectionRate}%</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Market Share Paket Layanan */}
        <div className="lg:col-span-4 bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-800 rounded-xl p-4 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-4 border-b border-neutral-200 dark:border-neutral-800">
              <h3 className="text-sm font-semibold text-neutral-950 dark:text-white">
                Distribusi Paket Layanan
              </h3>
              <Link to="/packages" className="text-xs font-medium text-neutral-600 dark:text-neutral-400 hover:text-[#FC4C13] transition-colors">
                Kelola →
              </Link>
            </div>

            <div className="space-y-4 pt-4">
              {data?.packageDistribution && data.packageDistribution.length > 0 ? (
                data.packageDistribution.map((pkg: any, idx: number) => (
                  <div key={idx} className="space-y-1.5">
                    <div className="flex justify-between items-center text-xs">
                      <span className="font-medium text-neutral-950 dark:text-white">{pkg.name}</span>
                      <span className="text-neutral-600 dark:text-neutral-400 tabular-nums">
                        {pkg.count} plg ({pkg.percentage}%)
                      </span>
                    </div>
                    <div className="w-full bg-neutral-100 dark:bg-[#262626] rounded-full h-1.5 overflow-hidden">
                      <div
                        className={`h-1.5 rounded-full ${
                          idx === 0
                            ? 'bg-[#FC4C13]'
                            : idx === 1
                            ? 'bg-neutral-800 dark:bg-neutral-300'
                            : 'bg-[#808080]'
                        }`}
                        style={{ width: `${pkg.percentage}%` }}
                      />
                    </div>
                  </div>
                ))
              ) : (
                <div className="py-8 text-center text-neutral-600 dark:text-neutral-400 text-xs">
                  Belum ada pelanggan aktif atau terisolir yang terikat paket.
                </div>
              )}
            </div>
          </div>

          <div className="pt-4 mt-6 border-t border-neutral-200 dark:border-neutral-800 text-[13px] text-neutral-600 dark:text-neutral-400">
            Berdasarkan pelanggan aktif &amp; terisolir saat ini.
          </div>
        </div>
      </div>

      {/* Row: Tagihan Kritis & Kapasitas ODP */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Tagihan Kritis */}
        <div className="lg:col-span-8 bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-800 rounded-xl overflow-hidden flex flex-col justify-between">
          <div className="px-4 sm:px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-neutral-950 dark:text-white">
                Tagihan Kritis & Penagihan Cepat
              </h3>
              <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5">
                Pelanggan yang sudah jatuh tempo atau mendekati batas isolir.
              </p>
            </div>
            <Link to="/billing" className="text-xs font-medium text-neutral-600 dark:text-neutral-400 hover:text-[#FC4C13] transition-colors">
              Semua Tagihan →
            </Link>
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left text-sm">
              <thead className="bg-neutral-50 dark:bg-[#242424] text-neutral-600 dark:text-neutral-400 font-medium text-xs border-b border-neutral-200 dark:border-neutral-800">
                <tr>
                  <th className="py-3 px-4">Invoice</th>
                  <th className="py-3 px-4">Pelanggan</th>
                  <th className="py-3 px-4 text-right">Sisa Tagihan</th>
                  <th className="py-3 px-4">Jatuh Tempo</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
                {data?.criticalInvoices && data.criticalInvoices.length > 0 ? (
                  data.criticalInvoices.map((inv: any) => {
                    const custName = inv.customer?.fullName || inv.customerNameSnap || 'Pelanggan';
                    const custNumber = inv.customer?.customerNumber || inv.customerNumberSnap || '';
                    const custPhone = inv.customer?.phone || inv.customerPhoneSnap || '';
                    const waNumber = sanitizeWhatsAppNumber(custPhone);
                    const waMessage = buildInvoiceReminderMessage({
                      ispName: staffUser?.tenant?.name,
                      customerName: custName,
                      customerNumber: custNumber,
                      invoiceNumber: inv.invoiceNumber,
                      billingPeriod: inv.billingPeriod || null,
                      packageName: inv.packageNameSnap || null,
                      totalAmount: inv.totalAmount,
                      remainingAmount: inv.remainingAmount,
                      dueDateLabel: new Date(inv.dueDate).toLocaleDateString('id-ID', {
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric'
                      }),
                      statusLabel: inv.status === 'OVERDUE' ? 'Jatuh Tempo' : inv.status === 'PARTIALLY_PAID' ? 'Dibayar Sebagian' : 'Belum Bayar'
                    });
                    const waUrl = buildWaUrl(custPhone, waMessage);

                    return (
                      <tr key={inv.id} className="hover:bg-neutral-50 dark:hover:bg-[#242424] transition-colors">
                        <td className="py-3.5 px-4 font-mono text-neutral-950 dark:text-white text-xs">
                          {inv.invoiceNumber}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-medium text-neutral-950 dark:text-white text-sm">{custName}</div>
                          <div className="text-xs text-neutral-600 dark:text-neutral-400 font-mono mt-0.5">{custPhone || '-'}</div>
                        </td>
                        <td className="py-3.5 px-4 text-right font-semibold text-rose-600 dark:text-rose-400 text-sm tabular-nums">
                          {formatRupiah(inv.remainingAmount)}
                        </td>
                        <td className="py-3.5 px-4">{getDueDateLabel(inv.dueDate)}</td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {waNumber ? (
                              <a
                                href={waUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-2.5 py-1 bg-white hover:bg-neutral-50 dark:hover:bg-neutral-200 text-neutral-950 border border-neutral-200 dark:border-neutral-300 rounded-md text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                                title="Kirim Pengingat Tagihan via WhatsApp"
                              >
                                <Send className="h-3 w-3 text-neutral-950" />
                                <span>WA</span>
                              </a>
                            ) : null}
                            <Link
                              to="/payments"
                              className="px-2.5 py-1 bg-white hover:bg-[#FC4C13] text-neutral-950 hover:text-white rounded-md text-xs font-semibold transition-colors"
                              title="Catat Pembayaran Kasir"
                            >
                              Bayar
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-neutral-600 dark:text-neutral-400 text-xs">
                      <div className="flex flex-col items-center justify-center gap-1">
                        <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                        <span className="font-medium text-neutral-950 dark:text-white">Tidak ada tagihan kritis</span>
                        <span className="text-neutral-600 dark:text-neutral-400 text-[11px]">
                          Semua tagihan aktif berada dalam batas tanggal jatuh tempo.
                        </span>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Kapasitas Jaringan FTTH */}
        <div className="lg:col-span-4 bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-800 rounded-xl p-4 sm:p-6 flex flex-col justify-between space-y-5">
          <div>
            <div className="flex items-center justify-between pb-4 border-b border-neutral-200 dark:border-neutral-800">
              <h3 className="text-sm font-semibold text-neutral-950 dark:text-white">
                Kapasitas Jaringan FTTH
              </h3>
              <Link to="/network" className="text-xs font-medium text-neutral-600 dark:text-neutral-400 hover:text-[#FC4C13] transition-colors">
                Kelola ODP →
              </Link>
            </div>

            <div className="space-y-4 pt-4">
              <div>
                <div className="flex justify-between text-sm text-neutral-600 dark:text-neutral-400 mb-1.5">
                  <span>Port Terpakai</span>
                  <span className="font-semibold text-neutral-950 dark:text-white tabular-nums">
                    {data?.usedPorts || 0} / {data?.totalPorts || 0} ({data?.portUtilizationPercentage || 0}%)
                  </span>
                </div>
                <div className="w-full bg-neutral-100 dark:bg-[#262626] rounded-full h-2 overflow-hidden">
                  <div
                    className={`h-2 rounded-full transition-all ${(data?.portUtilizationPercentage || 0) >= 80 ? 'bg-amber-500' : 'bg-[#FC4C13]'
                      }`}
                    style={{ width: `${Math.min(100, data?.portUtilizationPercentage || 0)}%` }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 border border-neutral-200 dark:border-neutral-800 rounded-lg divide-x divide-neutral-200 dark:divide-neutral-800">
                <div className="p-3">
                  <span className="text-neutral-600 dark:text-neutral-400 block text-sm">Total ODP</span>
                  <span className="font-semibold text-neutral-950 dark:text-white text-base tabular-nums">
                    {data?.totalOdpCount || 0}
                  </span>
                </div>
                <div className="p-3">
                  <span className="text-neutral-600 dark:text-neutral-400 block text-sm">Port Tersedia</span>
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400 text-base tabular-nums">
                    {data?.availablePorts || 0}
                  </span>
                </div>
              </div>

              <div>
                <span className="text-[11px] font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider block mb-2">
                  Status Kapasitas ODP
                </span>
                {data?.odpAlerts && data.odpAlerts.length > 0 ? (
                  <div className="space-y-2">
                    {data.odpAlerts.slice(0, 2).map((odp: any) => (
                      <div
                        key={odp.id}
                        className="p-2.5 bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 rounded-lg text-xs space-y-0.5"
                      >
                        <div className="flex justify-between items-center font-semibold text-amber-900 dark:text-amber-200">
                          <span>{odp.code}</span>
                          <span className="text-[11px] text-amber-600 dark:text-amber-400 tabular-nums">{odp.percentage}% terisi</span>
                        </div>
                        <div className="text-[11px] text-amber-800 dark:text-amber-300">
                          Tersisa {odp.availablePorts} dari {odp.totalPorts} port.
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-2.5 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 rounded-lg text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                    <span>Semua ODP dalam kapasitas aman (&lt;70%).</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          <Link
            to="/network"
            className="w-full py-2 bg-white hover:bg-neutral-50 dark:hover:bg-neutral-200 text-neutral-950 border border-neutral-200 dark:border-neutral-300 rounded-lg text-xs font-semibold flex items-center justify-center transition-colors shadow-xs"
          >
            Buka Manajemen Jaringan
          </Link>
        </div>
      </div>

      {/* Row: Pembayaran Terbaru */}
      <div className="bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-800 rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-neutral-950 dark:text-white">
              Pembayaran Terbaru
            </h3>
            <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5">
              5 transaksi penerimaan kasir terakhir yang terkonfirmasi.
            </p>
          </div>
          <Link to="/payments" className="text-xs font-medium text-neutral-600 dark:text-neutral-400 hover:text-[#FC4C13] transition-colors">
            Semua Log Bayar →
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-neutral-50 dark:bg-[#242424] text-neutral-600 dark:text-neutral-400 font-medium text-xs border-b border-neutral-200 dark:border-neutral-800">
              <tr>
                <th className="py-3 px-4">No Kuitansi</th>
                <th className="py-3 px-4">Pelanggan</th>
                <th className="py-3 px-4">Metode Bayar</th>
                <th className="py-3 px-4 text-right">Nominal</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
              {data?.recentPayments && data.recentPayments.length > 0 ? (
                data.recentPayments.map((p: any) => (
                  <tr key={p.id} className="hover:bg-neutral-50 dark:hover:bg-[#242424] transition-colors">
                    <td className="py-3.5 px-4 font-mono text-neutral-950 dark:text-white text-xs">{p.receiptNumber}</td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-neutral-950 dark:text-white text-sm">
                        {p.customer?.fullName || p.customerNameSnap || 'Pelanggan Dihapus'}
                      </div>
                      <div className="text-xs text-neutral-600 dark:text-neutral-400 font-mono mt-0.5">
                        {p.customer?.customerNumber || p.customerNumberSnap || '-'}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-neutral-600 dark:text-neutral-400 text-sm">{p.methodName}</td>
                    <td className="py-3.5 px-4 text-right font-semibold text-neutral-950 dark:text-white text-sm tabular-nums">
                      {formatRupiah(p.amount)}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-medium bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                        {p.status}
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-neutral-600 dark:text-neutral-400 text-xs">
                    Belum ada catatan pembayaran transaksi.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
