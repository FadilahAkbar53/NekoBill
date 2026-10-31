import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { Package, Plus, Wifi, Zap, Pencil, Save } from 'lucide-react';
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

  // Edit State
  const [editingPackage, setEditingPackage] = useState<any | null>(null);
  const [editFormData, setEditFormData] = useState({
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

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) =>
      api.put(`/packages/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['packages'] });
      setEditingPackage(null);
    }
  });

  const toggleStatusMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) =>
      api.patch(`/packages/${id}/status`, { isActive }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['packages'] });
    }
  });

  const openEditModal = (pkg: any) => {
    setEditingPackage(pkg);
    setEditFormData({
      name: pkg.name || '',
      speedMbps: pkg.speedMbps || 20,
      monthlyFee: pkg.monthlyFee || 0,
      installationFeeDefault: pkg.installationFeeDefault || 0,
      serviceType: pkg.serviceType || ServiceType.HOME,
      description: pkg.description || ''
    });
  };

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
          <p className="text-xs text-slate-600 mt-0.5">
            Daftar paket internet, kecepatan bandwidth, dan tarif bulanan resmi.
          </p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-sky-600 hover:bg-sky-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-all cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Tambah Paket Baru</span>
        </button>
      </div>

      {/* Packages Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {isLoading ? (
          <div className="col-span-full py-12 text-center text-xs text-slate-500 font-medium">
            Memuat paket layanan...
          </div>
        ) : packages && packages.length > 0 ? (
          packages.map((pkg: any) => (
            <div
              key={pkg.id}
              className={`bg-white rounded-2xl p-6 border-2 transition-all flex flex-col justify-between space-y-5 ${
                pkg.isActive
                  ? 'border-slate-200 shadow-sm hover:border-sky-400'
                  : 'border-slate-300 bg-slate-50/70 opacity-80'
              }`}
            >
              {/* Card Top: Badges, Edit Button & Title */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold tracking-wider uppercase px-2.5 py-1 bg-slate-900 text-white rounded-lg shadow-xs">
                    {pkg.serviceType}
                  </span>

                  <div className="flex items-center gap-2">
                    {/* High Contrast Active Badge */}
                    {pkg.isActive ? (
                      <span className="px-2.5 py-1 bg-emerald-100 text-emerald-900 border border-emerald-300 rounded-full text-[11px] font-extrabold flex items-center gap-1.5 shadow-xs">
                        <span className="h-2 w-2 rounded-full bg-emerald-600 animate-pulse" />
                        <span>AKTIF</span>
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 bg-slate-200 text-slate-700 border border-slate-300 rounded-full text-[11px] font-bold">
                        NONAKTIF
                      </span>
                    )}

                    {/* Tombol Icon Edit di Header Card */}
                    <button
                      type="button"
                      onClick={() => openEditModal(pkg)}
                      title="Edit Paket Layanan"
                      className="p-1.5 text-slate-400 hover:text-sky-600 hover:bg-sky-50 rounded-lg border border-transparent hover:border-sky-200 transition-colors cursor-pointer"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="flex items-start justify-between gap-2 pt-1">
                  <h3 className="font-extrabold text-slate-900 text-lg leading-snug">
                    {pkg.name}
                  </h3>
                  <div className="h-9 w-9 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center font-bold flex-shrink-0">
                    <Wifi className="h-5 w-5" />
                  </div>
                </div>

                {/* Price Display */}
                <div>
                  <div className="text-3xl font-black text-slate-950 tracking-tight">
                    {formatRupiah(pkg.monthlyFee)}
                    <span className="text-xs font-semibold text-slate-500"> / bulan</span>
                  </div>
                  <div className="mt-2">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-sky-50 text-sky-900 border border-sky-300 rounded-lg text-xs font-bold">
                      <Zap className="h-3.5 w-3.5 text-sky-600 fill-sky-600" />
                      <span>Kecepatan Hingga {pkg.speedMbps} Mbps</span>
                    </span>
                  </div>
                </div>

                {/* Description */}
                <p className="text-xs text-slate-700 font-medium leading-relaxed pt-1">
                  {pkg.description || 'Koneksi fiber optik tanpa kuota (unlimited dedicated).'}
                </p>
              </div>

              {/* Card Footer: Installation Fee, Edit Icon & Slide Switch Toggle */}
              <div className="pt-4 border-t border-slate-200 flex items-center justify-between text-xs">
                <div>
                  <span className="text-[11px] text-slate-500 block">Biaya Pasang:</span>
                  <span className="font-bold text-slate-900">
                    {formatRupiah(pkg.installationFeeDefault)}
                  </span>
                </div>

                {/* Right controls: Edit Icon + Modern Slide Switch */}
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => openEditModal(pkg)}
                    title="Edit Paket Ini"
                    className="p-1.5 text-slate-500 hover:text-sky-600 hover:bg-sky-50 rounded-lg border border-slate-200 hover:border-sky-300 transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span className="text-[11px] font-semibold hidden sm:inline">Edit</span>
                  </button>

                  <div className="flex items-center gap-2">
                    <span className={`text-xs font-bold ${pkg.isActive ? 'text-emerald-700' : 'text-slate-500'}`}>
                      {pkg.isActive ? 'Aktif' : 'Nonaktif'}
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={pkg.isActive}
                      title={pkg.isActive ? 'Klik untuk menonaktifkan paket' : 'Klik untuk mengaktifkan paket'}
                      onClick={() => toggleStatusMutation.mutate({ id: pkg.id, isActive: !pkg.isActive })}
                      className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-sky-600 focus:ring-offset-2 ${
                        pkg.isActive ? 'bg-emerald-600' : 'bg-slate-300'
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                          pkg.isActive ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className="col-span-full py-12 text-center text-xs text-slate-500 font-medium">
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

      {/* MODAL EDIT PACKAGE */}
      {editingPackage && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3 border-slate-100">
              <h3 className="font-bold text-slate-800 text-base flex items-center gap-2">
                <Pencil className="h-4 w-4 text-sky-600" />
                <span>Edit Paket Layanan Internet</span>
              </h3>
              <button onClick={() => setEditingPackage(null)} className="text-slate-400 hover:text-slate-600 font-bold">✕</button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                updateMutation.mutate({
                  id: editingPackage.id,
                  data: {
                    ...editFormData,
                    speedMbps: Number(editFormData.speedMbps),
                    monthlyFee: Number(editFormData.monthlyFee),
                    installationFeeDefault: Number(editFormData.installationFeeDefault)
                  }
                });
              }}
              className="space-y-3.5 text-xs"
            >
              <div>
                <label className="block font-bold text-slate-700 mb-1">Nama Paket Layanan</label>
                <input
                  type="text"
                  required
                  value={editFormData.name}
                  onChange={(e) => setEditFormData({ ...editFormData, name: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Kecepatan (Mbps)</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={editFormData.speedMbps}
                    onChange={(e) => setEditFormData({ ...editFormData, speedMbps: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono font-semibold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Peruntukan Layanan</label>
                  <select
                    value={editFormData.serviceType}
                    onChange={(e) => setEditFormData({ ...editFormData, serviceType: e.target.value as ServiceType })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-medium"
                  >
                    <option value={ServiceType.HOME}>Rumah (Home)</option>
                    <option value={ServiceType.BUSINESS}>Usaha (Business)</option>
                    <option value={ServiceType.OFFICE}>Kantor (Office)</option>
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
                    value={editFormData.monthlyFee}
                    onChange={(e) => setEditFormData({ ...editFormData, monthlyFee: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono font-semibold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Biaya Pasang Default</label>
                  <input
                    type="number"
                    required
                    min={0}
                    step={1000}
                    value={editFormData.installationFeeDefault}
                    onChange={(e) => setEditFormData({ ...editFormData, installationFeeDefault: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Deskripsi Paket</label>
                <textarea
                  rows={2}
                  value={editFormData.description}
                  onChange={(e) => setEditFormData({ ...editFormData, description: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingPackage(null)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={updateMutation.isPending}
                  className="px-5 py-2 bg-sky-600 hover:bg-sky-700 text-white font-semibold rounded-xl flex items-center gap-1.5 shadow-sm disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>{updateMutation.isPending ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
