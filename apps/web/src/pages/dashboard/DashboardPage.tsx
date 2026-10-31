import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { Link } from 'react-router-dom';
import {
  DollarSign,
  AlertTriangle,
  Users,
  WifiOff,
  Network,
  CreditCard,
  UserPlus,
  Receipt,
  ArrowUpRight,
  TrendingUp,
  BarChart3,
  CheckCircle2,
  Package,
  ShieldAlert,
  Send,
  Clock,
  Layers,
  Sparkles
} from 'lucide-react';

export const DashboardPage: React.FC = () => {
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

  // Helper untuk format nomor telepon ke format internasional WhatsApp (62xxx)
  const sanitizeWhatsAppNumber = (phone: string) => {
    if (!phone) return '';
    let cleaned = phone.replace(/\D/g, '');
    if (cleaned.startsWith('0')) {
      cleaned = '62' + cleaned.slice(1);
    }
    return cleaned;
  };

  // Hitung selisih hari jatuh tempo
  const getDueDateLabel = (dueDateStr: string) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const due = new Date(dueDateStr);
    due.setHours(0, 0, 0, 0);
    const diffTime = due.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays < 0) {
      return (
        <span className="px-2.5 py-1 bg-rose-100 text-rose-800 rounded-full text-xs font-bold inline-flex items-center gap-1">
          <AlertTriangle className="h-3 w-3" />
          <span>Lewat {Math.abs(diffDays)} hari</span>
        </span>
      );
    } else if (diffDays === 0) {
      return (
        <span className="px-2.5 py-1 bg-amber-100 text-amber-900 rounded-full text-xs font-bold inline-flex items-center gap-1">
          <Clock className="h-3 w-3" />
          <span>Jatuh Tempo Hari Ini</span>
        </span>
      );
    } else if (diffDays <= 3) {
      return (
        <span className="px-2.5 py-1 bg-amber-50 text-amber-800 border border-amber-200 rounded-full text-xs font-semibold inline-flex items-center gap-1">
          <span>{diffDays} hari lagi</span>
        </span>
      );
    } else {
      return (
        <span className="text-slate-600 text-xs font-medium">
          {due.toLocaleDateString('id-ID')}
        </span>
      );
    }
  };

  // Hitung nilai tertinggi tren keuangan untuk skala tinggi bar chart
  const maxTrendAmount = Math.max(
    ...(data?.monthlyTrend?.map((m: any) => Math.max(m.billed || 0, m.paid || 0)) || [1000000])
  );

  return (
    <div className="space-y-6">
      {/* Top Banner / Welcome */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-sky-900 via-indigo-900 to-slate-900 rounded-2xl p-6 text-white shadow-xl">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 bg-sky-500/30 text-sky-200 border border-sky-400/30 rounded-full text-[11px] font-semibold flex items-center gap-1">
              <Sparkles className="h-3 w-3" />
              Sistem Operasional ISP FTTH
            </span>
          </div>
          <h2 className="text-xl md:text-2xl font-bold mt-2">Ringkasan Operasional & Keuangan</h2>
          <p className="text-xs md:text-sm text-sky-200/90 mt-1">
            Pantau arus kas real-time, status tagihan kritis, utilisasi port ODP, dan pipeline pelanggan.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/customers/new"
            className="inline-flex items-center gap-2 px-3.5 py-2.5 bg-sky-500 hover:bg-sky-400 text-white rounded-xl text-xs font-semibold shadow-md transition-all cursor-pointer"
          >
            <UserPlus className="h-4 w-4" />
            <span>Pendaftaran Baru</span>
          </Link>
          <Link
            to="/payments"
            className="inline-flex items-center gap-2 px-3.5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold shadow-md transition-all cursor-pointer"
          >
            <CreditCard className="h-4 w-4" />
            <span>Catat Bayar</span>
          </Link>
          <Link
            to="/billing"
            className="inline-flex items-center gap-2 px-3.5 py-2.5 bg-white/10 hover:bg-white/20 text-white border border-white/20 rounded-xl text-xs font-semibold transition-all cursor-pointer"
          >
            <Receipt className="h-4 w-4" />
            <span>Generate Tagihan</span>
          </Link>
        </div>
      </div>

      {/* KPI Cards (4 Kolom Utama) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Pendapatan Bulan Ini */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Pendapatan Bulan Ini
            </span>
            <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <DollarSign className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-extrabold text-slate-900">
              {isLoading ? '...' : formatRupiah(data?.revenueThisMonth)}
            </div>
            <div className="flex items-center justify-between text-xs mt-2 pt-2 border-t border-slate-100">
              <span className="text-slate-500">Collection Rate:</span>
              <span className="font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded">
                {isLoading ? '...' : `${data?.collectionRate ?? 100}%`}
              </span>
            </div>
          </div>
        </div>

        {/* Total Tunggakan */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Total Tunggakan
            </span>
            <div className="h-10 w-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <AlertTriangle className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className={`text-2xl font-extrabold ${data?.unpaidAmount > 0 ? 'text-rose-600' : 'text-slate-900'}`}>
              {isLoading ? '...' : formatRupiah(data?.unpaidAmount)}
            </div>
            <div className="flex items-center justify-between text-xs mt-2 pt-2 border-t border-slate-100">
              <span className="text-slate-500">Invoice Belum Lunas:</span>
              <span className="font-bold text-slate-800">
                {isLoading ? '...' : `${data?.unpaidInvoiceCount || 0} tagihan`}
              </span>
            </div>
          </div>
        </div>

        {/* Pelanggan Aktif + MRR & ARPU */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Pelanggan Aktif
            </span>
            <div className="h-10 w-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
              <Users className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-extrabold text-slate-900 flex items-baseline gap-2">
              <span>{isLoading ? '...' : data?.activeCustomerCount || 0}</span>
              <span className="text-xs font-normal text-slate-500">Pelanggan</span>
            </div>
            <div className="flex items-center justify-between text-xs mt-2 pt-2 border-t border-slate-100">
              <span className="text-slate-500">MRR: {isLoading ? '...' : formatRupiah(data?.mrr)}</span>
              <span className="font-semibold text-sky-700 bg-sky-50 px-2 py-0.5 rounded text-[11px]">
                ARPU: {isLoading ? '...' : formatRupiah(data?.arpu)}
              </span>
            </div>
          </div>
        </div>

        {/* Pelanggan Terisolir */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Pelanggan Terisolir
            </span>
            <div className="h-10 w-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <WifiOff className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-extrabold text-amber-600 flex items-baseline gap-2">
              <span>{isLoading ? '...' : data?.isolatedCustomerCount || 0}</span>
              <span className="text-xs font-normal text-slate-500">Pelanggan</span>
            </div>
            <div className="flex items-center justify-between text-xs mt-2 pt-2 border-t border-slate-100">
              <span className="text-slate-500">Status Isolir:</span>
              <span className="text-[11px] text-amber-700 bg-amber-50 px-2 py-0.5 rounded font-medium">
                Tagihan ditangguhkan
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Pipeline Status Pelanggan (Funnel Pasang Baru & Operasional) */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm">
        <div className="flex items-center justify-between mb-3 px-1">
          <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
            <Layers className="h-4 w-4 text-sky-600" />
            <span>Pipeline Pelanggan & Alur Pemasangan Baru</span>
          </h3>
          <Link to="/customers" className="text-xs text-sky-600 hover:underline font-semibold">
            Kelola Pelanggan →
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {/* Menunggu Survei */}
          <Link
            to="/customers"
            className="p-3 rounded-xl bg-amber-50/70 hover:bg-amber-100/80 border border-amber-200/80 transition-all flex flex-col justify-between"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-amber-800">Menunggu Survei</span>
              <span className="h-2 w-2 rounded-full bg-amber-500"></span>
            </div>
            <div className="mt-2 text-xl font-extrabold text-amber-900">
              {isLoading ? '...' : data?.surveyPendingCount || 0}
            </div>
            <span className="text-[11px] text-amber-700 mt-0.5">Perlu cek jalur kabel</span>
          </Link>

          {/* Terjadwal Instalasi */}
          <Link
            to="/customers"
            className="p-3 rounded-xl bg-sky-50/70 hover:bg-sky-100/80 border border-sky-200/80 transition-all flex flex-col justify-between"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-sky-800">Jadwal Pasang</span>
              <span className="h-2 w-2 rounded-full bg-sky-500"></span>
            </div>
            <div className="mt-2 text-xl font-extrabold text-sky-900">
              {isLoading ? '...' : data?.scheduledCount || 0}
            </div>
            <span className="text-[11px] text-sky-700 mt-0.5">Siap tarik kabel & ONT</span>
          </Link>

          {/* Aktif Berlangganan */}
          <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200/80 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-emerald-800">Aktif Normal</span>
              <span className="h-2 w-2 rounded-full bg-emerald-500"></span>
            </div>
            <div className="mt-2 text-xl font-extrabold text-emerald-900">
              {isLoading ? '...' : data?.activeCustomerCount || 0}
            </div>
            <span className="text-[11px] text-emerald-700 mt-0.5">Koneksi PPPoE aktif</span>
          </div>

          {/* Terisolir */}
          <div className="p-3 rounded-xl bg-rose-50/70 border border-rose-200/80 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-rose-800">Terisolir</span>
              <span className="h-2 w-2 rounded-full bg-rose-500"></span>
            </div>
            <div className="mt-2 text-xl font-extrabold text-rose-900">
              {isLoading ? '...' : data?.isolatedCustomerCount || 0}
            </div>
            <span className="text-[11px] text-rose-700 mt-0.5">Menunggak tagihan</span>
          </div>

          {/* Berhenti (Terminated) */}
          <div className="p-3 rounded-xl bg-slate-100/70 border border-slate-200 flex flex-col justify-between col-span-2 sm:col-span-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">Berhenti Layanan</span>
              <span className="h-2 w-2 rounded-full bg-slate-400"></span>
            </div>
            <div className="mt-2 text-xl font-extrabold text-slate-800">
              {isLoading ? '...' : data?.terminatedCount || 0}
            </div>
            <span className="text-[11px] text-slate-500 mt-0.5">Port sudah dilepas</span>
          </div>
        </div>
      </div>

      {/* Row: Tren Keuangan 6 Bulan & Komposisi Paket Internet */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Grafik Tren Keuangan 6 Bulan */}
        <div className="lg:col-span-2 bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-sky-600" />
                <span>Tren Arus Kas 6 Bulan Terakhir</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Perbandingan potensi invoice terbit vs realisasi pembayaran kasir masuk.
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs font-medium">
              <span className="flex items-center gap-1.5 text-slate-600">
                <span className="h-3 w-3 rounded bg-sky-500 inline-block"></span>
                Tagihan Terbit
              </span>
              <span className="flex items-center gap-1.5 text-slate-600">
                <span className="h-3 w-3 rounded bg-emerald-500 inline-block"></span>
                Pembayaran Masuk
              </span>
            </div>
          </div>

          {/* Bar Chart Visual */}
          <div className="pt-4">
            <div className="grid grid-cols-6 gap-2 sm:gap-4 h-48 items-end border-b border-slate-200 pb-2">
              {data?.monthlyTrend?.map((m: any, idx: number) => {
                const billedHeight = maxTrendAmount > 0 ? Math.round((m.billed / maxTrendAmount) * 100) : 0;
                const paidHeight = maxTrendAmount > 0 ? Math.round((m.paid / maxTrendAmount) * 100) : 0;

                return (
                  <div key={idx} className="flex flex-col items-center h-full justify-end group relative">
                    {/* Tooltip on Hover */}
                    <div className="absolute -top-12 z-20 hidden group-hover:flex flex-col items-center bg-slate-900 text-white text-[10px] py-1.5 px-2.5 rounded-lg shadow-xl whitespace-nowrap pointer-events-none">
                      <div>Tagihan: {formatRupiah(m.billed)}</div>
                      <div className="text-emerald-400">Bayar: {formatRupiah(m.paid)}</div>
                      <div className="text-slate-400">Rate: {m.collectionRate}%</div>
                    </div>

                    <div className="flex items-end gap-1 sm:gap-2 h-full w-full justify-center">
                      {/* Billed Bar */}
                      <div
                        className="w-3.5 sm:w-6 bg-sky-200 hover:bg-sky-300 rounded-t transition-all"
                        style={{ height: `${Math.max(6, billedHeight)}%` }}
                        title={`Tagihan Terbit: ${formatRupiah(m.billed)}`}
                      />
                      {/* Paid Bar */}
                      <div
                        className="w-3.5 sm:w-6 bg-emerald-500 hover:bg-emerald-600 rounded-t transition-all shadow-xs"
                        style={{ height: `${Math.max(6, paidHeight)}%` }}
                        title={`Pembayaran Diterima: ${formatRupiah(m.paid)}`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Labels di bawah Chart */}
            <div className="grid grid-cols-6 gap-2 sm:gap-4 pt-2 text-center">
              {data?.monthlyTrend?.map((m: any, idx: number) => (
                <div key={idx} className="text-xs">
                  <div className="font-semibold text-slate-700">{m.label}</div>
                  <div className="text-[10px] text-emerald-600 font-medium">{m.collectionRate}%</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Komposisi Paket Internet Aktif */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm space-y-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                <Package className="h-4 w-4 text-sky-600" />
                <span>Market Share Paket Layanan</span>
              </h3>
              <Link to="/packages" className="text-xs text-sky-600 hover:underline font-semibold">
                Kelola →
              </Link>
            </div>

            <div className="space-y-4 pt-4">
              {data?.packageDistribution && data.packageDistribution.length > 0 ? (
                data.packageDistribution.map((pkg: any, idx: number) => (
                  <div key={idx} className="space-y-1.5">
                    <div className="flex justify-between items-center text-xs">
                      <span className="font-semibold text-slate-800">{pkg.name}</span>
                      <span className="text-slate-500 font-mono">
                        {pkg.count} Plg ({pkg.percentage}%)
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                      <div
                        className={`h-2.5 rounded-full transition-all ${
                          idx === 0 ? 'bg-sky-500' : idx === 1 ? 'bg-indigo-500' : 'bg-emerald-500'
                        }`}
                        style={{ width: `${pkg.percentage}%` }}
                      />
                    </div>
                  </div>
                ))
              ) : (
                <div className="py-8 text-center text-slate-400 text-xs">
                  Belum ada pelanggan aktif yang terikat paket.
                </div>
              )}
            </div>
          </div>

          <div className="p-3 bg-sky-50/70 border border-sky-100 rounded-xl text-xs text-sky-800 flex items-center gap-2 mt-4">
            <TrendingUp className="h-4 w-4 text-sky-600 flex-shrink-0" />
            <span>Data didasarkan pada pelanggan berstatus aktif di database.</span>
          </div>
        </div>
      </div>

      {/* Row: Tagihan Kritis & Penagihan Cepat + Kapasitas Jaringan ODP */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Tagihan Kritis & Penagihan Cepat (2 Kolom) */}
        <div className="lg:col-span-2 bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-rose-600" />
                <span>Tagihan Kritis & Tindakan Penagihan Cepat</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Pelanggan yang sudah jatuh tempo atau mendekati tanggal isolir otomatis.
              </p>
            </div>
            <Link to="/billing" className="text-xs text-sky-600 hover:underline font-semibold">
              Semua Tagihan →
            </Link>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-100/80 text-slate-700 uppercase font-bold text-xs tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-3 px-3.5">Invoice</th>
                  <th className="py-3 px-3.5">Pelanggan</th>
                  <th className="py-3 px-3.5 text-right">Sisa Tagihan</th>
                  <th className="py-3 px-3.5">Jatuh Tempo</th>
                  <th className="py-3 px-3.5 text-right">Aksi Cepat</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80">
                {data?.criticalInvoices && data.criticalInvoices.length > 0 ? (
                  data.criticalInvoices.map((inv: any) => {
                    const waNumber = sanitizeWhatsAppNumber(inv.customer.phone);
                    const waMessage = `Halo Bpk/Ibu ${inv.customer.fullName}, kami dari PT Neko Fiber Solusindo menginformasikan tagihan internet Anda no. ${inv.invoiceNumber} sebesar ${formatRupiah(inv.remainingAmount)} jatuh tempo pada ${new Date(inv.dueDate).toLocaleDateString('id-ID')}. Mohon untuk melakukan pembayaran agar layanan internet tetap aktif. Terima kasih.`;
                    const waUrl = `https://wa.me/${waNumber}?text=${encodeURIComponent(waMessage)}`;

                    return (
                      <tr key={inv.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3.5 px-3.5 font-mono font-semibold text-sky-700 text-xs">
                          {inv.invoiceNumber}
                        </td>
                        <td className="py-3.5 px-3.5">
                          <div className="font-semibold text-slate-900 text-sm">{inv.customer.fullName}</div>
                          <div className="text-xs text-slate-500 font-mono mt-0.5">{inv.customer.phone}</div>
                        </td>
                        <td className="py-3.5 px-3.5 text-right font-bold text-rose-600 text-sm">
                          {formatRupiah(inv.remainingAmount)}
                        </td>
                        <td className="py-3.5 px-3.5">{getDueDateLabel(inv.dueDate)}</td>
                        <td className="py-3.5 px-3.5 text-right">
                          <div className="flex items-center justify-end gap-2">
                            {waNumber ? (
                              <a
                                href={waUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-lg text-xs font-semibold inline-flex items-center gap-1 transition-all"
                                title="Kirim Pengingat Tagihan via WhatsApp"
                              >
                                <Send className="h-3 w-3" />
                                <span>Kirim WA</span>
                              </a>
                            ) : null}
                            <Link
                              to="/payments"
                              className="px-2.5 py-1.5 bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 rounded-lg text-xs font-semibold inline-flex items-center gap-1 transition-all"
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
                    <td colSpan={5} className="py-8 text-center text-slate-500 text-xs">
                      <div className="flex flex-col items-center justify-center gap-1.5">
                        <CheckCircle2 className="h-6 w-6 text-emerald-500" />
                        <span className="font-semibold text-slate-700">Kondisi Keuangan Prima!</span>
                        <span className="text-slate-400 text-[11px]">
                          Tidak ada tagihan menunggak atau lewat jatuh tempo saat ini.
                        </span>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Kapasitas Jaringan FTTH & Alert ODP */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm space-y-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                <Network className="h-4 w-4 text-sky-600" />
                <span>Kapasitas Jaringan FTTH</span>
              </h3>
              <Link to="/network" className="text-xs text-sky-600 hover:underline font-semibold">
                Kelola ODP →
              </Link>
            </div>

            <div className="space-y-3 pt-3">
              <div className="flex justify-between text-xs font-medium text-slate-600">
                <span>Port Terpakai</span>
                <span className="font-bold text-slate-800">
                  {data?.usedPorts || 0} / {data?.totalPorts || 0} Port ({data?.portUtilizationPercentage || 0}%)
                </span>
              </div>
              <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden">
                <div
                  className={`h-3 rounded-full transition-all ${
                    (data?.portUtilizationPercentage || 0) >= 80 ? 'bg-amber-500' : 'bg-sky-500'
                  }`}
                  style={{ width: `${Math.min(100, data?.portUtilizationPercentage || 0)}%` }}
                />
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs pt-1">
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/70">
                  <span className="text-slate-400 block text-[11px]">Total Titik ODP</span>
                  <span className="font-bold text-slate-800 text-base">{data?.totalOdpCount || 0} ODP</span>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/70">
                  <span className="text-slate-400 block text-[11px]">Port Tersedia</span>
                  <span className="font-bold text-emerald-600 text-base">{data?.availablePorts || 0} Port</span>
                </div>
              </div>

              {/* Alert ODP Penuh / Mendekati Penuh */}
              <div className="pt-2">
                <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block mb-2">
                  Status Kapasitas ODP:
                </span>
                {data?.odpAlerts && data.odpAlerts.length > 0 ? (
                  <div className="space-y-2">
                    {data.odpAlerts.slice(0, 2).map((odp: any) => (
                      <div
                        key={odp.id}
                        className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-xs space-y-1"
                      >
                        <div className="flex justify-between items-center font-bold text-amber-900">
                          <span>{odp.code}</span>
                          <span className="text-[11px] bg-amber-200 text-amber-900 px-1.5 py-0.5 rounded">
                            {odp.percentage}% Terisi
                          </span>
                        </div>
                        <div className="text-[11px] text-amber-800">
                          Tersisa {odp.availablePorts} port kosong dari {odp.totalPorts} total port.
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-2.5 bg-emerald-50 border border-emerald-200/80 rounded-xl text-xs text-emerald-800 flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 flex-shrink-0" />
                    <span>Semua ODP dalam batas aman kapasitas (&lt;70% terisi).</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="pt-2">
            <Link
              to="/network"
              className="w-full py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold flex items-center justify-center gap-1 transition-all cursor-pointer"
            >
              <span>Buka Manajemen Jaringan</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Row: Pembayaran Terbaru (Riwayat & Log Kasir) */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-emerald-600" />
              <span>Pembayaran Terbaru (Audit Trail Transaksi Kasir)</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              5 transaksi penerimaan kasir terakhir yang telah terkonfirmasi.
            </p>
          </div>
          <Link to="/payments" className="text-xs text-sky-600 hover:underline font-semibold">
            Semua Log Bayar →
          </Link>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-xl overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-100/80 text-slate-700 uppercase font-bold text-xs tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-3 px-3.5">No Kuitansi</th>
                <th className="py-3 px-3.5">Pelanggan</th>
                <th className="py-3 px-3.5">Metode Bayar</th>
                <th className="py-3 px-3.5 text-right">Nominal</th>
                <th className="py-3 px-3.5">Status Transaksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80">
              {data?.recentPayments && data.recentPayments.length > 0 ? (
                data.recentPayments.map((p: any) => (
                  <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-3.5 font-mono font-semibold text-sky-700 text-sm">{p.receiptNumber}</td>
                    <td className="py-3.5 px-3.5">
                      <div className="font-semibold text-slate-900 text-sm">{p.customer.fullName}</div>
                      <div className="text-xs text-slate-500 font-mono mt-0.5">{p.customer.customerNumber}</div>
                    </td>
                    <td className="py-3.5 px-3.5 text-slate-700 text-sm">{p.methodName}</td>
                    <td className="py-3.5 px-3.5 text-right font-bold text-slate-900 text-sm">{formatRupiah(p.amount)}</td>
                    <td className="py-3.5 px-3.5">
                      <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
                        {p.status}
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-400 text-xs">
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


