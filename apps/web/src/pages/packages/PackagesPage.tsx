import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { UPLOAD_RULES, validateSelectedFile } from '../../lib/uploadValidation';
import { Package, Plus, Wifi, Zap, Pencil, Save, Trash2, Upload, QrCode, X, Eye, Download, MapPin } from 'lucide-react';
import { ServiceType } from '@isp/shared';
import { downloadQrisImage } from '../../components/common/QrisCard';

export const PackagesPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [showAddModal, setShowAddModal] = useState(false);
  const [uploadingAddQr, setUploadingAddQr] = useState(false);
  const [uploadingEditQr, setUploadingEditQr] = useState(false);
  const [previewQr, setPreviewQr] = useState<{ url: string; title: string } | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [regionFilter, setRegionFilter] = useState<string>('ALL');
  const [formData, setFormData] = useState({
    name: '',
    speedMbps: 20,
    monthlyFee: 150000,
    installationFeeDefault: 100000,
    serviceType: ServiceType.HOME,
    description: '',
    qrisImageUrl: '',
    regionIds: [] as string[]
  });

  // Edit State
  const [editingPackage, setEditingPackage] = useState<any | null>(null);
  const [editFormData, setEditFormData] = useState({
    name: '',
    speedMbps: 20,
    monthlyFee: 150000,
    installationFeeDefault: 100000,
    serviceType: ServiceType.HOME,
    description: '',
    qrisImageUrl: '',
    regionIds: [] as string[]
  });

  const handlePackageQrUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    mode: 'add' | 'edit'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validationError = validateSelectedFile('PACKAGE_QRIS', file);
    if (validationError) {
      setModalError(validationError);
      e.target.value = '';
      return;
    }

    setModalError(null);
    const uploadData = new FormData();
    uploadData.append('category', 'PACKAGE_QRIS');
    const pkgName = mode === 'add' ? formData.name : editFormData.name;
    if (pkgName.trim()) {
      uploadData.append('itemName', pkgName.trim());
    }
    uploadData.append('file', file);

    if (mode === 'add') setUploadingAddQr(true);
    else setUploadingEditQr(true);

    try {
      const res = await api.post('/upload', uploadData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      const url = res.data.data.url;
      if (mode === 'add') {
        setFormData((prev) => ({ ...prev, qrisImageUrl: url }));
      } else {
        setEditFormData((prev) => ({ ...prev, qrisImageUrl: url }));
      }
    } catch (err: any) {
      alert(err.response?.data?.message || 'Gagal mengunggah template QRIS paket');
    } finally {
      e.target.value = '';
      if (mode === 'add') setUploadingAddQr(false);
      else setUploadingEditQr(false);
    }
  };

  const { data: regionsData } = useQuery({
    queryKey: ['network-regions'],
    queryFn: async () => (await api.get('/network/regions')).data.data
  });

  const { data: packages, isLoading } = useQuery({
    queryKey: ['packages', regionFilter],
    queryFn: async () =>
      (
        await api.get('/packages', {
          params: regionFilter !== 'ALL' ? { regionId: regionFilter } : undefined
        })
      ).data.data
  });

  const createMutation = useMutation({
    mutationFn: async (payload: any) => api.post('/packages', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['packages'] });
      setModalError(null);
      setShowAddModal(false);
      setFormData({
        name: '',
        speedMbps: 20,
        monthlyFee: 150000,
        installationFeeDefault: 100000,
        serviceType: ServiceType.HOME,
        description: '',
        qrisImageUrl: '',
        regionIds: []
      });
    },
    onError: (err: any) => {
      setModalError(err.response?.data?.message || err.message || 'Gagal menyimpan paket layanan');
    }
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) =>
      api.put(`/packages/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['packages'] });
      setModalError(null);
      setEditingPackage(null);
    },
    onError: (err: any) => {
      setModalError(err.response?.data?.message || err.message || 'Gagal memperbarui paket layanan');
    }
  });

  const toggleStatusMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) =>
      api.patch(`/packages/${id}/status`, { isActive }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['packages'] });
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || err.message || 'Gagal mengubah status paket layanan');
    }
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => api.delete(`/packages/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['packages'] });
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || err.message || 'Gagal menghapus paket layanan');
    }
  });

  const openEditModal = (pkg: any) => {
    setModalError(null);
    setEditingPackage(pkg);
    setEditFormData({
      name: pkg.name || '',
      speedMbps: pkg.speedMbps || 20,
      monthlyFee: pkg.monthlyFee || 0,
      installationFeeDefault: pkg.installationFeeDefault || 0,
      serviceType: pkg.serviceType || ServiceType.HOME,
      description: pkg.description || '',
      qrisImageUrl: pkg.qrisImageUrl || '',
      regionIds: Array.isArray(pkg.regionIds) ? pkg.regionIds : []
    });
  };

  /** Shared region scope selector (Global vs Multi-Region) for Add & Edit modals. */
  const renderRegionScopeField = (mode: 'add' | 'edit') => {
    const selectedIds = mode === 'add' ? formData.regionIds : editFormData.regionIds;
    const isGlobal = selectedIds.length === 0;
    const setIds = (nextIds: string[]) => {
      if (mode === 'add') {
        setFormData((prev) => ({ ...prev, regionIds: nextIds }));
      } else {
        setEditFormData((prev) => ({ ...prev, regionIds: nextIds }));
      }
    };
    const toggleRegion = (rid: string) => {
      setIds(
        selectedIds.includes(rid)
          ? selectedIds.filter((id) => id !== rid)
          : [...selectedIds, rid]
      );
    };

    return (
      <div className="p-3 rounded-xl bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 space-y-2">
        <label className="font-bold text-neutral-900 dark:text-neutral-200 flex items-center gap-1.5">
          <MapPin className="h-3.5 w-3.5 text-[#FC4C13]" />
          <span>Cakupan Wilayah Layanan</span>
        </label>
        <div className="flex items-center gap-2 text-[11px]">
          <button
            type="button"
            onClick={() => setIds([])}
            className={`px-2.5 py-1 rounded-lg border font-semibold cursor-pointer transition-colors ${
              isGlobal
                ? 'bg-[#FC4C13] text-white border-[#FC4C13]'
                : 'bg-white dark:bg-[#222] text-neutral-700 dark:text-neutral-300 border-neutral-200 dark:border-neutral-700'
            }`}
          >
            Semua Wilayah (Global)
          </button>
          <span className="text-neutral-500 dark:text-neutral-400">
            {isGlobal
              ? 'Tersedia di seluruh wilayah'
              : `Khusus ${selectedIds.length} wilayah terpilih`}
          </span>
        </div>
        {regionsData && regionsData.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {regionsData.map((r: any) => {
              const checked = selectedIds.includes(r.id);
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => toggleRegion(r.id)}
                  className={`px-2 py-1 rounded-md text-[11px] font-medium border cursor-pointer transition-colors ${
                    checked
                      ? 'bg-[#FC4C13]/15 border-[#FC4C13] text-[#FC4C13] font-semibold'
                      : 'bg-white dark:bg-[#1E1E1E] border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:border-neutral-400'
                  }`}
                >
                  {checked ? '✓ ' : ''}{r.name}
                </button>
              );
            })}
          </div>
        )}
        <p className="text-[10px] text-neutral-500 dark:text-neutral-400">
          Klik wilayah tertentu untuk membatasi paket ini hanya bagi wilayah tersebut (kosong = Global).
        </p>
      </div>
    );
  };

  /** Shared QRIS Dinamis upload + pre-save preview block for Add & Edit package modals. */
  const renderPackageQrField = (mode: 'add' | 'edit') => {
    const qrUrl = mode === 'add' ? formData.qrisImageUrl : editFormData.qrisImageUrl;
    const pkgName = (mode === 'add' ? formData.name : editFormData.name).trim() || 'Paket Layanan';
    const isUploading = mode === 'add' ? uploadingAddQr : uploadingEditQr;

    const clearQr = () => {
      if (mode === 'add') {
        setFormData((prev) => ({ ...prev, qrisImageUrl: '' }));
      } else {
        setEditFormData((prev) => ({ ...prev, qrisImageUrl: '' }));
      }
    };

    return (
      <div className="p-3 rounded-xl bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 space-y-2">
        <label className="font-bold text-neutral-900 dark:text-neutral-200 flex items-center gap-1.5">
          <QrCode className="h-3.5 w-3.5 text-[#FC4C13]" />
          <span>Template QRIS Dinamis Paket (Opsional)</span>
        </label>
        <p className="text-[11px] text-neutral-600 dark:text-neutral-400">
          Jika diunggah, pelanggan paket ini otomatis diarahkan ke QRIS Dinamis paket saat membayar. Jika kosong, fallback ke QRIS Statis metode pembayaran.
        </p>
        <div className="flex flex-wrap items-center gap-2.5">
          {qrUrl && (
            <div className="relative h-16 w-16 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white overflow-hidden flex-shrink-0 group">
              <button
                type="button"
                onClick={() => setPreviewQr({ url: qrUrl, title: `Preview QRIS · ${pkgName}` })}
                className="h-full w-full block cursor-pointer"
                title="Klik untuk perbesar / lihat gambar QRIS"
              >
                <img src={qrUrl} alt="QR Dinamis" className="h-full w-full object-contain p-0.5" />
                <span className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                  <Eye className="h-4 w-4" />
                </span>
              </button>
              <button
                type="button"
                onClick={clearQr}
                className="absolute top-0.5 right-0.5 bg-black/75 hover:bg-rose-600 text-white rounded-full p-0.5 cursor-pointer z-10"
                title="Hapus QRIS"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          )}

          <label className="flex items-center gap-1.5 px-3 py-2 bg-white dark:bg-[#222222] hover:bg-neutral-100 dark:hover:bg-[#2c2c2c] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs font-semibold cursor-pointer">
            <Upload className="h-3.5 w-3.5 text-[#FC4C13]" />
            <span>
              {isUploading ? 'Mengunggah...' : qrUrl ? 'Ganti QRIS Paket' : 'Upload QRIS Paket'}
            </span>
            <input
              type="file"
              accept={UPLOAD_RULES.PACKAGE_QRIS.acceptAttr}
              onChange={(e) => handlePackageQrUpload(e, mode)}
              disabled={isUploading}
              className="hidden"
            />
          </label>

          {qrUrl && (
            <button
              type="button"
              onClick={() => setPreviewQr({ url: qrUrl, title: `Preview QRIS · ${pkgName}` })}
              className="flex items-center gap-1.5 px-3 py-2 bg-white dark:bg-[#222222] hover:bg-neutral-100 dark:hover:bg-[#2c2c2c] border border-neutral-200 dark:border-neutral-700 text-neutral-900 dark:text-neutral-100 rounded-xl text-xs font-semibold cursor-pointer"
            >
              <Eye className="h-3.5 w-3.5 text-[#FC4C13]" />
              <span>Lihat Gambar</span>
            </button>
          )}
        </div>
        <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
          {UPLOAD_RULES.PACKAGE_QRIS.hintText}
        </p>
      </div>
    );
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
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-neutral-200 dark:border-neutral-800">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#FC4C13]">
            Katalog Layanan
          </p>
          <h2 className="text-2xl font-semibold tracking-tight text-neutral-950 dark:text-white mt-0.5">
            Paket Layanan Internet ISP
          </h2>
          <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-0.5">
            Daftar paket internet, kecepatan bandwidth, dan tarif bulanan resmi.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value)}
            className="px-3 py-2 bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-800 rounded-lg text-xs font-medium text-neutral-950 dark:text-white"
            title="Filter paket berdasarkan wilayah"
          >
            <option value="ALL">Semua Cakupan Wilayah</option>
            <option value="GLOBAL">Khusus Paket Global</option>
            {(regionsData || []).map((r: any) => (
              <option key={r.id} value={r.id}>
                Wilayah: {r.name}
              </option>
            ))}
          </select>
          <button
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#FC4C13] hover:bg-[#e0400d] text-white rounded-lg text-xs font-medium transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Tambah Paket Baru</span>
          </button>
        </div>
      </div>

      {/* Packages Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {isLoading ? (
          <div className="col-span-full py-12 text-center text-xs text-neutral-600 dark:text-neutral-400 font-medium">
            Memuat paket layanan...
          </div>
        ) : packages && packages.length > 0 ? (
          packages.map((pkg: any) => (
            <div
              key={pkg.id}
              className={`bg-white dark:bg-[#1D1D1D] rounded-xl p-6 border transition-colors flex flex-col justify-between space-y-5 ${pkg.isActive
                ? 'border-neutral-200 dark:border-neutral-800 hover:border-[#1D1D1D] dark:hover:border-neutral-500'
                : 'border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#202020] opacity-75'
                }`}
            >
              {/* Card Top: Badges, Edit Button & Title */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold tracking-wider uppercase px-2.5 py-0.5 bg-[#FC4C13] text-white rounded-md">
                    {pkg.serviceType}
                  </span>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditModal(pkg)}
                      title="Edit Paket Layanan"
                      className="p-1.5 text-neutral-600 dark:text-neutral-400 hover:text-[#FC4C13] hover:bg-neutral-100 dark:hover:bg-[#262626] rounded-lg transition-colors cursor-pointer"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (
                          window.confirm(
                            `Apakah Anda yakin ingin menghapus paket "${pkg.name}"? Paket hanya bisa dihapus jika tidak digunakan oleh pelanggan aktif.`
                          )
                        ) {
                          deleteMutation.mutate(pkg.id);
                        }
                      }}
                      disabled={deleteMutation.isPending}
                      title="Hapus Paket Layanan"
                      className="p-1.5 text-neutral-600 dark:text-neutral-400 hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>

                    {pkg.isActive ? (
                      <span className="px-2.5 py-0.5 bg-emerald-100 dark:bg-emerald-500/15 text-emerald-900 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-500/30 rounded-full text-[11px] font-bold flex items-center gap-1.5">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        <span>AKTIF</span>
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 bg-neutral-200 dark:bg-neutral-700 text-neutral-600 dark:text-neutral-400 border border-neutral-200 dark:border-neutral-700 rounded-full text-[11px] font-semibold">
                        NONAKTIF
                      </span>
                    )}
                  </div>
                </div>

                <div className="pt-1">
                  <h3 className="font-semibold text-neutral-950 dark:text-white text-lg leading-snug">
                    {pkg.name}
                  </h3>
                </div>

                {/* Price Display */}
                <div>
                  <div className="text-3xl font-semibold text-neutral-950 dark:text-white tracking-tight tabular-nums">
                    {formatRupiah(pkg.monthlyFee)}
                    <span className="text-xs font-normal text-neutral-600 dark:text-neutral-400"> / bulan</span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-neutral-100 dark:bg-[#262626] text-neutral-950 dark:text-white border border-neutral-200 dark:border-neutral-800 rounded-md text-xs font-medium">
                      <Zap className="h-3.5 w-3.5 text-[#FC4C13]" />
                      <span>Kecepatan Hingga {pkg.speedMbps} Mbps</span>
                    </span>
                    {pkg.qrisImageUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewQr({
                            url: pkg.qrisImageUrl,
                            title: `QRIS Dinamis · ${pkg.name}`
                          })
                        }
                        className="inline-flex items-center gap-1 px-2 py-1 bg-emerald-100 dark:bg-emerald-500/15 hover:bg-emerald-200 dark:hover:bg-emerald-500/25 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30 rounded-md text-[10px] font-bold cursor-pointer transition-colors"
                        title="Klik untuk melihat gambar QRIS"
                      >
                        <QrCode className="h-3 w-3" />
                        <span>QRIS Dinamis</span>
                        <Eye className="h-2.5 w-2.5 ml-0.5" />
                      </button>
                    )}
                    {pkg.regions && pkg.regions.length > 0 ? (
                      <span
                        className="inline-flex items-center gap-1 px-2 py-1 bg-sky-50 dark:bg-sky-500/10 text-sky-800 dark:text-sky-300 border border-sky-200 dark:border-sky-500/30 rounded-md text-[10px] font-semibold"
                        title={pkg.regions.map((r: any) => r.name).join(', ')}
                      >
                        <MapPin className="h-3 w-3" />
                        <span>Khusus: {pkg.regions.map((r: any) => r.name).join(', ')}</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-1 bg-neutral-100 dark:bg-[#262626] text-neutral-600 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700 rounded-md text-[10px] font-medium">
                        <MapPin className="h-3 w-3" />
                        <span>Semua Wilayah</span>
                      </span>
                    )}
                  </div>
                </div>

                {/* Description */}
                <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed pt-1">
                  {pkg.description || 'Koneksi fiber optik tanpa kuota (unlimited dedicated).'}
                </p>
              </div>

              {/* Card Footer */}
              <div className="pt-4 border-t border-neutral-200 dark:border-neutral-800 flex items-center justify-between text-xs">
                <div>
                  <span className="text-[11px] text-neutral-600 dark:text-neutral-400 block">Biaya Pasang:</span>
                  <span className="font-semibold text-neutral-950 dark:text-white tabular-nums">
                    {formatRupiah(pkg.installationFeeDefault)}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <span className={`text-xs font-semibold ${pkg.isActive ? 'text-emerald-800 dark:text-emerald-300' : 'text-neutral-600 dark:text-neutral-400'}`}>
                    {pkg.isActive ? 'Aktif' : 'Nonaktif'}
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={pkg.isActive}
                    title={pkg.isActive ? 'Klik untuk menonaktifkan paket' : 'Klik untuk mengaktifkan paket'}
                    onClick={() => toggleStatusMutation.mutate({ id: pkg.id, isActive: !pkg.isActive })}
                    className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${pkg.isActive ? 'bg-emerald-500' : 'bg-neutral-300 dark:bg-neutral-600'
                      }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white dark:bg-[#1D1D1D] shadow-xs ring-0 transition duration-200 ease-in-out ${pkg.isActive ? 'translate-x-5' : 'translate-x-0'
                        }`}
                    />
                  </button>
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className="col-span-full py-12 text-center text-xs text-neutral-600 dark:text-neutral-400 font-medium">
            Belum ada paket layanan.
          </div>
        )}
      </div>

      {/* Modal Add Package */}
      {showAddModal && createPortal(
        <div className="fixed inset-0 z-[100] bg-slate-900/50 dark:bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1D1D1D] rounded-2xl max-w-lg w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 shrink-0">
              <h3 className="font-bold text-neutral-950 dark:text-neutral-100 text-base">Tambah Paket Layanan Baru</h3>
              <button onClick={() => { setModalError(null); setShowAddModal(false); }} className="text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white font-bold cursor-pointer">✕</button>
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
              className="flex flex-col flex-1 min-h-0 text-xs"
            >
              <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3">
              <div>
                <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Nama Paket</label>
                <input
                  type="text"
                  required
                  placeholder="misal: Paket Gaming 50 Mbps"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Kecepatan (Mbps)</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={formData.speedMbps}
                    onChange={(e) => setFormData({ ...formData, speedMbps: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Jenis Layanan</label>
                  <select
                    value={formData.serviceType}
                    onChange={(e) => setFormData({ ...formData, serviceType: e.target.value as ServiceType })}
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl"
                  >
                    <option value={ServiceType.HOME}>Rumah</option>
                    <option value={ServiceType.BUSINESS}>Usaha</option>
                    <option value={ServiceType.OFFICE}>Kantor</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Tarif Bulanan (Rp)</label>
                  <input
                    type="number"
                    required
                    min={1000}
                    step={1000}
                    value={formData.monthlyFee}
                    onChange={(e) => setFormData({ ...formData, monthlyFee: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Biaya Pasang Default</label>
                  <input
                    type="number"
                    required
                    min={0}
                    step={1000}
                    value={formData.installationFeeDefault}
                    onChange={(e) => setFormData({ ...formData, installationFeeDefault: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Deskripsi Paket</label>
                <textarea
                  rows={2}
                  placeholder="Keterangan fitur paket..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl"
                />
              </div>

              {/* Template QRIS Dinamis Paket (Opsional) */}
              {/* Cakupan Wilayah Layanan */}
              {renderRegionScopeField('add')}

              {/* Template QRIS Dinamis Paket (Opsional) */}
              {renderPackageQrField('add')}

              {modalError && showAddModal && (
                <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-medium">
                  {modalError}
                </div>
              )}
              </div>

              <div className="px-6 py-3.5 border-t border-neutral-200 dark:border-neutral-800 flex justify-end gap-2 shrink-0 bg-white dark:bg-[#1D1D1D]">
                <button type="button" onClick={() => { setModalError(null); setShowAddModal(false); }} className="px-4 py-2 bg-white hover:bg-neutral-50 dark:hover:bg-neutral-200 text-neutral-950 font-semibold rounded-xl cursor-pointer">Batal</button>
                <button type="submit" disabled={createMutation.isPending || uploadingAddQr} className="px-4 py-2 bg-[#FC4C13] text-white rounded-xl font-semibold cursor-pointer disabled:opacity-50">
                  {createMutation.isPending ? 'Menyimpan...' : 'Simpan Paket'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL EDIT PACKAGE */}
      {editingPackage && createPortal(
        <div className="fixed inset-0 z-[100] bg-slate-900/50 dark:bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1D1D1D] rounded-2xl max-w-lg w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 shrink-0">
              <h3 className="font-bold text-neutral-950 dark:text-neutral-100 text-base flex items-center gap-2">
                <Pencil className="h-4 w-4 text-[#FC4C13]" />
                <span>Edit Paket Layanan Internet</span>
              </h3>
              <button onClick={() => { setModalError(null); setEditingPackage(null); }} className="text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white font-bold cursor-pointer">✕</button>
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
              className="flex flex-col flex-1 min-h-0 text-xs"
            >
              <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3.5">
              <div>
                <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Nama Paket Layanan</label>
                <input
                  type="text"
                  required
                  value={editFormData.name}
                  onChange={(e) => setEditFormData({ ...editFormData, name: e.target.value })}
                  className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl font-medium focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Kecepatan (Mbps)</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={editFormData.speedMbps}
                    onChange={(e) => setEditFormData({ ...editFormData, speedMbps: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl font-mono font-semibold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Peruntukan Layanan</label>
                  <select
                    value={editFormData.serviceType}
                    onChange={(e) => setEditFormData({ ...editFormData, serviceType: e.target.value as ServiceType })}
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl font-medium"
                  >
                    <option value={ServiceType.HOME}>Rumah (Home)</option>
                    <option value={ServiceType.BUSINESS}>Usaha (Business)</option>
                    <option value={ServiceType.OFFICE}>Kantor (Office)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Tarif Bulanan (Rp)</label>
                  <input
                    type="number"
                    required
                    min={1000}
                    step={1000}
                    value={editFormData.monthlyFee}
                    onChange={(e) => setEditFormData({ ...editFormData, monthlyFee: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl font-mono font-semibold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Biaya Pasang Default</label>
                  <input
                    type="number"
                    required
                    min={0}
                    step={1000}
                    value={editFormData.installationFeeDefault}
                    onChange={(e) => setEditFormData({ ...editFormData, installationFeeDefault: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Deskripsi Paket</label>
                <textarea
                  rows={2}
                  value={editFormData.description}
                  onChange={(e) => setEditFormData({ ...editFormData, description: e.target.value })}
                  className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl"
                />
              </div>

              {/* Cakupan Wilayah Layanan */}
              {renderRegionScopeField('edit')}

              {/* Template QRIS Dinamis Paket (Opsional) */}
              {renderPackageQrField('edit')}

              {modalError && editingPackage && (
                <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-medium">
                  {modalError}
                </div>
              )}
              </div>

              <div className="px-6 py-3.5 border-t border-neutral-200 dark:border-neutral-800 flex justify-end gap-2 shrink-0 bg-white dark:bg-[#1D1D1D]">
                <button
                  type="button"
                  onClick={() => {
                    setModalError(null);
                    setEditingPackage(null);
                  }}
                  className="px-4 py-2 bg-white hover:bg-neutral-50 dark:hover:bg-neutral-200 text-neutral-950 font-semibold rounded-xl cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={updateMutation.isPending || uploadingEditQr}
                  className="px-5 py-2 bg-[#FC4C13] hover:bg-[#e0400d] text-white font-semibold rounded-xl flex items-center gap-1.5 shadow-sm disabled:opacity-50 cursor-pointer"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>{updateMutation.isPending ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL PREVIEW QRIS */}
      {previewQr && createPortal(
        <div
          className="fixed inset-0 z-[110] bg-slate-900/60 dark:bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreviewQr(null)}
        >
          <div
            className="bg-white dark:bg-[#1D1D1D] rounded-2xl max-w-sm w-full p-5 shadow-2xl border border-neutral-200 dark:border-neutral-800 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b pb-3 border-neutral-200 dark:border-neutral-800">
              <h3 className="font-bold text-neutral-950 dark:text-neutral-100 text-sm flex items-center gap-2 truncate">
                <QrCode className="h-4 w-4 text-[#FC4C13] flex-shrink-0" />
                <span className="truncate">{previewQr.title}</span>
              </h3>
              <button
                type="button"
                onClick={() => setPreviewQr(null)}
                className="text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="bg-white p-3 rounded-xl border border-neutral-200 flex items-center justify-center">
              <img
                src={previewQr.url}
                alt={previewQr.title}
                className="max-h-72 w-full object-contain mx-auto"
              />
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => downloadQrisImage(previewQr.url, previewQr.title)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-neutral-100 dark:bg-[#262626] hover:bg-neutral-200 dark:hover:bg-[#333333] text-neutral-900 dark:text-neutral-100 text-xs font-semibold rounded-xl cursor-pointer"
              >
                <Download className="h-3.5 w-3.5 text-[#FC4C13]" />
                <span>Download QR</span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewQr(null)}
                className="px-4 py-2 bg-[#FC4C13] hover:bg-[#e0400d] text-white text-xs font-semibold rounded-xl cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
