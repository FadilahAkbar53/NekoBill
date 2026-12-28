import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { UPLOAD_RULES, validateSelectedFile } from '../../lib/uploadValidation';
import {
  CreditCard,
  Plus,
  Building2,
  QrCode,
  Wallet,
  Coins,
  CheckCircle2,
  XCircle,
  Edit2,
  Power,
  Upload,
  Eye,
  Info,
  Copy,
  Check,
  Smartphone,
  Landmark,
  ChevronUp,
  ChevronDown,
  Hash,
  Trash2
} from 'lucide-react';
import { PaymentMethodType } from '@isp/shared';

export const PaymentMethodsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<string>('ALL');
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingMethod, setEditingMethod] = useState<any | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [uploadingQr, setUploadingQr] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    name: '',
    type: PaymentMethodType.BANK_TRANSFER,
    provider: 'BCA',
    accountNumber: '',
    accountHolder: '',
    qrImageUrl: '',
    instructions: '',
    displayOrder: 0,
    isActive: true
  });

  // Queries
  const { data: methods, isLoading } = useQuery({
    queryKey: ['payment-methods-admin'],
    queryFn: async () => (await api.get('/payments/methods')).data.data
  });

  // Mutations
  const createMutation = useMutation({
    mutationFn: async (payload: any) => api.post('/payments/methods', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payment-methods-admin'] });
      queryClient.invalidateQueries({ queryKey: ['payment-methods'] });
      handleCloseModal();
    }
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: any }) =>
      api.put(`/payments/methods/${id}`, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payment-methods-admin'] });
      queryClient.invalidateQueries({ queryKey: ['payment-methods'] });
      handleCloseModal();
    }
  });

  const toggleStatusMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) =>
      api.patch(`/payments/methods/${id}/status`, { isActive }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payment-methods-admin'] });
      queryClient.invalidateQueries({ queryKey: ['payment-methods'] });
    }
  });

  const moveMutation = useMutation({
    mutationFn: async ({ id, direction }: { id: string; direction: 'up' | 'down' }) =>
      api.patch(`/payments/methods/${id}/move`, { direction }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payment-methods-admin'] });
      queryClient.invalidateQueries({ queryKey: ['payment-methods'] });
    }
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => api.delete(`/payments/methods/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payment-methods-admin'] });
      queryClient.invalidateQueries({ queryKey: ['payment-methods'] });
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || err.message || 'Gagal menghapus metode pembayaran');
    }
  });

  const handleOpenAddModal = () => {
    setEditingMethod(null);
    setFormData({
      name: '',
      type: PaymentMethodType.BANK_TRANSFER,
      provider: 'BCA',
      accountNumber: '',
      accountHolder: '',
      qrImageUrl: '',
      instructions: 'Transfer tepat sesuai nominal tagihan dan simpan bukti transfer untuk diunggah.',
      displayOrder: (methods?.length || 0) + 1,
      isActive: true
    });
    setShowAddModal(true);
  };

  const handleOpenEditModal = (pm: any) => {
    setEditingMethod(pm);
    setFormData({
      name: pm.name || '',
      type: pm.type || PaymentMethodType.BANK_TRANSFER,
      provider: pm.provider || '',
      accountNumber: pm.accountNumber || '',
      accountHolder: pm.accountHolder || '',
      qrImageUrl: pm.qrImageUrl || '',
      instructions: pm.instructions || '',
      displayOrder: pm.displayOrder || 0,
      isActive: pm.isActive ?? true
    });
    setShowAddModal(true);
  };

  const handleCloseModal = () => {
    setShowAddModal(false);
    setEditingMethod(null);
  };

  const handleQrUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validationError = validateSelectedFile('PAYMENT_METHOD_QRIS', file);
    if (validationError) {
      alert(validationError);
      e.target.value = '';
      return;
    }

    const uploadData = new FormData();
    uploadData.append('category', 'PAYMENT_METHOD_QRIS');
    if (formData.name || formData.provider) {
      uploadData.append('itemName', formData.name || formData.provider);
    }
    uploadData.append('file', file);
    setUploadingQr(true);

    try {
      const res = await api.post('/upload', uploadData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setFormData((prev) => ({ ...prev, qrImageUrl: res.data.data.url }));
    } catch (err: any) {
      alert(err.response?.data?.message || 'Gagal mengunggah gambar QRIS');
    } finally {
      e.target.value = '';
      setUploadingQr(false);
    }
  };

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.type === PaymentMethodType.QRIS_STATIC && !formData.qrImageUrl.trim()) {
      alert('Gambar QRIS Statis wajib diunggah sebagai QRIS backup untuk metode pembayaran ini.');
      return;
    }
    if (editingMethod) {
      updateMutation.mutate({ id: editingMethod.id, payload: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  // Filtered methods
  const filteredMethods = methods?.filter((pm: any) => {
    if (activeTab === 'ALL') return true;
    if (activeTab === 'BANK') return pm.type === PaymentMethodType.BANK_TRANSFER;
    if (activeTab === 'EWALLET') return pm.type === PaymentMethodType.EWALLET;
    if (activeTab === 'QRIS') return pm.type === PaymentMethodType.QRIS_STATIC;
    if (activeTab === 'CASH') return pm.type === PaymentMethodType.CASH;
    return true;
  });

  const activeCount = methods?.filter((pm: any) => pm.isActive).length || 0;
  const inactiveCount = methods?.filter((pm: any) => !pm.isActive).length || 0;

  const getTypeIcon = (type: PaymentMethodType) => {
    switch (type) {
      case PaymentMethodType.BANK_TRANSFER:
        return <Landmark className="h-5 w-5 text-[#FC4C13]" />;
      case PaymentMethodType.EWALLET:
        return <Smartphone className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />;
      case PaymentMethodType.QRIS_STATIC:
        return <QrCode className="h-5 w-5 text-[#FC4C13]" />;
      case PaymentMethodType.CASH:
        return <Coins className="h-5 w-5 text-amber-600 dark:text-amber-400" />;
      default:
        return <Wallet className="h-5 w-5 text-neutral-800 dark:text-neutral-300" />;
    }
  };

  const getTypeBadge = (type: PaymentMethodType) => {
    switch (type) {
      case PaymentMethodType.BANK_TRANSFER:
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-sky-100 dark:bg-sky-500/15 text-sky-800 dark:text-sky-300">Transfer Bank</span>;
      case PaymentMethodType.EWALLET:
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300">E-Wallet</span>;
      case PaymentMethodType.QRIS_STATIC:
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-neutral-100 dark:bg-[#262626] text-neutral-900 dark:text-neutral-200">QRIS Statis</span>;
      case PaymentMethodType.CASH:
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300">Tunai / Loket</span>;
      default:
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-neutral-100 dark:bg-[#262626] text-neutral-950 dark:text-neutral-100">{type}</span>;
    }
  };

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4 pb-4 border-b border-neutral-200 dark:border-neutral-800">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#FC4C13]">
            Rekening & Saluran Bayar
          </p>
          <h1 className="text-2xl font-semibold text-neutral-950 dark:text-white tracking-tight mt-0.5">
            Metode & Rekening Pembayaran ISP
          </h1>
          <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-0.5">
            Kelola rekening bank resmi, nomor dompet digital, dan kode QRIS untuk penagihan serta portal pelanggan.
          </p>
        </div>

        <button
          onClick={handleOpenAddModal}
          className="flex items-center gap-2 px-4 py-2 bg-[#FC4C13] hover:bg-[#e0400d] text-white rounded-lg text-xs font-medium transition-colors cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Tambah Metode Baru</span>
        </button>
      </div>

      {/* Summary Strip */}
      <div className="bg-white dark:bg-[#1D1D1D] rounded-xl border border-neutral-200 dark:border-neutral-800 grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-neutral-200 dark:divide-neutral-800">
        <div className="p-4">
          <div className="text-xs font-medium text-neutral-600 dark:text-neutral-400">Total Metode Terdaftar</div>
          <div className="text-2xl font-semibold text-neutral-950 dark:text-white mt-1 tabular-nums">{methods?.length || 0}</div>
        </div>

        <div className="p-4">
          <div className="text-xs font-medium text-neutral-600 dark:text-neutral-400">Aktif di Portal Pelanggan</div>
          <div className="text-2xl font-semibold text-emerald-800 dark:text-emerald-300 mt-1 tabular-nums">{activeCount}</div>
        </div>

        <div className="p-4">
          <div className="text-xs font-medium text-neutral-600 dark:text-neutral-400">Dinonaktifkan (Disembunyikan)</div>
          <div className="text-2xl font-semibold text-neutral-600 dark:text-neutral-400 mt-1 tabular-nums">{inactiveCount}</div>
        </div>
      </div>

      {/* Underline Filter Tabs */}
      <div className="flex flex-wrap items-center gap-6 border-b border-neutral-200 dark:border-neutral-800 text-[13px] font-medium">
        {[
          { key: 'ALL', label: 'Semua Metode' },
          { key: 'BANK', label: 'Transfer Bank' },
          { key: 'EWALLET', label: 'E-Wallet' },
          { key: 'QRIS', label: 'QRIS Statis' },
          { key: 'CASH', label: 'Tunai Kasir' }
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`pb-3 border-b-2 transition-colors cursor-pointer ${activeTab === tab.key
                ? 'border-[#FC4C13] text-neutral-950 dark:text-white font-semibold'
                : 'border-transparent text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
              }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Methods Card Grid */}
      {isLoading ? (
        <div className="p-12 text-center text-neutral-600 dark:text-neutral-400 bg-white dark:bg-[#1D1D1D] rounded-2xl border border-neutral-200 dark:border-neutral-700 text-sm">
          Memuat data metode pembayaran...
        </div>
      ) : filteredMethods && filteredMethods.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredMethods.map((pm: any) => (
            <div
              key={pm.id}
              className={`bg-white dark:bg-[#1D1D1D] rounded-2xl border transition-all p-5 flex flex-col justify-between shadow-xs ${pm.isActive ? 'border-neutral-200 dark:border-neutral-700 hover:border-sky-500/30' : 'border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#161616] opacity-75'
                }`}
            >
              <div>
                {/* Header with Order Badge, Name, and Quick Reorder Controls */}
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-xl bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 flex items-center justify-center flex-shrink-0">
                      {getTypeIcon(pm.type)}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-neutral-950 dark:text-white text-sm">{pm.name}</span>
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-black bg-neutral-50 dark:bg-[#242424] text-sky-800 dark:text-sky-300 border border-neutral-200 dark:border-neutral-700 shadow-xs flex items-center gap-0.5">
                          #{pm.displayOrder}
                        </span>
                      </div>
                      <div className="mt-0.5">{getTypeBadge(pm.type)}</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {/* Up / Down Reorder Arrows */}
                    <div className="flex items-center bg-neutral-100 dark:bg-[#262626] rounded-lg p-0.5 border border-neutral-200 dark:border-neutral-800">
                      <button
                        type="button"
                        disabled={pm.displayOrder <= 1 || moveMutation.isPending}
                        onClick={() => moveMutation.mutate({ id: pm.id, direction: 'up' })}
                        className="p-1 text-neutral-600 dark:text-neutral-400 hover:text-[#FC4C13] disabled:opacity-25 hover:bg-neutral-100 dark:hover:bg-[#2A2A2A] rounded transition-all cursor-pointer"
                        title="Geser Urutan Naik (#-1)"
                      >
                        <ChevronUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={pm.displayOrder >= (methods?.length || 1) || moveMutation.isPending}
                        onClick={() => moveMutation.mutate({ id: pm.id, direction: 'down' })}
                        className="p-1 text-neutral-600 dark:text-neutral-400 hover:text-[#FC4C13] disabled:opacity-25 hover:bg-neutral-100 dark:hover:bg-[#2A2A2A] rounded transition-all cursor-pointer"
                        title="Geser Urutan Turun (#+1)"
                      >
                        <ChevronDown className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {/* Status Toggle Button */}
                    <button
                      onClick={() => toggleStatusMutation.mutate({ id: pm.id, isActive: !pm.isActive })}
                      className={`p-1.5 rounded-lg border transition-all cursor-pointer ${pm.isActive
                          ? 'bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30 hover:bg-emerald-500/15'
                          : 'bg-neutral-100 dark:bg-[#262626] text-neutral-600 dark:text-neutral-400 border-neutral-200 dark:border-neutral-700 hover:bg-neutral-200 dark:hover:bg-[#303030]'
                        }`}
                      title={pm.isActive ? 'Nonaktifkan Metode Ini' : 'Aktifkan Metode Ini'}
                    >
                      <Power className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Account Details Box */}
                <div className="p-3 bg-neutral-50 dark:bg-[#141414] rounded-xl border border-neutral-200 dark:border-neutral-800 space-y-2 text-xs">
                  {pm.accountNumber && (
                    <div>
                      <span className="text-[10px] text-neutral-600 dark:text-neutral-400 font-bold uppercase tracking-wider block">
                        Nomor Rekening / HP:
                      </span>
                      <div className="flex items-center justify-between mt-0.5">
                        <span className="font-mono font-black text-neutral-950 dark:text-white text-sm tracking-wide">
                          {pm.accountNumber}
                        </span>
                        <button
                          onClick={() => handleCopy(pm.accountNumber, pm.id)}
                          className="p-1 hover:bg-neutral-200 dark:hover:bg-[#303030] rounded text-neutral-600 dark:text-neutral-400 hover:text-neutral-100 transition-all"
                          title="Salin Nomor"
                        >
                          {copiedId === pm.id ? (
                            <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  )}

                  {pm.accountHolder && (
                    <div>
                      <span className="text-[10px] text-neutral-600 dark:text-neutral-400 font-bold uppercase tracking-wider block">
                        Atas Nama (A/N):
                      </span>
                      <span className="font-semibold text-neutral-950 dark:text-neutral-100 text-xs">
                        {pm.accountHolder}
                      </span>
                    </div>
                  )}

                  {/* QR Image Thumbnail */}
                  {pm.qrImageUrl && (
                    <div>
                      <span className="text-[10px] text-neutral-600 dark:text-neutral-400 font-bold uppercase tracking-wider block mb-1">
                        Kode QRIS:
                      </span>
                      <a
                        href={pm.qrImageUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-block relative group rounded-lg overflow-hidden border border-neutral-200 dark:border-neutral-700"
                      >
                        <img
                          src={pm.qrImageUrl}
                          alt="QRIS Preview"
                          className="h-20 w-20 object-contain bg-white dark:bg-[#1D1D1D]"
                        />
                        <div className="absolute inset-0 bg-slate-900/50 dark:bg-black/75 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-all text-white">
                          <Eye className="h-4 w-4" />
                        </div>
                      </a>
                    </div>
                  )}

                  {pm.instructions && (
                    <div className="pt-1 border-t border-neutral-200 dark:border-neutral-800">
                      <span className="text-[10px] text-neutral-600 dark:text-neutral-400 font-bold uppercase tracking-wider block">
                        Petunjuk Pelanggan:
                      </span>
                      <p className="text-[11px] text-neutral-800 dark:text-neutral-300 italic mt-0.5 leading-relaxed">
                        {pm.instructions}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Card Footer Actions */}
              <div className="pt-4 border-t border-neutral-200 dark:border-neutral-800 flex items-center justify-between mt-3 text-xs">
                <span className={`text-[11px] font-medium flex items-center gap-1.5 ${pm.isActive ? 'text-emerald-800 dark:text-emerald-300' : 'text-neutral-600 dark:text-neutral-400'
                  }`}>
                  <span className={`h-2 w-2 rounded-full ${pm.isActive ? 'bg-emerald-500/150' : 'bg-neutral-200 dark:bg-neutral-700'}`} />
                  {pm.isActive ? 'Aktif di Portal' : 'Tidak Ditampilkan'}
                </span>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => handleOpenEditModal(pm)}
                    className="flex items-center gap-1 px-3 py-1.5 bg-white hover:bg-neutral-50 dark:hover:bg-neutral-200 text-neutral-950 font-semibold rounded-lg transition-all cursor-pointer"
                  >
                    <Edit2 className="h-3 w-3" />
                    <span>Ubah</span>
                  </button>

                  <button
                    onClick={() => {
                      if (
                        window.confirm(
                          `Apakah Anda yakin ingin menghapus metode pembayaran "${pm.name}" (${pm.provider || pm.type})?`
                        )
                      ) {
                        deleteMutation.mutate(pm.id);
                      }
                    }}
                    disabled={deleteMutation.isPending}
                    title="Hapus Metode Pembayaran"
                    className="p-1.5 bg-rose-100 dark:bg-rose-500/15 hover:bg-rose-50 dark:hover:bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-500/30 rounded-lg transition-all cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="p-12 text-center bg-white dark:bg-[#1D1D1D] rounded-2xl border border-neutral-200 dark:border-neutral-700 space-y-3">
          <Wallet className="h-12 w-12 text-neutral-800 dark:text-neutral-300 mx-auto" />
          <h3 className="font-bold text-neutral-950 dark:text-neutral-100 text-sm">Belum Ada Rekening / Metode Pembayaran</h3>
          <p className="text-xs text-neutral-600 dark:text-neutral-400 max-w-sm mx-auto">
            Tambahkan nomor rekening bank atau QRIS statis agar pelanggan dapat melakukan transfer dan pelaporan pembayaran mandiri.
          </p>
          <button
            onClick={handleOpenAddModal}
            className="px-4 py-2 bg-[#FC4C13] text-white rounded-xl text-xs font-bold inline-flex items-center gap-2"
          >
            <Plus className="h-4 w-4" />
            <span>Tambah Metode Pertama</span>
          </button>
        </div>
      )}

      {/* Modal Add / Edit Payment Method */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 dark:bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-[#1D1D1D] rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3 border-neutral-200 dark:border-neutral-800">
              <h3 className="font-extrabold text-neutral-950 dark:text-white text-base flex items-center gap-2">
                <Wallet className="h-5 w-5 text-[#FC4C13]" />
                <span>{editingMethod ? 'Ubah Metode Pembayaran' : 'Tambah Metode Pembayaran Baru'}</span>
              </h3>
              <button onClick={handleCloseModal} className="text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-neutral-200 font-bold">✕</button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
              {/* Type Selection */}
              <div>
                <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">
                  Kategori Metode Pembayaran <span className="text-rose-600 dark:text-rose-400">*</span>
                </label>
                <select
                  value={formData.type}
                  onChange={(e) => {
                    const newType = e.target.value as PaymentMethodType;
                    setFormData({
                      ...formData,
                      type: newType,
                      provider: newType === PaymentMethodType.QRIS_STATIC ? 'QRIS' : formData.provider
                    });
                  }}
                  className="w-full px-3.5 py-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13]"
                >
                  <option value={PaymentMethodType.BANK_TRANSFER}>Transfer Bank (BCA, BRI, Mandiri, dll)</option>
                  <option value={PaymentMethodType.EWALLET}>E-Wallet (Dana, OVO, Gopay, ShopeePay)</option>
                  <option value={PaymentMethodType.QRIS_STATIC}>QRIS Statis (Kode QR Gambar)</option>
                  <option value={PaymentMethodType.CASH}>Tunai di Loket / Kasir Langsung</option>
                </select>
              </div>

              {/* Name & Provider */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">
                    Nama Tampilan <span className="text-rose-600 dark:text-rose-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="misal: Bank BCA, Dana Kasir"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13]"
                  />
                </div>

                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">
                    Bank / Provider
                  </label>
                  <input
                    type="text"
                    placeholder="misal: BCA, Mandiri, Dana, QRIS"
                    value={formData.provider}
                    onChange={(e) => setFormData({ ...formData, provider: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13]"
                  />
                </div>
              </div>

              {/* Account Number & Account Holder (for non-cash) */}
              {formData.type !== PaymentMethodType.CASH && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">
                      Nomor Rekening / No. HP
                    </label>
                    <input
                      type="text"
                      placeholder="misal: 1234567890"
                      value={formData.accountNumber}
                      onChange={(e) => setFormData({ ...formData, accountNumber: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs font-mono focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13]"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">
                      Atas Nama (A/N Rekening)
                    </label>
                    <input
                      type="text"
                      placeholder="misal: PT Jaringan Nusantara"
                      value={formData.accountHolder}
                      onChange={(e) => setFormData({ ...formData, accountHolder: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13]"
                    />
                  </div>
                </div>
              )}

              {/* QR Image Upload (for QRIS Statis Backup) */}
              {formData.type === PaymentMethodType.QRIS_STATIC && (
                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">
                    Unggah Gambar QRIS Statis (Wajib / Backup Paket) <span className="text-rose-600 dark:text-rose-400">*</span>
                  </label>
                  <p className="text-[11px] text-neutral-600 dark:text-neutral-400 mb-2">
                    QRIS Statis ini akan dipakai otomatis jika ada paket layanan yang belum memiliki template QRIS Dinamis.
                  </p>
                  <div className="flex items-center gap-3">
                    {formData.qrImageUrl ? (
                      <div className="h-16 w-16 rounded-xl border border-neutral-200 dark:border-neutral-700 overflow-hidden bg-white dark:bg-[#1D1D1D] flex-shrink-0">
                        <img src={formData.qrImageUrl} alt="QR Preview" className="h-full w-full object-contain" />
                      </div>
                    ) : null}
                    <label className="flex items-center gap-1.5 px-3 py-2 bg-neutral-100 dark:bg-[#262626] hover:bg-neutral-200 dark:hover:bg-[#303030] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs font-semibold cursor-pointer">
                      <Upload className="h-4 w-4 text-neutral-800 dark:text-neutral-300" />
                      <span>{uploadingQr ? 'Mengunggah ke Cloudinary...' : 'Pilih File Gambar QRIS Statis'}</span>
                      <input type="file" accept={UPLOAD_RULES.PAYMENT_METHOD_QRIS.acceptAttr} onChange={handleQrUpload} className="hidden" />
                    </label>
                  </div>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                    {UPLOAD_RULES.PAYMENT_METHOD_QRIS.hintText}
                  </p>
                </div>
              )}

              {/* Instructions */}
              <div>
                <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">
                  Petunjuk Pembayaran untuk Pelanggan
                </label>
                <textarea
                  rows={2}
                  placeholder="misal: Cantumkan No. Pelanggan pada berita transfer, simpan bukti bayar."
                  value={formData.instructions}
                  onChange={(e) => setFormData({ ...formData, instructions: e.target.value })}
                  className="w-full px-3.5 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13]"
                />
              </div>

              {/* Display Order & Active status */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">
                    Nomor Urutan Tampil (Posisi Kartu) <span className="text-rose-600 dark:text-rose-400">*</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      max={editingMethod ? (methods?.length || 1) : (methods?.length || 0) + 1}
                      value={formData.displayOrder}
                      onChange={(e) => setFormData({ ...formData, displayOrder: Math.max(1, parseInt(e.target.value) || 1) })}
                      className="w-24 px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs font-mono font-bold focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13]"
                    />
                    <span className="text-[11px] text-neutral-600 dark:text-neutral-400">
                      dari total {methods?.length || 0} metode
                    </span>
                  </div>
                  <span className="text-[10px] text-neutral-600 dark:text-neutral-400 mt-1 block leading-tight">
                    {editingMethod
                      ? `Memindahkan ke #${formData.displayOrder} akan otomatis menggeser kartu lain.`
                      : `Jika diisi misal "2", kartu baru menjadi urutan 2 dan kartu nomor 2 ke atas otomatis bergeser turun +1.`}
                  </span>
                </div>

                <div className="flex items-center gap-2 pt-2 sm:pt-6">
                  <input
                    type="checkbox"
                    id="isActiveCheckbox"
                    checked={formData.isActive}
                    onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                    className="h-4 w-4 rounded border-neutral-200 dark:border-neutral-700 text-[#FC4C13] focus:ring-[#FC4C13]/30 cursor-pointer"
                  />
                  <label htmlFor="isActiveCheckbox" className="font-semibold text-neutral-900 dark:text-neutral-200 cursor-pointer">
                    Aktifkan Segera di Portal
                  </label>
                </div>
              </div>

              {/* Actions */}
              <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="px-4 py-2 bg-white hover:bg-neutral-50 dark:hover:bg-neutral-200 text-neutral-950 font-semibold rounded-xl cursor-pointer transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending || updateMutation.isPending}
                  className="px-4 py-2 bg-[#FC4C13] hover:bg-[#e0400d] text-white font-bold rounded-xl shadow-xs disabled:opacity-50"
                >
                  {createMutation.isPending || updateMutation.isPending
                    ? 'Menyimpan...'
                    : editingMethod
                      ? 'Simpan Perubahan'
                      : 'Tambah Metode'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

