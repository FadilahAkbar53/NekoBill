import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import {
  Building2,
  Phone,
  Mail,
  MapPin,
  FileText,
  Upload,
  Save,
  CheckCircle2,
  ShieldCheck,
  Users,
  Network,
  Sparkles,
  Receipt,
  Lock,
  Globe,
  Clock,
  User,
  UserCheck
} from 'lucide-react';

export const ProfileISPPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { staffUser, updateStaffUser } = useAuth();
  const [successMsg, setSuccessMsg] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    name: '',
    code: '',
    phone: '',
    email: '',
    address: '',
    logoUrl: '',
    invoiceHeader: '',
    invoiceFooter: '',
    ownerName: '',
    ownerEmail: '',
    ownerPhone: ''
  });

  const { data: profile, isLoading } = useQuery({
    queryKey: ['tenant-profile'],
    queryFn: async () => (await api.get('/tenant/profile')).data.data
  });

  useEffect(() => {
    if (profile) {
      setFormData({
        name: profile.name || '',
        code: profile.code || '',
        phone: profile.phone || '',
        email: profile.email || '',
        address: profile.address || '',
        logoUrl: profile.logoUrl || '',
        invoiceHeader: profile.invoiceHeader || '',
        invoiceFooter: profile.invoiceFooter || '',
        ownerName: profile.ownerName || '',
        ownerEmail: profile.ownerEmail || '',
        ownerPhone: profile.ownerPhone || ''
      });
      if (profile.updatedAt) {
        setLastUpdated(profile.updatedAt);
      }
    }
  }, [profile]);

  const updateMutation = useMutation({
    mutationFn: async (payload: any) => api.put('/tenant/profile', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tenant-profile'] });
      // If current staff user is the owner, synchronize local auth state immediately
      if (staffUser && staffUser.role === 'OWNER' && formData.ownerName) {
        updateStaffUser({ fullName: formData.ownerName });
      }
      setSuccessMsg(true);
      setLastUpdated(new Date().toISOString());
      setTimeout(() => setSuccessMsg(false), 3000);
    }
  });

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const uploadData = new FormData();
    uploadData.append('file', file);
    setUploadingLogo(true);

    try {
      const res = await api.post('/upload', uploadData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setFormData((prev) => ({ ...prev, logoUrl: res.data.data.url }));
    } catch (err: any) {
      alert(err.response?.data?.message || 'Gagal mengunggah logo');
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateMutation.mutate(formData);
  };

  return (
    <div className="space-y-6 w-full">
      {/* Header dengan Tombol Simpan & Timestamp Terakhir Diubah Sejajar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-1">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Building2 className="h-5 w-5 text-sky-600" />
            <span>Profil & Konfigurasi ISP</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Identitas bisnis ISP, informasi kontak resmi, kop invoice, logo perusahaan, dan status paket SaaS.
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
            form="profile-isp-form"
            disabled={updateMutation.isPending}
            className="px-5 py-2.5 bg-sky-600 hover:bg-sky-700 text-white rounded-xl font-bold text-xs shadow-md shadow-sky-600/20 flex items-center gap-2 transition-all disabled:opacity-50 cursor-pointer active:scale-95"
          >
            <Save className="h-4 w-4" />
            <span>{updateMutation.isPending ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
          </button>
        </div>
      </div>

      {successMsg && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-2xl text-xs flex items-center gap-2.5 shadow-sm">
          <CheckCircle2 className="h-5 w-5 text-emerald-600 flex-shrink-0" />
          <span className="font-semibold">Profil ISP & kop invoice berhasil disimpan dan diperbarui!</span>
        </div>
      )}

      {/* SaaS Status Overview Banner */}
      <div className="bg-gradient-to-r from-slate-950 via-slate-900 to-sky-950 rounded-2xl p-6 text-white shadow-md grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 border border-slate-800">
        <div className="space-y-1">
          <span className="text-[11px] text-sky-300 uppercase tracking-wider block font-bold">Paket SaaS</span>
          <div className="text-xl font-black text-white flex items-center gap-2">
            <span>{profile?.planTier || 'BUSINESS'}</span>
            <span className="text-[10px] px-2 py-0.5 bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 rounded font-mono font-bold">
              {profile?.status || 'ACTIVE'}
            </span>
          </div>
          <span className="text-[11px] text-slate-400 block">Status Langganan Platform</span>
        </div>

        <div className="space-y-1">
          <span className="text-[11px] text-sky-300 uppercase tracking-wider block font-bold">Kuota Pelanggan</span>
          <div className="text-xl font-black text-white flex items-center gap-2">
            <Users className="h-5 w-5 text-sky-400" />
            <span>{profile?.activeCustomerCount || 1} / {profile?.maxCustomers || 500}</span>
          </div>
          <span className="text-[11px] text-slate-400 block">Pelanggan Aktif Terdaftar</span>
        </div>

        <div className="space-y-1">
          <span className="text-[11px] text-sky-300 uppercase tracking-wider block font-bold">Staf Terdaftar</span>
          <div className="text-xl font-black text-white flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-sky-400" />
            <span>{profile?.activeStaffCount || 1} / {profile?.maxStaff || 10}</span>
          </div>
          <span className="text-[11px] text-slate-400 block">Akun Staf & Teknisi</span>
        </div>

        <div className="space-y-1">
          <span className="text-[11px] text-sky-300 uppercase tracking-wider block font-bold">Infrastruktur</span>
          <div className="text-xl font-black text-white flex items-center gap-2">
            <Network className="h-5 w-5 text-sky-400" />
            <span>{profile?.totalOdpCount || 1} Titik ODP</span>
          </div>
          <span className="text-[11px] text-slate-400 block">Jaringan Fiber Aktif</span>
        </div>
      </div>

      {/* 2-Column Responsive Form & Live Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Form Settings (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          <form
            id="profile-isp-form"
            onSubmit={handleSubmit}
            className="space-y-6"
          >
            {/* Identitas Bisnis & Kontak */}
            <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm space-y-4">
              <h3 className="font-bold text-slate-800 text-sm border-b pb-3 border-slate-100 flex items-center gap-2">
                <Building2 className="h-4 w-4 text-sky-600" />
                <span>Identitas Bisnis & Kontak Resmi</span>
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1.5">Nama Legal ISP / Usaha</label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="misal: PT Neko Fiber Solusindo"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 font-medium text-slate-800"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1.5">Kode Unik ISP (Tenant Code)</label>
                  <input
                    type="text"
                    disabled
                    value={formData.code}
                    className="w-full px-3.5 py-2.5 bg-slate-100 border border-slate-200 rounded-xl font-mono text-slate-500 cursor-not-allowed font-semibold"
                  />
                  <span className="text-[10px] text-slate-400 mt-1 block">Kode tenant unik tidak dapat diubah</span>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block font-bold text-slate-700">Nomor WhatsApp Operasional ISP</label>
                    <span className="text-[10px] text-slate-400 font-mono">{formData.phone.length}/15</span>
                  </div>
                  <div className="relative">
                    <Phone className="h-4 w-4 absolute left-3.5 top-3 text-slate-400" />
                    <input
                      type="tel"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={15}
                      required
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value.replace(/[^0-9]/g, '').slice(0, 15) })}
                      placeholder="misal: 081234567890"
                      className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 text-slate-800"
                    />
                  </div>
                  <span className="text-[10px] text-slate-400 mt-1 block">Hanya angka (10-15 digit), nomor pengirim reminder WhatsApp</span>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1.5">Email Resmi ISP</label>
                  <div className="relative">
                    <Mail className="h-4 w-4 absolute left-3.5 top-3 text-slate-400" />
                    <input
                      type="email"
                      required
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      placeholder="misal: billing@isp.net.id"
                      className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 text-slate-800"
                    />
                  </div>
                  <span className="text-[10px] text-slate-400 mt-1 block">Alamat email korespondensi resmi</span>
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-700 mb-1.5">Alamat Kantor / Operasional</label>
                  <textarea
                    rows={2}
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    placeholder="misal: Jl. Raya Fiber Optik No. 88, Bandung, Jawa Barat"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 text-slate-800"
                  />
                </div>
              </div>
            </div>

            {/* Pemilik & Penanggung Jawab ISP (Owner) */}
            <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b pb-3 border-slate-100">
                <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                  <UserCheck className="h-4 w-4 text-sky-600" />
                  <span>Pemilik & Penanggung Jawab ISP (Owner)</span>
                </h3>
                <span className="text-[10px] px-2.5 py-0.5 bg-rose-50 text-rose-700 border border-rose-200 rounded-full font-extrabold uppercase tracking-wider font-mono">
                  Owner / Pimpinan
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1.5 flex items-center gap-1">
                    <User className="h-3.5 w-3.5 text-sky-600" />
                    <span>Nama Lengkap Pemilik (Owner)</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.ownerName}
                    onChange={(e) => setFormData({ ...formData, ownerName: e.target.value })}
                    placeholder="misal: Budi Santoso"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 font-semibold text-slate-900"
                  />
                  <span className="text-[10px] text-slate-400 mt-1 block">
                    Nama resmi pemilik yang dicetak pada laporan keuangan dan dokumen sah ISP.
                  </span>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block font-bold text-slate-700 flex items-center gap-1">
                      <Phone className="h-3.5 w-3.5 text-sky-600" />
                      <span>Nomor Kontak Pribadi / WhatsApp Owner</span>
                    </label>
                    <span className="text-[10px] text-slate-400 font-mono">{(formData.ownerPhone || '').length}/15</span>
                  </div>
                  <input
                    type="tel"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={15}
                    value={formData.ownerPhone}
                    onChange={(e) => setFormData({ ...formData, ownerPhone: e.target.value.replace(/[^0-9]/g, '').slice(0, 15) })}
                    placeholder="misal: 081234567891"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 text-slate-800 font-medium"
                  />
                  <span className="text-[10px] text-slate-400 mt-1 block">
                    Hanya angka (10-15 digit), kontak langsung pemilik untuk notifikasi SaaS platform.
                  </span>
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-700 mb-1.5 flex items-center gap-1">
                    <Mail className="h-3.5 w-3.5 text-slate-400" />
                    <span>Email Akun Login Utama (Owner)</span>
                  </label>
                  <input
                    type="email"
                    disabled
                    value={formData.ownerEmail}
                    className="w-full px-3.5 py-2.5 bg-slate-100 border border-slate-200 rounded-xl font-mono text-slate-500 cursor-not-allowed font-medium"
                  />
                  <span className="text-[10px] text-slate-400 mt-1 block">
                    Akun login utama pemilik dengan hak akses penuh seluruh konfigurasi ISP.
                  </span>
                </div>
              </div>
            </div>

            {/* Logo & Branding Card */}
            <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm space-y-4">
              <h3 className="font-bold text-slate-800 text-sm border-b pb-3 border-slate-100 flex items-center gap-2">
                <Upload className="h-4 w-4 text-sky-600" />
                <span>Logo Resmi Perusahaan ISP</span>
              </h3>

              <div className="flex flex-col sm:flex-row sm:items-center gap-5 pt-1 text-xs">
                <div className="flex-shrink-0">
                  {formData.logoUrl ? (
                    <img
                      src={formData.logoUrl}
                      alt="Logo ISP"
                      className="h-20 w-20 object-contain rounded-2xl border-2 border-slate-200 bg-white p-2 shadow-sm"
                    />
                  ) : (
                    <div className="h-20 w-20 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 flex flex-col items-center justify-center text-slate-400 text-[11px] font-medium p-2 text-center">
                      <Building2 className="h-6 w-6 text-slate-300 mb-1" />
                      <span>Belum ada Logo</span>
                    </div>
                  )}
                </div>

                <div className="space-y-2 flex-1">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleLogoUpload}
                    className="text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-sky-50 file:text-sky-700 hover:file:bg-sky-100 cursor-pointer"
                  />
                  {uploadingLogo && (
                    <span className="text-xs text-sky-600 font-semibold block animate-pulse">
                      Mengunggah logo ke server...
                    </span>
                  )}
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Format gambar disarankan PNG transparan, JPG, atau WEBP dengan resolusi kotak minimal 400x400 px (maksimal 2 MB).
                  </p>
                </div>
              </div>
            </div>

            {/* Kop & Format Invoice Card */}
            <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm space-y-4">
              <h3 className="font-bold text-slate-800 text-sm border-b pb-3 border-slate-100 flex items-center gap-2">
                <FileText className="h-4 w-4 text-sky-600" />
                <span>Kustomisasi Kop & Catatan Kaki Invoice</span>
              </h3>

              <div className="space-y-4 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1.5">
                    Header Invoice (Kop Surat Tagihan)
                  </label>
                  <input
                    type="text"
                    placeholder="misal: NekoNet Broadband Fiber - Solusi Internet Cepat & Stabil Tanpa Batas"
                    value={formData.invoiceHeader}
                    onChange={(e) => setFormData({ ...formData, invoiceHeader: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 text-slate-800"
                  />
                  <span className="text-[11px] text-slate-400 mt-1 block">
                    Teks slogan/legalitas yang dicetak tepat di bawah nama ISP pada lembar invoice.
                  </span>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1.5">
                    Footer Invoice (Catatan Kaki & Informasi Rekening Bank)
                  </label>
                  <textarea
                    rows={3}
                    placeholder="misal: Pembayaran via Transfer: BCA 1234567890 a/n PT Neko Fiber Solusindo. Bukti pembayaran dapat dikonfirmasi via WhatsApp 081234567890."
                    value={formData.invoiceFooter}
                    onChange={(e) => setFormData({ ...formData, invoiceFooter: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 text-slate-800"
                  />
                  <span className="text-[11px] text-slate-400 mt-1 block">
                    Informasi cara pembayaran, nomor rekening bank, dan pesan terima kasih kepada pelanggan.
                  </span>
                </div>
              </div>
            </div>
          </form>
        </div>

        {/* Right Column: Live Invoice Header & Receipt Mockup (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          {/* Live Invoice Preview Mockup */}
          <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b pb-3 border-slate-100">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-sky-600" />
                <h3 className="font-bold text-slate-800 text-sm">Live Preview Faktur Tagihan</h3>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 bg-sky-50 text-sky-700 rounded-full border border-sky-200">
                Tampilan Pelanggan
              </span>
            </div>

            <p className="text-xs text-slate-500 leading-relaxed">
              Berikut simulasi real-time bagaimana kop surat dan informasi ISP Anda akan tercetak di invoice pelanggan:
            </p>

            {/* Realistic Invoice Sheet Mockup */}
            <div className="bg-slate-50/70 border-2 border-slate-200 rounded-2xl p-5 shadow-inner space-y-4 text-xs font-sans">
              {/* Invoice Sheet Header */}
              <div className="flex items-start justify-between border-b border-slate-200 pb-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    {formData.logoUrl ? (
                      <img src={formData.logoUrl} alt="Logo" className="h-7 w-7 object-contain rounded" />
                    ) : (
                      <div className="h-7 w-7 rounded bg-sky-600 text-white font-black text-xs flex items-center justify-center">
                        {formData.name ? formData.name.charAt(0) : 'N'}
                      </div>
                    )}
                    <h4 className="font-extrabold text-sm text-slate-900 leading-none">
                      {formData.name || 'PT Neko Fiber Solusindo'}
                    </h4>
                  </div>
                  <p className="text-[10px] text-slate-500 italic">
                    {formData.invoiceHeader || 'Koneksi Internet Cepat & Stabil'}
                  </p>
                  <p className="text-[10px] text-slate-500">
                    {formData.address || 'Alamat kantor ISP Anda'}
                  </p>
                  <p className="text-[10px] text-slate-500">
                    WA: {formData.phone || '081234567890'} | Email: {formData.email || 'support@isp.net'}
                  </p>
                </div>

                <div className="text-right">
                  <span className="text-[11px] font-black uppercase text-sky-700 tracking-wider block">
                    INVOICE
                  </span>
                  <span className="font-mono text-[10px] font-bold text-slate-700 block">
                    #INV-202610-0089
                  </span>
                  <span className="inline-block mt-1 px-2 py-0.5 bg-amber-100 text-amber-800 rounded font-bold text-[9px]">
                    UNPAID
                  </span>
                </div>
              </div>

              {/* Sample Customer & Dates */}
              <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-600 bg-white p-3 rounded-xl border border-slate-100">
                <div>
                  <span className="text-slate-400 block text-[9px] uppercase font-bold">Ditujukan Kepada:</span>
                  <span className="font-bold text-slate-800 block">Rian Hidayat</span>
                  <span className="text-[10px] text-slate-500">ID: 10482914 (Dago, Coblong)</span>
                </div>
                <div className="text-right">
                  <span className="text-slate-400 block text-[9px] uppercase font-bold">Jatuh Tempo:</span>
                  <span className="font-bold text-rose-600 block">10 November 2026</span>
                  <span className="text-[10px] text-slate-500">Periode: Nov 2026</span>
                </div>
              </div>

              {/* Sample Line Item Table */}
              <div className="bg-white rounded-xl border border-slate-100 overflow-hidden text-[11px]">
                <div className="bg-slate-100/70 px-3 py-2 font-bold text-slate-600 flex justify-between">
                  <span>Deskripsi Layanan</span>
                  <span>Jumlah</span>
                </div>
                <div className="px-3 py-2 flex justify-between border-t border-slate-100 text-slate-800">
                  <div>
                    <span className="font-semibold block">Paket Fast 50 Mbps</span>
                    <span className="text-[10px] text-slate-400">Periode 01 Nov - 30 Nov 2026</span>
                  </div>
                  <span className="font-mono font-bold">Rp 250.000</span>
                </div>
                <div className="bg-slate-50/80 px-3 py-2 flex justify-between border-t border-slate-200 font-extrabold text-slate-900">
                  <span>Total Tagihan:</span>
                  <span className="text-sky-700 font-mono text-xs">Rp 250.000</span>
                </div>
              </div>

              {/* Invoice Footer Mockup */}
              <div className="border-t border-slate-200 pt-3 text-[10px] text-slate-500 space-y-1">
                <span className="font-bold text-slate-700 block">Catatan & Petunjuk Pembayaran:</span>
                <p className="leading-relaxed whitespace-pre-line text-slate-600">
                  {formData.invoiceFooter ||
                    'Terima kasih atas kepercayaan Anda menggunakan layanan internet kami. Silakan transfer ke rekening resmi yang tertera.'}
                </p>
              </div>

              {/* Bottom Sign-off / Signature Preview */}
              <div className="pt-3 border-t border-dashed border-slate-200 flex items-center justify-between text-[10px] text-slate-500">
                <span>Penanggung Jawab / Pimpinan:</span>
                <span className="font-bold text-slate-800">
                  {formData.ownerName ? formData.ownerName : 'Budi Santoso (Owner)'}
                </span>
              </div>
            </div>
          </div>

          {/* Security & Multi-Tenant Isolation Info Card */}
          <div className="bg-gradient-to-br from-slate-900 to-slate-800 rounded-2xl p-5 text-white shadow-md space-y-3">
            <div className="flex items-center gap-2">
              <Lock className="h-5 w-5 text-sky-400" />
              <h4 className="font-bold text-xs text-white uppercase tracking-wider">
                Keamanan & Isolasi Data Multi-Tenant
              </h4>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Seluruh data pelanggan, konfigurasi billing, dan kredensial PPPoE/Radius Anda dienkripsi menggunakan standar militer <strong className="text-sky-300">AES-256 GCM</strong>.
            </p>
            <div className="p-3 bg-slate-800/80 rounded-xl border border-slate-700/80 text-[11px] text-slate-300 flex items-start gap-2">
              <Globe className="h-4 w-4 text-sky-400 flex-shrink-0 mt-0.5" />
              <span>
                Data Anda terisolasi penuh secara logis melalui <strong className="text-white">Tenant ID</strong> unik pada setiap query database PostgreSQL, menjamin kerahasiaan operasional ISP Anda.
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
