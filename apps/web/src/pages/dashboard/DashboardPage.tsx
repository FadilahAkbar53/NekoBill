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
  ArrowUpRight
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

  return (
    <div className="space-y-6">
      {/* Top Banner / Welcome */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-sky-900 to-indigo-900 rounded-2xl p-6 text-white shadow-xl">
        <div>
          <h2 className="text-xl font-bold">Ringkasan Operasional & Keuangan</h2>
          <p className="text-xs md:text-sm text-sky-200 mt-1">
            Pantau arus kas, status isolir pelanggan, dan utilitas jaringan ODP secara real-time.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/customers/new"
            className="inline-flex items-center gap-2 px-3.5 py-2 bg-sky-500 hover:bg-sky-400 text-white rounded-xl text-xs font-semibold shadow-md transition-all"
          >
            <UserPlus className="h-4 w-4" />
            <span>Daftar Pelanggan</span>
          </Link>
          <Link
            to="/payments"
            className="inline-flex items-center gap-2 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold shadow-md transition-all"
          >
            <CreditCard className="h-4 w-4" />
            <span>Catat Bayar</span>
          </Link>
          <Link
            to="/billing"
            className="inline-flex items-center gap-2 px-3.5 py-2 bg-white/10 hover:bg-white/20 text-white border border-white/20 rounded-xl text-xs font-semibold transition-all"
          >
            <Receipt className="h-4 w-4" />
            <span>Generate Tagihan</span>
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Revenue This Month */}
        <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Pendapatan Bulan Ini
            </span>
            <div className="text-xl font-extrabold text-slate-900 mt-1">
              {isLoading ? '...' : formatRupiah(data?.revenueThisMonth)}
            </div>
            <span className="text-[11px] text-emerald-600 font-medium flex items-center gap-0.5 mt-1">
              <ArrowUpRight className="h-3 w-3" />
              <span>Pembayaran terverifikasi</span>
            </span>
          </div>
          <div className="h-12 w-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <DollarSign className="h-6 w-6" />
          </div>
        </div>

        {/* Outstanding Unpaid */}
        <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Total Tunggakan
            </span>
            <div className="text-xl font-extrabold text-rose-600 mt-1">
              {isLoading ? '...' : formatRupiah(data?.unpaidAmount)}
            </div>
            <span className="text-[11px] text-slate-500 mt-1 block">
              {data?.unpaidInvoiceCount || 0} invoice belum lunas
            </span>
          </div>
          <div className="h-12 w-12 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
            <AlertTriangle className="h-6 w-6" />
          </div>
        </div>

        {/* Active Customers */}
        <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Pelanggan Aktif
            </span>
            <div className="text-2xl font-extrabold text-slate-900 mt-1">
              {isLoading ? '...' : data?.activeCustomerCount || 0}
            </div>
            <span className="text-[11px] text-slate-500 mt-1 block">
              {data?.prospectCount || 0} instalasi/survei baru
            </span>
          </div>
          <div className="h-12 w-12 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
            <Users className="h-6 w-6" />
          </div>
        </div>

        {/* Isolated Customers */}
        <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Pelanggan Terisolir
            </span>
            <div className="text-2xl font-extrabold text-amber-600 mt-1">
              {isLoading ? '...' : data?.isolatedCustomerCount || 0}
            </div>
            <span className="text-[11px] text-amber-700 bg-amber-50 px-2 py-0.5 rounded font-medium inline-block mt-1">
              Invoice baru ditangguhkan
            </span>
          </div>
          <div className="h-12 w-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <WifiOff className="h-6 w-6" />
          </div>
        </div>
      </div>

      {/* Network & ODP Utilization + Recent Payments */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Network & ODP Stats */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
              <Network className="h-4 w-4 text-sky-600" />
              <span>Kapasitas Jaringan FTTH</span>
            </h3>
            <Link to="/network" className="text-xs text-sky-600 hover:underline font-semibold">
              Kelola ODP →
            </Link>
          </div>

          <div className="space-y-3 pt-2">
            <div className="flex justify-between text-xs font-medium text-slate-600">
              <span>Port Terpakai</span>
              <span className="font-bold text-slate-800">
                {data?.usedPorts || 0} / {data?.totalPorts || 0} Port ({data?.portUtilizationPercentage || 0}%)
              </span>
            </div>
            <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden">
              <div
                className="bg-sky-500 h-3 rounded-full transition-all"
                style={{ width: `${Math.min(100, data?.portUtilizationPercentage || 0)}%` }}
              />
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs pt-2">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                <span className="text-slate-400 block">Total ODP</span>
                <span className="font-bold text-slate-800 text-base">{data?.totalOdpCount || 0} Titik</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                <span className="text-slate-400 block">Port Tersedia</span>
                <span className="font-bold text-emerald-600 text-base">{data?.availablePorts || 0} Port</span>
              </div>
            </div>
          </div>
        </div>

        {/* Recent Payments Table */}
        <div className="lg:col-span-2 bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-emerald-600" />
              <span>Pembayaran Terbaru</span>
            </h3>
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
                  <th className="py-3 px-3.5">Metode</th>
                  <th className="py-3 px-3.5 text-right">Nominal</th>
                  <th className="py-3 px-3.5">Status</th>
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
                    <td colSpan={5} className="py-6 text-center text-slate-400">
                      Belum ada catatan pembayaran transaksi.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

