import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import {
  Building2,
  Globe,
  Phone,
  Mail,
  MapPin,
  FileText,
  Upload,
  Save,
  CheckCircle2,
  ShieldCheck,
  Users,
  Network
} from 'lucide-react';

export const ProfileISPPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [successMsg, setSuccessMsg] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    code: '',
    phone: '',
    email: '',
    address: '',
    logoUrl: '',
    invoiceHeader: '',
    invoiceFooter: ''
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
        invoiceFooter: profile.invoiceFooter || ''
      });
    }
  }, [profile]);

  const updateMutation = useMutation({
    mutationFn: async (payload: any) => api.put('/tenant/profile', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tenant-profile'] });
      setSuccessMsg(true);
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

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header */}
      <div>
        <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
          <Building2 className="h-5 w-5 text-sky-600" />
          <span>Profil & Konfigurasi ISP</span>
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Identitas bisnis ISP, informasi kontak resmi, kop invoice, dan status paket SaaS.
        </p>
      </div>

      {successMsg && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          <span>Profil ISP berhasil disimpan dan diperbarui!</span>
        </div>
      )}

      {/* SaaS Status Overview */}
      <div className="bg-gradient-to-r from-slate-900 via-sky-950 to-indigo-950 rounded-2xl p-6 text-white shadow-md grid grid-cols-1 md:grid-cols-4 gap-4">
        <div>
          <span className="text-[11px] text-sky-300 uppercase tracking-wider block font-semibold">Paket SaaS</span>
          <div className="text-xl font-extrabold text-white mt-1 flex items-center gap-2">
            <span>{profile?.planTier || 'STARTER'}</span>
            <span className="text-[10px] px-2 py-0.5 bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 rounded font-mono">
              {profile?.status || 'ACTIVE'}
            </span>
          </div>
          <span className="text-[11px] text-slate-400 mt-1 block">Status Langganan Platform</span>
        </div>

        <div>
          <span className="text-[11px] text-sky-300 uppercase tracking-wider block font-semibold">Kuota Pelanggan</span>
          <div className="text-xl font-extrabold text-white mt-1 flex items-center gap-1.5">
            <Users className="h-4 w-4 text-sky-400" />
            <span>{profile?.activeCustomerCount || 0} / {profile?.maxCustomers || 100}</span>
          </div>
          <span className="text-[11px] text-slate-400 mt-1 block">Pelanggan Aktif Terdaftar</span>
        </div>

        <div>
          <span className="text-[11px] text-sky-300 uppercase tracking-wider block font-semibold">Staf Terdaftar</span>
          <div className="text-xl font-extrabold text-white mt-1 flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-sky-400" />
            <span>{profile?.activeStaffCount || 1} / {profile?.maxStaff || 3}</span>
          </div>
          <span className="text-[11px] text-slate-400 mt-1 block">Akun Staf & Teknisi</span>
        </div>

        <div>
          <span className="text-[11px] text-sky-300 uppercase tracking-wider block font-semibold">Infrastruktur</span>
          <div className="text-xl font-extrabold text-white mt-1 flex items-center gap-1.5">
            <Network className="h-4 w-4 text-sky-400" />
            <span>{profile?.totalOdpCount || 0} Titik ODP</span>
          </div>
          <span className="text-[11px] text-slate-400 mt-1 block">Jaringan Aktif</span>
        </div>
      </div>

      {/* Profile Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          updateMutation.mutate(formData);
        }}
        className="space-y-6"
      >
        {/* Identitas Bisnis */}
        <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm space-y-4">
          <h3 className="font-bold text-slate-800 text-sm border-b pb-3 border-slate-100 flex items-center gap-2">
            <Building2 className="h-4 w-4 text-sky-600" />
            <span>Identitas Bisnis & Kontak Resmi</span>
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Nama Legal ISP / Usaha</label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Kode Unik ISP (Tenant Code)</label>
              <input
                type="text"
                disabled
                value={formData.code}
                className="w-full px-3 py-2 bg-slate-100 border border-slate-200 rounded-xl font-mono text-slate-500 cursor-not-allowed"
              />
              <span className="text-[10px] text-slate-400 mt-1 block">Kode tenant tidak dapat diubah</span>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Nomor WhatsApp Operasional ISP</label>
              <input
                type="text"
                required
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Email Resmi ISP</label>
              <input
                type="email"
                required
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block font-bold text-slate-700 mb-1">Alamat Kantor / Operasional</label>
              <textarea
                rows={2}
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
              />
            </div>
          </div>
        </div>

        {/* Branding & Invoice Headers */}
        <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm space-y-4">
          <h3 className="font-bold text-slate-800 text-sm border-b pb-3 border-slate-100 flex items-center gap-2">
            <FileText className="h-4 w-4 text-sky-600" />
            <span>Kustomisasi Tagihan & Kop Invoice</span>
          </h3>

          <div className="space-y-4 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Header Invoice (Kop Surat Tagihan)</label>
              <input
                type="text"
                placeholder="misal: NekoNet Broadband Fiber - Cepat, Stabil, Tanpa Batas"
                value={formData.invoiceHeader}
                onChange={(e) => setFormData({ ...formData, invoiceHeader: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
              />
              <span className="text-[11px] text-slate-400 mt-1 block">
                Teks ini akan dicetak di bagian paling atas invoice pelanggan.
              </span>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Footer Invoice (Catatan Kaki & Ucapan)</label>
              <textarea
                rows={2}
                placeholder="misal: Terima kasih atas kepercayaan Anda menggunakan layanan internet kami."
                value={formData.invoiceFooter}
                onChange={(e) => setFormData({ ...formData, invoiceFooter: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
              />
            </div>

            {/* Logo Upload */}
            <div>
              <label className="block font-bold text-slate-700 mb-1">Logo ISP</label>
              <div className="flex items-center gap-4 pt-1">
                {formData.logoUrl ? (
                  <img
                    src={formData.logoUrl}
                    alt="Logo ISP"
                    className="h-14 w-14 object-contain rounded-xl border border-slate-200 bg-slate-50 p-1"
                  />
                ) : (
                  <div className="h-14 w-14 rounded-xl border border-dashed border-slate-300 flex items-center justify-center text-slate-400 text-xs">
                    No Logo
                  </div>
                )}
                <div>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleLogoUpload}
                    className="text-xs text-slate-500 file:mr-2 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-sky-50 file:text-sky-700 hover:file:bg-sky-100"
                  />
                  {uploadingLogo && <span className="text-[10px] text-sky-600 block mt-1">Mengunggah logo...</span>}
                  <span className="text-[11px] text-slate-400 mt-1 block">Format JPG, PNG, atau WEBP maks 2 MB.</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Submit Button */}
        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={updateMutation.isPending}
            className="px-6 py-2.5 bg-sky-600 hover:bg-sky-700 text-white rounded-xl text-xs font-semibold shadow-md shadow-sky-600/20 flex items-center gap-2 transition-all disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            <span>{updateMutation.isPending ? 'Menyimpan...' : 'Simpan Perubahan Profil'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
