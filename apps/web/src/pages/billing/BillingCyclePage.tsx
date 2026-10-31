import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { Settings, Save, Calendar, CheckCircle2 } from 'lucide-react';
import { BillingCycleMode } from '@isp/shared';

export const BillingCyclePage: React.FC = () => {
  const queryClient = useQueryClient();
  const [successMsg, setSuccessMsg] = useState(false);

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
    }
  }, [configs]);

  const saveMutation = useMutation({
    mutationFn: async (payload: any) => api.post('/billing/cycles', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['billing-cycles'] });
      setSuccessMsg(true);
      setTimeout(() => setSuccessMsg(false), 3000);
    }
  });

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
          <Settings className="h-5 w-5 text-sky-600" />
          <span>Pengaturan Siklus Tagihan ISP</span>
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Aturan tanggal penerbitan tagihan, jatuh tempo, dan masa tenggang isolir.
        </p>
      </div>

      {successMsg && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          <span>Pengaturan siklus penagihan berhasil disimpan!</span>
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          saveMutation.mutate(formData);
        }}
        className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm space-y-5 text-xs"
      >
        <div>
          <label className="block font-bold text-slate-700 mb-1">Mode Siklus Tagihan</label>
          <div className="grid grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={() => setFormData({ ...formData, mode: BillingCycleMode.FIXED_DATE })}
              className={`p-3 rounded-xl border text-left font-medium transition-all ${
                formData.mode === BillingCycleMode.FIXED_DATE
                  ? 'border-sky-500 bg-sky-50/50 text-sky-800'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <div className="font-bold">Tanggal Tetap Bulanan (Rekomendasi)</div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Semua pelanggan ditagih serentak pada tanggal terbit yang sama tiap bulan.
              </div>
            </button>

            <button
              type="button"
              onClick={() => setFormData({ ...formData, mode: BillingCycleMode.ANNIVERSARY })}
              className={`p-3 rounded-xl border text-left font-medium transition-all ${
                formData.mode === BillingCycleMode.ANNIVERSARY
                  ? 'border-sky-500 bg-sky-50/50 text-sky-800'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <div className="font-bold">Mengikuti Tanggal Aktivasi (Anniversary)</div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Pelanggan ditagih pada tanggal yang sama dengan tanggal aktivasi layanan mereka.
              </div>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Tanggal Terbit Tagihan</label>
            <input
              type="number"
              min={1}
              max={28}
              value={formData.issueDay}
              onChange={(e) => setFormData({ ...formData, issueDay: Number(e.target.value) })}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono"
            />
            <span className="text-[11px] text-slate-400 mt-1 block">Tiap tanggal (1-28) per bulan</span>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Jatuh Tempo (+ Hari)</label>
            <input
              type="number"
              min={1}
              max={30}
              value={formData.dueDaysOffset}
              onChange={(e) => setFormData({ ...formData, dueDaysOffset: Number(e.target.value) })}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono"
            />
            <span className="text-[11px] text-slate-400 mt-1 block">Hari setelah tanggal terbit</span>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Masa Tenggang Isolir (Hari)</label>
            <input
              type="number"
              min={0}
              max={30}
              value={formData.gracePeriodDays}
              onChange={(e) => setFormData({ ...formData, gracePeriodDays: Number(e.target.value) })}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono"
            />
            <span className="text-[11px] text-slate-400 mt-1 block">Toleransi sebelum isolir aktif</span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Denda Keterlambatan (Rp)</label>
            <input
              type="number"
              min={0}
              step={1000}
              value={formData.penaltyAmount}
              onChange={(e) => setFormData({ ...formData, penaltyAmount: Number(e.target.value) })}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono"
            />
            <span className="text-[11px] text-slate-400 mt-1 block">Opsional (isi 0 jika tidak ada)</span>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Pajak PPN (%)</label>
            <input
              type="number"
              min={0}
              max={100}
              value={formData.taxPercentage}
              onChange={(e) => setFormData({ ...formData, taxPercentage: Number(e.target.value) })}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono"
            />
            <span className="text-[11px] text-slate-400 mt-1 block">Opsional (isi 0 jika bebas PPN)</span>
          </div>
        </div>

        <div className="pt-3 flex justify-end">
          <button
            type="submit"
            disabled={saveMutation.isPending}
            className="px-5 py-2.5 bg-sky-600 hover:bg-sky-700 text-white rounded-xl font-semibold flex items-center gap-2 shadow-sm disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            <span>{saveMutation.isPending ? 'Menyimpan...' : 'Simpan Pengaturan Siklus'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};

