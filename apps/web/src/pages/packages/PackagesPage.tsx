import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { Package, Plus, CheckCircle, XCircle, Wifi } from 'lucide-react';
import { ServiceType } from '@isp/shared';

export const PackagesPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [showAddModal, setShowAddModal] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    speedMbps: 20,
    monthlyFee: 150000,
    installationFeeDefault: 100000,
    serviceType: ServiceType.HOME,
    description: ''
  });

  const { data: packages, isLoading } = useQuery({
    queryKey: ['packages'],
    queryFn: async () => (await api.get('/packages')).data.data
  });

  const createMutation = useMutation({
    mutationFn: async (payload: any) => api.post('/packages', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['packages'] });
      setShowAddModal(false);
      setFormData({
        name: '',
        speedMbps: 20,
        monthlyFee: 150000,
        installationFeeDefault: 100000,
        serviceType: ServiceType.HOME,
        description: ''
      });
    }
  });

  const toggleStatusMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) =>
      api.patch(`/packages/${id}/status`, { isActive }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['packages'] });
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
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Package className="h-5 w-5 text-sky-600" />
            <span>Paket Layanan Internet ISP</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Daftar paket internet, kecepatan bandwidth, dan tarif bulanan resmi.
          </p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-sky-600 hover:bg-sky-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-all"
        >
          <Plus className="h-4 w-4" />
          <span>Tambah Paket Baru</span>
        </button>
      </div>

      {/* Packages Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {isLoading ? (
          <div className="col-span-full py-12 text-center text-xs text-slate-400">Memuat paket...</div>
        ) : packages && packages.length > 0 ? (
          packages.map((pkg: any) => (
            <div
              key={pkg.id}
              className={`bg-white rounded-2xl p-6 border transition-all space-y-4 ${
                pkg.isActive ? 'border-slate-100 shadow-sm' : 'border-slate-200 bg-slate-50/50 opacity-75'
              }`}
            >
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-[10px] font-bold tracking-wider uppercase px-2 py-0.5 bg-sky-50 text-sky-700 rounded-md">
                    {pkg.serviceType}
                  </span>
                  <h3 className="font-bold text-slate-900 text-base mt-2">{pkg.name}</h3>
                </div>
                <div className="h-10 w-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center font-bold">
                  <Wifi className="h-5 w-5" />
                </div>
              </div>

              <div>
                <div className="text-2xl font-black text-slate-900">
                  {formatRupiah(pkg.monthlyFee)}
                  <span className="text-xs font-normal text-slate-500"> / bulan</span>
                </div>
                <div className="text-xs font-semibold text-sky-700 mt-1">
                  Kecepatan Hingga {pkg.speedMbps} Mbps
                </div>
              </div>

              <p className="text-xs text-slate-500 line-clamp-2">
                {pkg.description || 'Koneksi fiber optik tanpa kuota (unlimited).'}
              </p>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="text-slate-500">
                  Biaya Pasang: {formatRupiah(pkg.installationFeeDefault)}
                </span>
                <button
                  onClick={() => toggleStatusMutation.mutate({ id: pkg.id, isActive: !pkg.isActive })}
                  className={`px-3 py-1 rounded-lg font-semibold transition-all ${
                    pkg.isActive
                      ? 'bg-slate-100 text-slate-600 hover:bg-rose-50 hover:text-rose-600'
                      : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                  }`}
                >
                  {pkg.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                </button>
              </div>
            </div>
          ))
        ) : (
          <div className="col-span-full py-12 text-center text-xs text-slate-400">
            Belum ada paket layanan.
          </div>
        )}
      </div>

      {/* Modal Add Package */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3 border-slate-100">
              <h3 className="font-bold text-slate-800 text-base">Tambah Paket Layanan Baru</h3>
              <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-slate-600 font-bold">✕</button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                createMutation.mutate({
                  ...formData,
                  speedMbps: Number(formData.speedMbps),
                  monthlyFee: Number(formData.monthlyFee),
                  installationFeeDefault: Number(formData.installationFeeDefault)
                });
              }}
              className="space-y-3 text-xs"
            >
              <div>
                <label className="block font-bold text-slate-700 mb-1">Nama Paket</label>
                <input
                  type="text"
                  required
                  placeholder="misal: Paket Gaming 50 Mbps"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Kecepatan (Mbps)</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={formData.speedMbps}
                    onChange={(e) => setFormData({ ...formData, speedMbps: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Jenis Layanan</label>
                  <select
                    value={formData.serviceType}
                    onChange={(e) => setFormData({ ...formData, serviceType: e.target.value as ServiceType })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  >
                    <option value={ServiceType.HOME}>Rumah</option>
                    <option value={ServiceType.BUSINESS}>Usaha</option>
                    <option value={ServiceType.OFFICE}>Kantor</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Tarif Bulanan (Rp)</label>
                  <input
                    type="number"
                    required
                    min={0}
                    step={1000}
                    value={formData.monthlyFee}
                    onChange={(e) => setFormData({ ...formData, monthlyFee: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Biaya Pasang Default</label>
                  <input
                    type="number"
                    required
                    min={0}
                    step={1000}
                    value={formData.installationFeeDefault}
                    onChange={(e) => setFormData({ ...formData, installationFeeDefault: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Deskripsi Paket</label>
                <textarea
                  rows={2}
                  placeholder="Keterangan fitur paket..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button type="button" onClick={() => setShowAddModal(false)} className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl">Batal</button>
                <button type="submit" disabled={createMutation.isPending} className="px-4 py-2 bg-sky-600 text-white rounded-xl font-semibold">
                  {createMutation.isPending ? 'Menyimpan...' : 'Simpan Paket'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

