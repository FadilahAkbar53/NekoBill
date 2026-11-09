import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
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
  Hash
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

    const uploadData = new FormData();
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
        return <Landmark className="h-5 w-5 text-sky-600" />;
      case PaymentMethodType.EWALLET:
        return <Smartphone className="h-5 w-5 text-emerald-600" />;
      case PaymentMethodType.QRIS_STATIC:
        return <QrCode className="h-5 w-5 text-indigo-600" />;
      case PaymentMethodType.CASH:
        return <Coins className="h-5 w-5 text-amber-600" />;
      default:
        return <Wallet className="h-5 w-5 text-slate-600" />;
    }
  };

  const getTypeBadge = (type: PaymentMethodType) => {
    switch (type) {
      case PaymentMethodType.BANK_TRANSFER:
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-sky-100 text-sky-800">Transfer Bank</span>;
      case PaymentMethodType.EWALLET:
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">E-Wallet</span>;
      case PaymentMethodType.QRIS_STATIC:
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-100 text-indigo-800">QRIS Statis</span>;
      case PaymentMethodType.CASH:
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800">Tunai / Loket</span>;
      default:
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-800">{type}</span>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
            <Wallet className="h-7 w-7 text-sky-600" />
            <span>Metode & Rekening Pembayaran ISP</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Kelola rekening bank resmi, nomor dompet digital, dan kode QRIS untuk penagihan serta portal pelanggan.
          </p>
        </div>

        <button
          onClick={handleOpenAddModal}
          className="flex items-center gap-2 px-4 py-2.5 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs sm:text-sm font-bold shadow-md shadow-sky-600/20 transition-all cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Tambah Metode Baru</span>
        </button>
      </div>

      {/* Summary KPI Badges */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 bg-white rounded-2xl border border-slate-200/80 shadow-xs flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center font-bold">
            <Wallet className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xl font-black text-slate-900">{methods?.length || 0}</div>
            <div className="text-xs text-slate-500">Total Metode Terdaftar</div>
          </div>
        </div>

        <div className="p-4 bg-white rounded-2xl border border-slate-200/80 shadow-xs flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xl font-black text-emerald-700">{activeCount}</div>
            <div className="text-xs text-slate-500">Aktif di Portal Pelanggan</div>
          </div>
        </div>

        <div className="p-4 bg-white rounded-2xl border border-slate-200/80 shadow-xs flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center font-bold">
            <Power className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xl font-black text-slate-600">{inactiveCount}</div>
            <div className="text-xs text-slate-500">Dinonaktifkan (Disembunyikan)</div>
          </div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200/80 pb-3 text-xs font-semibold">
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
            className={`px-3.5 py-1.5 rounded-xl transition-all cursor-pointer ${
              activeTab === tab.key
                ? 'bg-sky-600 text-white font-bold shadow-xs'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200/80'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Methods Card Grid */}
      {isLoading ? (
        <div className="p-12 text-center text-slate-400 bg-white rounded-2xl border border-slate-200 text-sm">
          Memuat data metode pembayaran...
        </div>
      ) : filteredMethods && filteredMethods.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredMethods.map((pm: any) => (
            <div
              key={pm.id}
              className={`bg-white rounded-2xl border transition-all p-5 flex flex-col justify-between shadow-xs ${
                pm.isActive ? 'border-slate-200 hover:border-sky-300' : 'border-slate-200 bg-slate-50/60 opacity-75'
              }`}
            >
              <div>
                {/* Header with Order Badge, Name, and Quick Reorder Controls */}
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-center flex-shrink-0">
                      {getTypeIcon(pm.type)}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-slate-900 text-sm">{pm.name}</span>
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-black bg-slate-900 text-sky-300 border border-slate-700 shadow-xs flex items-center gap-0.5">
                          #{pm.displayOrder}
                        </span>
                      </div>
                      <div className="mt-0.5">{getTypeBadge(pm.type)}</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {/* Up / Down Reorder Arrows */}
                    <div className="flex items-center bg-slate-100 rounded-lg p-0.5 border border-slate-200/80">
                      <button
                        type="button"
                        disabled={pm.displayOrder <= 1 || moveMutation.isPending}
                        onClick={() => moveMutation.mutate({ id: pm.id, direction: 'up' })}
                        className="p-1 text-slate-500 hover:text-sky-600 disabled:opacity-25 hover:bg-white rounded transition-all cursor-pointer"
                        title="Geser Urutan Naik (#-1)"
                      >
                        <ChevronUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={pm.displayOrder >= (methods?.length || 1) || moveMutation.isPending}
                        onClick={() => moveMutation.mutate({ id: pm.id, direction: 'down' })}
                        className="p-1 text-slate-500 hover:text-sky-600 disabled:opacity-25 hover:bg-white rounded transition-all cursor-pointer"
                        title="Geser Urutan Turun (#+1)"
                      >
                        <ChevronDown className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {/* Status Toggle Button */}
                    <button
                      onClick={() => toggleStatusMutation.mutate({ id: pm.id, isActive: !pm.isActive })}
                      className={`p-1.5 rounded-lg border transition-all cursor-pointer ${
                        pm.isActive
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                          : 'bg-slate-100 text-slate-400 border-slate-200 hover:bg-slate-200'
                      }`}
                      title={pm.isActive ? 'Nonaktifkan Metode Ini' : 'Aktifkan Metode Ini'}
                    >
                      <Power className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Account Details Box */}
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/60 space-y-2 text-xs">
                  {pm.accountNumber && (
                    <div>
                      <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">
                        Nomor Rekening / HP:
                      </span>
                      <div className="flex items-center justify-between mt-0.5">
                        <span className="font-mono font-black text-slate-900 text-sm tracking-wide">
                          {pm.accountNumber}
                        </span>
                        <button
                          onClick={() => handleCopy(pm.accountNumber, pm.id)}
                          className="p-1 hover:bg-slate-200 rounded text-slate-500 hover:text-slate-800 transition-all"
                          title="Salin Nomor"
                        >
                          {copiedId === pm.id ? (
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  )}

                  {pm.accountHolder && (
                    <div>
                      <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">
                        Atas Nama (A/N):
                      </span>
                      <span className="font-semibold text-slate-800 text-xs">
                        {pm.accountHolder}
                      </span>
                    </div>
                  )}

                  {/* QR Image Thumbnail */}
                  {pm.qrImageUrl && (
                    <div>
                      <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block mb-1">
                        Kode QRIS:
                      </span>
                      <a
                        href={pm.qrImageUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-block relative group rounded-lg overflow-hidden border border-slate-200"
                      >
                        <img
                          src={pm.qrImageUrl}
                          alt="QRIS Preview"
                          className="h-20 w-20 object-contain bg-white"
                        />
                        <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-all text-white">
                          <Eye className="h-4 w-4" />
                        </div>
                      </a>
                    </div>
                  )}

                  {pm.instructions && (
                    <div className="pt-1 border-t border-slate-200/60">
                      <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">
                        Petunjuk Pelanggan:
                      </span>
                      <p className="text-[11px] text-slate-600 italic mt-0.5 leading-relaxed">
                        {pm.instructions}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Card Footer Actions */}
              <div className="pt-4 border-t border-slate-100 flex items-center justify-between mt-3 text-xs">
                <span className={`text-[11px] font-medium flex items-center gap-1.5 ${
                  pm.isActive ? 'text-emerald-700' : 'text-slate-400'
                }`}>
                  <span className={`h-2 w-2 rounded-full ${pm.isActive ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                  {pm.isActive ? 'Aktif di Portal' : 'Tidak Ditampilkan'}
                </span>

                <button
                  onClick={() => handleOpenEditModal(pm)}
                  className="flex items-center gap-1 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-lg transition-all cursor-pointer"
                >
                  <Edit2 className="h-3 w-3" />
                  <span>Ubah</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="p-12 text-center bg-white rounded-2xl border border-slate-200 space-y-3">
          <Wallet className="h-12 w-12 text-slate-300 mx-auto" />
          <h3 className="font-bold text-slate-800 text-sm">Belum Ada Rekening / Metode Pembayaran</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Tambahkan nomor rekening bank atau QRIS statis agar pelanggan dapat melakukan transfer dan pelaporan pembayaran mandiri.
          </p>
          <button
            onClick={handleOpenAddModal}
            className="px-4 py-2 bg-sky-600 text-white rounded-xl text-xs font-bold inline-flex items-center gap-2"
          >
            <Plus className="h-4 w-4" />
            <span>Tambah Metode Pertama</span>
          </button>
        </div>
      )}

      {/* Modal Add / Edit Payment Method */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3 border-slate-100">
              <h3 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
                <Wallet className="h-5 w-5 text-sky-600" />
                <span>{editingMethod ? 'Ubah Metode Pembayaran' : 'Tambah Metode Pembayaran Baru'}</span>
              </h3>
              <button onClick={handleCloseModal} className="text-slate-400 hover:text-slate-600 font-bold">✕</button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
              {/* Type Selection */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Kategori Metode Pembayaran <span className="text-rose-500">*</span>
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
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
                >
                  <option value={PaymentMethodType.BANK_TRANSFER}>Transfer Bank (BCA, BRI, Mandiri, dll)</option>
                  <option value={PaymentMethodType.EWALLET}>E-Wallet (Dana, OVO, Gopay, ShopeePay)</option>
                  <option value={PaymentMethodType.QRIS_STATIC}>QRIS Statis (Kode QR Gambar)</option>
                  <option value={PaymentMethodType.CASH}>Tunai di Loket / Kasir Langsung</option>
                </select>
              </div>

              {/* Name & Provider */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Nama Tampilan <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="misal: Bank BCA, Dana Kasir"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Bank / Provider
                  </label>
                  <input
                    type="text"
                    placeholder="misal: BCA, Mandiri, Dana, QRIS"
                    value={formData.provider}
                    onChange={(e) => setFormData({ ...formData, provider: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
                  />
                </div>
              </div>

              {/* Account Number & Account Holder (for non-cash) */}
              {formData.type !== PaymentMethodType.CASH && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Nomor Rekening / No. HP
                    </label>
                    <input
                      type="text"
                      placeholder="misal: 1234567890"
                      value={formData.accountNumber}
                      onChange={(e) => setFormData({ ...formData, accountNumber: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Atas Nama (A/N Rekening)
                    </label>
                    <input
                      type="text"
                      placeholder="misal: PT Jaringan Nusantara"
                      value={formData.accountHolder}
                      onChange={(e) => setFormData({ ...formData, accountHolder: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
                    />
                  </div>
                </div>
              )}

              {/* QR Image Upload (for QRIS) */}
              {formData.type === PaymentMethodType.QRIS_STATIC && (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Unggah Gambar Kode QRIS
                  </label>
                  <div className="flex items-center gap-3">
                    {formData.qrImageUrl ? (
                      <div className="h-16 w-16 rounded-xl border border-slate-200 overflow-hidden bg-white flex-shrink-0">
                        <img src={formData.qrImageUrl} alt="QR Preview" className="h-full w-full object-contain" />
                      </div>
                    ) : null}
                    <label className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-xl text-xs font-semibold cursor-pointer">
                      <Upload className="h-4 w-4 text-slate-600" />
                      <span>{uploadingQr ? 'Mengunggah...' : 'Pilih File Gambar QRIS'}</span>
                      <input type="file" accept="image/*" onChange={handleQrUpload} className="hidden" />
                    </label>
                  </div>
                </div>
              )}

              {/* Instructions */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Petunjuk Pembayaran untuk Pelanggan
                </label>
                <textarea
                  rows={2}
                  placeholder="misal: Cantumkan No. Pelanggan pada berita transfer, simpan bukti bayar."
                  value={formData.instructions}
                  onChange={(e) => setFormData({ ...formData, instructions: e.target.value })}
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
                />
              </div>

              {/* Display Order & Active status */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Nomor Urutan Tampil (Posisi Kartu) <span className="text-rose-500">*</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      max={editingMethod ? (methods?.length || 1) : (methods?.length || 0) + 1}
                      value={formData.displayOrder}
                      onChange={(e) => setFormData({ ...formData, displayOrder: Math.max(1, parseInt(e.target.value) || 1) })}
                      className="w-24 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
                    />
                    <span className="text-[11px] text-slate-500">
                      dari total {methods?.length || 0} metode
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-500 mt-1 block leading-tight">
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
                    className="h-4 w-4 rounded border-slate-300 text-sky-600 focus:ring-sky-500 cursor-pointer"
                  />
                  <label htmlFor="isActiveCheckbox" className="font-semibold text-slate-700 cursor-pointer">
                    Aktifkan Segera di Portal
                  </label>
                </div>
              </div>

              {/* Actions */}
              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending || updateMutation.isPending}
                  className="px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white font-bold rounded-xl shadow-xs disabled:opacity-50"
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

