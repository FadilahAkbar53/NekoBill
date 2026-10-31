import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import {
  Settings,
  Save,
  Calendar,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Ban,
  Receipt,
  ShieldCheck,
  Info,
  Sparkles,
  ArrowRight
} from 'lucide-react';
import { BillingCycleMode } from '@isp/shared';

export const BillingCyclePage: React.FC = () => {
  const queryClient = useQueryClient();
  const [successMsg, setSuccessMsg] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    mode: BillingCycleMode.FIXED_DATE,
    issueDay: 1,
    dueDaysOffset: 10,
    gracePeriodDays: 3,
    penaltyAmount: 10000,
    taxPercentage: 0
  });

  const { data: configs } = useQuery({
    queryKey: ['billing-cycles'],
    queryFn: async () => (await api.get('/billing/cycles')).data.data
  });

  useEffect(() => {
    if (configs && configs.length > 0) {
      const def = configs.find((c: any) => c.regionId === null) || configs[0];
      setFormData({
        mode: def.mode,
        issueDay: def.issueDay,
        dueDaysOffset: def.dueDaysOffset,
        gracePeriodDays: def.gracePeriodDays,
        penaltyAmount: def.penaltyAmount,
        taxPercentage: def.taxPercentage
      });
      if (def.updatedAt) {
        setLastUpdated(def.updatedAt);
      }
    }
  }, [configs]);

  const saveMutation = useMutation({
    mutationFn: async (payload: any) => api.post('/billing/cycles', payload),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['billing-cycles'] });
      setSuccessMsg(true);
      setLastUpdated(res.data?.data?.updatedAt || new Date().toISOString());
      setTimeout(() => setSuccessMsg(false), 3000);
    }
  });

  // Dynamic calculations for preview simulation
  const dueDay = formData.issueDay + formData.dueDaysOffset;
  const graceEndDay = dueDay + formData.gracePeriodDays;
  const isolationDay = graceEndDay + 1;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    saveMutation.mutate(formData);
  };

  return (
    <div className="space-y-6 w-full">
      {/* Header dengan Tombol Simpan & Timestamp Terakhir Diubah Sejajar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-1">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Settings className="h-5 w-5 text-sky-600" />
            <span>Pengaturan Siklus Tagihan ISP</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Konfigurasi tanggal terbit tagihan, batas jatuh tempo, toleransi denda, dan eksekusi isolir otomatis.
          </p>
        </div>

        {/* Action Button & Timestamp Sejajar dengan Header */}
        <div className="flex items-center gap-4 flex-shrink-0">
          <div className="text-right">
            <div className="flex items-center justify-end gap-1 text-[11px] text-slate-400 font-medium">
              <Clock className="h-3 w-3 text-slate-400" />
              <span>Terakhir diubah:</span>
            </div>
            <div className="text-xs font-bold text-slate-700 font-mono">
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
            form="billing-cycle-form"
            disabled={saveMutation.isPending}
            className="px-5 py-2.5 bg-sky-600 hover:bg-sky-700 text-white rounded-xl font-bold text-xs shadow-md shadow-sky-600/20 flex items-center gap-2 transition-all disabled:opacity-50 cursor-pointer active:scale-95"
          >
            <Save className="h-4 w-4" />
            <span>{saveMutation.isPending ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
          </button>
        </div>
      </div>

      {successMsg && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-2xl text-xs flex items-center gap-2.5 shadow-sm">
          <CheckCircle2 className="h-5 w-5 text-emerald-600 flex-shrink-0" />
          <span className="font-semibold">Konfigurasi siklus penagihan dan isolir berhasil disimpan dan aktif!</span>
        </div>
      )}

      {/* 2-Column Responsive Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Form Settings (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          <form
            id="billing-cycle-form"
            onSubmit={handleSubmit}
            className="space-y-6"
          >
            {/* Mode Selection Card */}
            <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b pb-3 border-slate-100">
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-sky-600" />
                  <h3 className="font-bold text-slate-800 text-sm">Mode Siklus Tagihan</h3>
                </div>
                <span className="text-[11px] font-semibold text-slate-400">Pilih skema penagihan</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {/* Fixed Date Mode */}
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, mode: BillingCycleMode.FIXED_DATE })}
                  className={`p-4 rounded-2xl border-2 text-left transition-all relative flex flex-col justify-between ${
                    formData.mode === BillingCycleMode.FIXED_DATE
                      ? 'border-sky-500 bg-sky-50/40 text-sky-950 shadow-sm ring-1 ring-sky-500/20'
                      : 'border-slate-200 hover:border-slate-300 text-slate-600 hover:bg-slate-50/50'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-extrabold text-sm text-slate-900">Tanggal Tetap Bulanan</span>
                      <span className="px-2 py-0.5 bg-sky-100 text-sky-700 font-bold text-[10px] rounded-full">
                        Rekomendasi
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Semua pelanggan ditagih serentak pada tanggal terbit yang sama tiap bulan (e.g. tanggal 1).
                    </p>
                  </div>
                  <div className="mt-3 pt-2.5 border-t border-slate-200/60 flex items-center gap-1.5 text-[11px] font-bold text-sky-700">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Mempermudah rekap & pembukuan kas bulanan</span>
                  </div>
                </button>

                {/* Anniversary Mode */}
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, mode: BillingCycleMode.ANNIVERSARY })}
                  className={`p-4 rounded-2xl border-2 text-left transition-all relative flex flex-col justify-between ${
                    formData.mode === BillingCycleMode.ANNIVERSARY
                      ? 'border-sky-500 bg-sky-50/40 text-sky-950 shadow-sm ring-1 ring-sky-500/20'
                      : 'border-slate-200 hover:border-slate-300 text-slate-600 hover:bg-slate-50/50'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-extrabold text-sm text-slate-900">Mengikuti Aktivasi</span>
                      <span className="px-2 py-0.5 bg-slate-100 text-slate-600 font-bold text-[10px] rounded-full">
                        Anniversary
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Pelanggan ditagih pada tanggal yang sama dengan tanggal saat layanan internet mereka pertama kali diaktifkan.
                    </p>
                  </div>
                  <div className="mt-3 pt-2.5 border-t border-slate-200/60 flex items-center gap-1.5 text-[11px] font-bold text-slate-600">
                    <Clock className="h-3.5 w-3.5" />
                    <span>Meringankan antrean kasir & beban server di awal bulan</span>
                  </div>
                </button>
              </div>
            </div>

            {/* Parameter Tanggal & Waktu Card */}
            <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm space-y-4">
              <h3 className="font-bold text-slate-800 text-sm border-b pb-3 border-slate-100 flex items-center gap-2">
                <Clock className="h-4 w-4 text-sky-600" />
                <span>Parameter Jadwal & Toleransi Waktu</span>
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1.5">
                    Tanggal Terbit Tagihan
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min={1}
                      max={28}
                      value={formData.issueDay}
                      onChange={(e) => setFormData({ ...formData, issueDay: Number(e.target.value) })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-sm font-bold text-slate-800 focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
                    />
                    <span className="absolute right-3.5 top-2.5 text-slate-400 font-semibold text-xs">
                      Tiap bln
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-400 mt-1.5 block">
                    {formData.mode === BillingCycleMode.FIXED_DATE
                      ? `Tiap tgl ${formData.issueDay} pukul 00:01`
                      : 'Tanggal dasar aktivasi awal'}
                  </span>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1.5">
                    Jatuh Tempo (+ Hari)
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min={1}
                      max={30}
                      value={formData.dueDaysOffset}
                      onChange={(e) => setFormData({ ...formData, dueDaysOffset: Number(e.target.value) })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-sm font-bold text-slate-800 focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
                    />
                    <span className="absolute right-3.5 top-2.5 text-slate-400 font-semibold text-xs">
                      Hari
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-400 mt-1.5 block">
                    Batas akhir sebelum status Overdue
                  </span>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1.5">
                    Masa Tenggang Isolir
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min={0}
                      max={30}
                      value={formData.gracePeriodDays}
                      onChange={(e) => setFormData({ ...formData, gracePeriodDays: Number(e.target.value) })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-sm font-bold text-slate-800 focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
                    />
                    <span className="absolute right-3.5 top-2.5 text-slate-400 font-semibold text-xs">
                      Hari
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-400 mt-1.5 block">
                    Toleransi sebelum internet diputus
                  </span>
                </div>
              </div>
            </div>

            {/* Denda & Pajak Card */}
            <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm space-y-4">
              <h3 className="font-bold text-slate-800 text-sm border-b pb-3 border-slate-100 flex items-center gap-2">
                <Receipt className="h-4 w-4 text-sky-600" />
                <span>Pengaturan Denda Keterlambatan & Pajak</span>
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1.5">
                    Denda Keterlambatan (Rp)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-2.5 text-slate-400 font-bold text-xs">
                      Rp
                    </span>
                    <input
                      type="number"
                      min={0}
                      step={1000}
                      value={formData.penaltyAmount}
                      onChange={(e) => setFormData({ ...formData, penaltyAmount: Number(e.target.value) })}
                      className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-sm font-bold text-slate-800 focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
                    />
                  </div>
                  <span className="text-[11px] text-slate-400 mt-1.5 block">
                    Otomatis ditambahkan jika melewati jatuh tempo (0 = bebas denda)
                  </span>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1.5">
                    Pajak Pertambahan Nilai (PPN %)
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step={0.1}
                      value={formData.taxPercentage}
                      onChange={(e) => setFormData({ ...formData, taxPercentage: Number(e.target.value) })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-sm font-bold text-slate-800 focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
                    />
                    <span className="absolute right-3.5 top-2.5 text-slate-400 font-bold text-xs">
                      %
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-400 mt-1.5 block">
                    Persentase PPN di invoice tagihan (0 = bebas pajak)
                  </span>
                </div>
              </div>
            </div>
          </form>
        </div>

        {/* Right Column: Live Interactive Simulation Timeline & ISP Policy (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          {/* Real-time Timeline Simulator */}
          <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b pb-3 border-slate-100">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-sky-600" />
                <h3 className="font-bold text-slate-800 text-sm">Simulasi Alur Penagihan & Isolir</h3>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 bg-sky-50 text-sky-700 rounded-full border border-sky-200">
                Live Preview
              </span>
            </div>

            <p className="text-xs text-slate-500 leading-relaxed">
              Berikut alur otomatis yang dieksekusi sistem penagihan berdasarkan parameter yang Anda tentukan di samping:
            </p>

            {/* Timeline Steps */}
            <div className="space-y-4 pt-2">
              {/* Step 1: Terbit Tagihan */}
              <div className="flex items-start gap-3.5">
                <div className="h-8 w-8 rounded-full bg-sky-100 text-sky-700 font-black text-xs flex items-center justify-center flex-shrink-0 shadow-xs">
                  1
                </div>
                <div className="flex-1 bg-slate-50 rounded-xl p-3 border border-slate-200/70 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-xs text-slate-900">
                      Tanggal {formData.issueDay} : Penerbitan Tagihan
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 bg-amber-100 text-amber-800 rounded">
                      UNPAID
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    Invoice tagihan otomatis diterbitkan sistem. Notifikasi rincian tagihan dikirim serentak ke WhatsApp pelanggan.
                  </p>
                </div>
              </div>

              {/* Step 2: Jatuh Tempo */}
              <div className="flex items-start gap-3.5">
                <div className="h-8 w-8 rounded-full bg-amber-100 text-amber-800 font-black text-xs flex items-center justify-center flex-shrink-0 shadow-xs">
                  2
                </div>
                <div className="flex-1 bg-slate-50 rounded-xl p-3 border border-slate-200/70 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-xs text-slate-900">
                      Tanggal {dueDay} : Jatuh Tempo Pembayaran
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 bg-rose-100 text-rose-800 rounded">
                      OVERDUE
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    Batas pembayaran reguler berakhir (+{formData.dueDaysOffset} hari). Jika belum lunas, tagihan dikenakan denda{' '}
                    <strong className="text-rose-700 font-mono">
                      Rp {formData.penaltyAmount.toLocaleString('id-ID')}
                    </strong>{' '}
                    dan dikirim reminder kedua.
                  </p>
                </div>
              </div>

              {/* Step 3: Grace Period */}
              <div className="flex items-start gap-3.5">
                <div className="h-8 w-8 rounded-full bg-indigo-100 text-indigo-700 font-black text-xs flex items-center justify-center flex-shrink-0 shadow-xs">
                  3
                </div>
                <div className="flex-1 bg-slate-50 rounded-xl p-3 border border-slate-200/70 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-xs text-slate-900">
                      Tanggal {graceEndDay} : Batas Toleransi Tenggang
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 bg-indigo-100 text-indigo-800 rounded">
                      GRACE
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    Toleransi waktu selama {formData.gracePeriodDays} hari berakhir. Pesan peringatan darurat pra-isolir otomatis dikirim ke pelanggan.
                  </p>
                </div>
              </div>

              {/* Step 4: Isolir Otomatis */}
              <div className="flex items-start gap-3.5">
                <div className="h-8 w-8 rounded-full bg-rose-100 text-rose-700 font-black text-xs flex items-center justify-center flex-shrink-0 shadow-xs">
                  4
                </div>
                <div className="flex-1 bg-rose-50/50 rounded-xl p-3 border border-rose-200 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-xs text-rose-900">
                      Tanggal {isolationDay} : Eksekusi Isolir Jaringan
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 bg-rose-600 text-white rounded">
                      TERISOLIR
                    </span>
                  </div>
                  <p className="text-[11px] text-rose-800 leading-relaxed">
                    Sistem mengeksekusi isolir PPPoE (traffic dialihkan ke portal reminder). Layanan internet dinonaktifkan sementara hingga dilakukan pembayaran.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Business Policy Card */}
          <div className="bg-gradient-to-br from-slate-900 to-slate-800 rounded-2xl p-5 text-white shadow-md space-y-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-sky-400" />
              <h4 className="font-bold text-xs text-white uppercase tracking-wider">
                Kebijakan Penangguhan Tagihan (PRD)
              </h4>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Pelanggan dengan status <strong className="text-rose-300">TERISOLIR (ISOLATED)</strong> akan ditangguhkan dari pembuatan invoice otomatis di bulan-bulan berikutnya.
            </p>
            <div className="p-3 bg-slate-800/80 rounded-xl border border-slate-700/80 text-[11px] text-slate-300 flex items-start gap-2">
              <Info className="h-4 w-4 text-sky-400 flex-shrink-0 mt-0.5" />
              <span>
                Hal ini mencegah terjadinya tumpukan piutang fiktif pada pelanggan yang sudah lama tidak aktif. Tagihan baru hanya akan aktif kembali setelah pelanggan melunasi tagihan reaktivasi di kasir atau portal.
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
