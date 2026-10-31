import React, { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { useNavigate, Link } from 'react-router-dom';
import {
  UserPlus,
  ArrowLeft,
  User,
  MapPin,
  Wifi,
  Network,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle
} from 'lucide-react';
import { ServiceType } from '@isp/shared';

export const CustomerRegisterPage: React.FC = () => {
  const navigate = useNavigate();

  // Load packages & available ports
  const { data: packagesData } = useQuery({
    queryKey: ['packages', 'active'],
    queryFn: async () => {
      const res = await api.get('/packages', { params: { active: 'true' } });
      return res.data.data;
    }
  });

  const { data: availablePortsData } = useQuery({
    queryKey: ['available-ports'],
    queryFn: async () => {
      const res = await api.get('/network/ports/available');
      return res.data.data;
    }
  });

  const [formData, setFormData] = useState({
    fullName: '',
    nik: '',
    phone: '',
    altPhone: '',
    email: '',
    ktpAddress: '',
    installationAddress: '',
    rtRw: '',
    village: 'Dago',
    district: 'Coblong',
    regency: 'Kota Bandung',
    province: 'Jawa Barat',
    packageId: '',
    serviceType: ServiceType.HOME,
    odpPortId: '',
    notes: '',
    consentAgreed: false
  });

  const [duplicateWarnings, setDuplicateWarnings] = useState<string[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<any | null>(null);

  // Check duplicate when phone changes
  const checkDuplicate = async (phone: string) => {
    if (phone.length >= 9) {
      try {
        const res = await api.post('/customers/check-duplicates', { phone });
        setDuplicateWarnings(res.data.warnings || []);
      } catch (e) {
        // ignore
      }
    }
  };

  const registerMutation = useMutation({
    mutationFn: async (payload: any) => {
      const res = await api.post('/customers/register', payload);
      return res.data;
    },
    onSuccess: (res) => {
      setSuccessInfo(res.data);
    },
    onError: (err: any) => {
      setErrorMessage(err.response?.data?.message || err.message || 'Pendaftaran gagal');
    }
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!formData.packageId) {
      setErrorMessage('Pilih paket layanan internet terlebih dahulu');
      return;
    }

    if (!formData.consentAgreed) {
      setErrorMessage('Persetujuan syarat ketentuan dan PDP wajib dicentang');
      return;
    }

    registerMutation.mutate({
      ...formData,
      nik: formData.nik || undefined,
      email: formData.email || undefined,
      odpPortId: formData.odpPortId || undefined
    });
  };

  if (successInfo) {
    return (
      <div className="max-w-xl mx-auto bg-white rounded-2xl p-8 border border-slate-100 shadow-xl text-center space-y-4">
        <div className="h-16 w-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
          <CheckCircle2 className="h-8 w-8" />
        </div>
        <h2 className="text-xl font-bold text-slate-800">Pelanggan Berhasil Didaftarkan!</h2>
        <div className="bg-slate-50 p-4 rounded-xl text-left text-xs space-y-1.5 border border-slate-100 font-mono">
          <div><span className="text-slate-400">ID Pelanggan:</span> <strong className="text-sky-700">{successInfo.customer.customerNumber}</strong></div>
          <div><span className="text-slate-400">Nama:</span> <strong className="text-slate-800">{successInfo.customer.fullName}</strong></div>
          <div><span className="text-slate-400">Status Awal:</span> <strong className="text-amber-600">{successInfo.customer.status}</strong></div>
          <div><span className="text-slate-400">Password Portal Sementara:</span> <strong className="text-emerald-700">{successInfo.defaultPortalPassword}</strong></div>
        </div>
        <p className="text-xs text-slate-500">
          Akun portal pelanggan telah disiapkan. Pelanggan dapat masuk menggunakan ID Pelanggan atau nomor telepon beserta password di atas.
        </p>
        <div className="pt-2 flex gap-3">
          <button
            onClick={() => {
              setSuccessInfo(null);
              setFormData({
                fullName: '',
                nik: '',
                phone: '',
                altPhone: '',
                email: '',
                ktpAddress: '',
                installationAddress: '',
                rtRw: '',
                village: 'Dago',
                district: 'Coblong',
                regency: 'Kota Bandung',
                province: 'Jawa Barat',
                packageId: '',
                serviceType: ServiceType.HOME,
                odpPortId: '',
                notes: '',
                consentAgreed: false
              });
            }}
            className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl"
          >
            Daftar Lagi
          </button>
          <button
            onClick={() => navigate('/customers')}
            className="flex-1 py-2.5 bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold rounded-xl"
          >
            Kembali ke Daftar Pelanggan
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Link
          to="/customers"
          className="p-2 text-slate-400 hover:text-slate-700 bg-white border border-slate-200 rounded-xl"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <UserPlus className="h-5 w-5 text-sky-600" />
            <span>Formulir Pendaftaran Pelanggan Digital (WiFi FTTH)</span>
          </h2>
          <p className="text-xs text-slate-500">
            Standar formulir pemasangan baru sesuai aturan bisnis dan regulasi PDP.
          </p>
        </div>
      </div>

      {errorMessage && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 flex-shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {duplicateWarnings.length > 0 && (
        <div className="p-3 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl text-xs space-y-1">
          <div className="font-semibold flex items-center gap-1.5">
            <AlertTriangle className="h-4 w-4 text-amber-600" />
            <span>Peringatan Duplikasi Data:</span>
          </div>
          {duplicateWarnings.map((w, idx) => (
            <p key={idx} className="pl-5 text-[11px]">{w}</p>
          ))}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* BAGIAN A: Data Diri */}
        <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <User className="h-4 w-4 text-sky-600" />
            <h3 className="font-bold text-slate-800 text-sm">A. Data Diri Pemohon</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Nama Lengkap Pendaftar <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="Sesuai KTP"
                value={formData.fullName}
                onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                NIK KTP (16 Digit) <span className="text-slate-400 font-normal">(Disimpan Terenkripsi)</span>
              </label>
              <input
                type="text"
                maxLength={16}
                placeholder="3201xxxxxxxxxxxx"
                value={formData.nik}
                onChange={(e) => setFormData({ ...formData, nik: e.target.value.replace(/\D/g, '') })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Nomor WhatsApp Aktif <span className="text-rose-500">*</span>
              </label>
              <input
                type="tel"
                required
                placeholder="081234567890"
                value={formData.phone}
                onChange={(e) => {
                  setFormData({ ...formData, phone: e.target.value });
                  checkDuplicate(e.target.value);
                }}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Email Pelanggan</label>
              <input
                type="email"
                placeholder="nama@gmail.com (opsional)"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
              />
            </div>
          </div>
        </div>

        {/* BAGIAN B: Alamat Pemasangan */}
        <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <MapPin className="h-4 w-4 text-sky-600" />
            <h3 className="font-bold text-slate-800 text-sm">B. Alamat Pemasangan Jaringan</h3>
          </div>

          <div className="space-y-4 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Alamat Lengkap Lokasi Rumah / Kantor <span className="text-rose-500">*</span>
              </label>
              <textarea
                rows={2}
                required
                placeholder="Nama jalan, nomor rumah, patokan bangunan..."
                value={formData.installationAddress}
                onChange={(e) => setFormData({ ...formData, installationAddress: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
              />
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">RT / RW</label>
                <input
                  type="text"
                  placeholder="001 / 005"
                  value={formData.rtRw}
                  onChange={(e) => setFormData({ ...formData, rtRw: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Kelurahan / Desa</label>
                <input
                  type="text"
                  required
                  value={formData.village}
                  onChange={(e) => setFormData({ ...formData, village: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Kecamatan</label>
                <input
                  type="text"
                  required
                  value={formData.district}
                  onChange={(e) => setFormData({ ...formData, district: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Kabupaten / Kota</label>
                <input
                  type="text"
                  required
                  value={formData.regency}
                  onChange={(e) => setFormData({ ...formData, regency: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                />
              </div>
            </div>
          </div>
        </div>

        {/* BAGIAN C: Pilihan Paket Layanan */}
        <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Wifi className="h-4 w-4 text-sky-600" />
            <h3 className="font-bold text-slate-800 text-sm">C. Layanan Internet</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Pilih Paket Internet <span className="text-rose-500">*</span>
              </label>
              <select
                required
                value={formData.packageId}
                onChange={(e) => setFormData({ ...formData, packageId: e.target.value })}
                className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
              >
                <option value="">-- Pilih Paket Layanan ISP --</option>
                {packagesData?.map((pkg: any) => (
                  <option key={pkg.id} value={pkg.id}>
                    {pkg.name} ({pkg.speedMbps} Mbps) - Rp {pkg.monthlyFee.toLocaleString('id-ID')}/bln
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Jenis Penggunaan</label>
              <select
                value={formData.serviceType}
                onChange={(e) => setFormData({ ...formData, serviceType: e.target.value as ServiceType })}
                className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium"
              >
                <option value={ServiceType.HOME}>WiFi Rumah Tangga</option>
                <option value={ServiceType.BUSINESS}>WiFi Usaha / UMKM</option>
                <option value={ServiceType.OFFICE}>Internet Kantor</option>
                <option value={ServiceType.OTHER}>Lainnya</option>
              </select>
            </div>
          </div>
        </div>

        {/* BAGIAN D: Penugasan ODP & Port Jaringan */}
        <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Network className="h-4 w-4 text-sky-600" />
            <h3 className="font-bold text-slate-800 text-sm">D. Penugasan ODP & Port Jaringan</h3>
          </div>

          <div className="text-xs">
            <label className="block font-bold text-slate-700 mb-1">
              Pilih Titik ODP & Port Tersedia (Opsional saat pendaftaran awal)
            </label>
            <select
              value={formData.odpPortId}
              onChange={(e) => setFormData({ ...formData, odpPortId: e.target.value })}
              className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-medium focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
            >
              <option value="">-- Ditentukan Nanti oleh Teknisi saat Survei --</option>
              {availablePortsData?.map((port: any) => (
                <option key={port.id} value={port.id}>
                  {port.odp.code} - Port {port.portNumber} ({port.odp.name})
                </option>
              ))}
            </select>
            <span className="text-[11px] text-slate-400 mt-1 block">
              Hanya port yang masih kosong yang ditampilkan dalam daftar.
            </span>
          </div>
        </div>

        {/* BAGIAN E: Persetujuan Regulasi PDP */}
        <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            <h3 className="font-bold text-slate-800 text-sm">E. Persetujuan Layanan & Data Pribadi (PDP)</h3>
          </div>

          <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 text-xs text-slate-600 space-y-2">
            <p>
              Dengan ini pemohon menyatakan bahwa data yang diisi adalah benar dan menyetujui syarat & ketentuan berlangganan internet FTTH, termasuk pemrosesan data pribadi untuk operasional penagihan dan teknis jaringan.
            </p>
            <label className="flex items-center gap-2.5 pt-2 cursor-pointer font-bold text-slate-800">
              <input
                type="checkbox"
                required
                checked={formData.consentAgreed}
                onChange={(e) => setFormData({ ...formData, consentAgreed: e.target.checked })}
                className="h-4 w-4 text-sky-600 rounded border-slate-300 focus:ring-sky-500"
              />
              <span>Saya menyetujui Syarat & Ketentuan serta Kebijakan Privasi ISP</span>
            </label>
          </div>
        </div>

        {/* Submit Button */}
        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={() => navigate('/customers')}
            className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl text-xs transition-all"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={registerMutation.isPending}
            className="px-6 py-2.5 bg-sky-600 hover:bg-sky-700 text-white font-semibold rounded-xl text-xs shadow-md shadow-sky-600/25 transition-all disabled:opacity-50"
          >
            {registerMutation.isPending ? 'Mendaftarkan...' : 'Simpan & Daftarkan Pelanggan'}
          </button>
        </div>
      </form>
    </div>
  );
};

