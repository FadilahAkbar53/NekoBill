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
  AlertTriangle,
  Clock,
  Check,
  Info,
  Router
} from 'lucide-react';
import { ServiceType, CustomerStatus } from '@isp/shared';

export const CustomerRegisterPage: React.FC = () => {
  const navigate = useNavigate();

  // Load active service packages
  const { data: packagesData } = useQuery({
    queryKey: ['packages', 'active'],
    queryFn: async () => {
      const res = await api.get('/packages', { params: { active: 'true' } });
      return res.data.data;
    }
  });

  // Load all ODPs with their nested ports
  const { data: odpsData } = useQuery({
    queryKey: ['network-odps'],
    queryFn: async () => {
      const res = await api.get('/network/odps');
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
    initialStatus: CustomerStatus.SURVEY_PENDING, // Default: Menunggu Survei
    odpPortId: '',
    notes: '',
    deviceModel: '',
    deviceSerialNumber: '',
    deviceMac: '',
    cableDetails: '',
    consentAgreed: false
  });

  // Mode ODP: 'later' (Tentukan saat survei) vs 'now' (Pilih ODP & Port sekarang)
  const [portAssignmentMode, setPortAssignmentMode] = useState<'later' | 'now'>('later');
  const [selectedOdpId, setSelectedOdpId] = useState<string>('');

  const [duplicateWarnings, setDuplicateWarnings] = useState<string[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<any | null>(null);

  // Phone sanitizer: allows only digits and leading '+'
  const handlePhoneChange = (val: string, field: 'phone' | 'altPhone') => {
    let cleaned = val.replace(/[^\d+]/g, '');
    if (cleaned.includes('+')) {
      cleaned = '+' + cleaned.replace(/\+/g, '');
    }
    cleaned = cleaned.slice(0, 16);
    setFormData((prev) => ({ ...prev, [field]: cleaned }));
    if (field === 'phone') {
      checkDuplicate(cleaned);
    }
  };

  // NIK sanitizer: numbers only, max 16 digits
  const handleNikChange = (val: string) => {
    const cleaned = val.replace(/\D/g, '').slice(0, 16);
    setFormData((prev) => ({ ...prev, nik: cleaned }));
  };

  // Check duplicate when phone changes
  const checkDuplicate = async (phone: string) => {
    if (phone.length >= 9) {
      try {
        const res = await api.post('/customers/check-duplicates', { phone });
        setDuplicateWarnings(res.data.warnings || []);
      } catch (e) {
        // ignore
      }
    } else {
      setDuplicateWarnings([]);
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
      setErrorMessage('Persetujuan syarat ketentuan dan regulasi PDP wajib dicentang');
      return;
    }

    registerMutation.mutate({
      ...formData,
      nik: formData.nik || undefined,
      email: formData.email || undefined,
      odpPortId: portAssignmentMode === 'now' && formData.odpPortId ? formData.odpPortId : undefined
    });
  };

  // Find currently selected ODP for visual port rendering
  const selectedOdp = odpsData?.find((o: any) => o.id === selectedOdpId);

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
          <div><span className="text-slate-400">Status Awal:</span> <strong className={successInfo.customer.status === CustomerStatus.ACTIVE ? 'text-emerald-700' : 'text-amber-600'}>{successInfo.customer.status}</strong></div>
          <div><span className="text-slate-400">Password Portal Sementara:</span> <strong className="text-emerald-700">{successInfo.defaultPortalPassword}</strong></div>
        </div>
        <p className="text-xs text-slate-500">
          Akun pelanggan telah terdaftar dalam sistem. Pelanggan dapat masuk ke portal menggunakan ID Pelanggan atau nomor telepon beserta password di atas.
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
                initialStatus: CustomerStatus.SURVEY_PENDING,
                odpPortId: '',
                notes: '',
                deviceModel: '',
                deviceSerialNumber: '',
                deviceMac: '',
                cableDetails: '',
                consentAgreed: false
              });
              setPortAssignmentMode('later');
              setSelectedOdpId('');
            }}
            className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl"
          >
            Daftar Lagi
          </button>
          <button
            onClick={() => navigate('/customers')}
            className="flex-1 py-2.5 bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold rounded-xl shadow-sm"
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
          className="p-2 text-slate-400 hover:text-slate-700 bg-white border border-slate-200 rounded-xl transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <UserPlus className="h-5 w-5 text-sky-600" />
            <span>Formulir Pendaftaran Pelanggan Digital (WiFi FTTH)</span>
          </h2>
          <p className="text-xs text-slate-500">
            Standar formulir pemasangan baru sesuai proses bisnis ISP dan regulasi PDP.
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
            <div key={idx} className="pl-5 text-[11px] list-disc">• {w}</div>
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
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 text-slate-800"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                NIK KTP (16 Digit) <span className="text-slate-400 font-normal">(Disimpan Terenkripsi)</span>
              </label>
              <input
                type="text"
                maxLength={16}
                placeholder="Hanya 16 digit angka (opsional)"
                value={formData.nik}
                onChange={(e) => handleNikChange(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 text-slate-800"
              />
              <span className="text-[10px] text-slate-400 mt-1 block">
                {formData.nik ? `${formData.nik.length}/16 digit` : 'Hanya angka, maksimal 16 digit'}
              </span>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Nomor WhatsApp Aktif <span className="text-rose-500">*</span>
              </label>
              <input
                type="tel"
                required
                maxLength={16}
                placeholder="081234567890 atau +6281234567890"
                value={formData.phone}
                onChange={(e) => handlePhoneChange(e.target.value, 'phone')}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 text-slate-800 font-semibold"
              />
              <span className="text-[10px] text-slate-400 mt-1 block">
                Hanya angka & tanda + (maks. 16 karakter). Digunakan untuk notifikasi tagihan & login portal.
              </span>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Nomor Telepon Alternatif / Rumah</label>
              <input
                type="tel"
                maxLength={16}
                placeholder="081987654321 (opsional)"
                value={formData.altPhone}
                onChange={(e) => handlePhoneChange(e.target.value, 'altPhone')}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 text-slate-800"
              />
              <span className="text-[10px] text-slate-400 mt-1 block">
                Kontak darurat atau keluarga jika nomor utama tidak aktif.
              </span>
            </div>

            <div className="md:col-span-2">
              <label className="block font-bold text-slate-700 mb-1">Email Pelanggan</label>
              <input
                type="email"
                placeholder="nama@gmail.com (opsional untuk e-invoice)"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 text-slate-800"
              />
            </div>
          </div>
        </div>

        {/* BAGIAN B: Alamat Pemasangan */}
        <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <MapPin className="h-4 w-4 text-sky-600" />
            <h3 className="font-bold text-slate-800 text-sm">B. Alamat Pemasangan Jaringan FTTH</h3>
          </div>

          <div className="space-y-4 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Alamat Lengkap Lokasi Rumah / Kantor <span className="text-rose-500">*</span>
              </label>
              <textarea
                rows={2}
                required
                placeholder="Nama jalan, nomor rumah, blok, patokan bangunan..."
                value={formData.installationAddress}
                onChange={(e) => setFormData({ ...formData, installationAddress: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 text-slate-800"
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

        {/* BAGIAN C: Pilihan Paket Layanan & Status Awal */}
        <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm space-y-5">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Wifi className="h-4 w-4 text-sky-600" />
            <h3 className="font-bold text-slate-800 text-sm">C. Layanan Internet & Status Aktivasi</h3>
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
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 text-slate-800"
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
              <label className="block font-bold text-slate-700 mb-1">Peruntukan Layanan</label>
              <select
                value={formData.serviceType}
                onChange={(e) => setFormData({ ...formData, serviceType: e.target.value as ServiceType })}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800"
              >
                <option value={ServiceType.HOME}>WiFi Rumah Tangga (Home)</option>
                <option value={ServiceType.BUSINESS}>WiFi Usaha / UMKM (Business)</option>
                <option value={ServiceType.OFFICE}>Internet Kantor (Office)</option>
                <option value={ServiceType.OTHER}>Lainnya</option>
              </select>
            </div>
          </div>

          {/* Status Awal Pendaftaran (Default: Menunggu Survei, Pilihan: Langsung Aktif) */}
          <div className="pt-2 border-t border-slate-100 text-xs">
            <label className="block font-bold text-slate-700 mb-2">
              Status Awal Pendaftaran Layanan
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {/* Option 1: Menunggu Survei (DEFAULT) */}
              <button
                type="button"
                onClick={() => setFormData({ ...formData, initialStatus: CustomerStatus.SURVEY_PENDING })}
                className={`p-4 rounded-xl border-2 text-left transition-all ${
                  formData.initialStatus === CustomerStatus.SURVEY_PENDING
                    ? 'border-sky-500 bg-sky-50/50 shadow-xs ring-1 ring-sky-500/20'
                    : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/50 text-slate-600'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-sky-600" />
                    <span className="font-extrabold text-xs text-slate-900">Menunggu Survei Teknis</span>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 bg-sky-100 text-sky-700 rounded-full">
                    Default (SOP)
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Pelanggan baru masuk ke antrean survei lapangan. Tim teknisi akan memeriksa jalur kabel FO & redaman optik sebelum instalasi.
                </p>
              </button>

              {/* Option 2: Langsung Aktif */}
              <button
                type="button"
                onClick={() => setFormData({ ...formData, initialStatus: CustomerStatus.ACTIVE })}
                className={`p-4 rounded-xl border-2 text-left transition-all ${
                  formData.initialStatus === CustomerStatus.ACTIVE
                    ? 'border-emerald-500 bg-emerald-50/50 shadow-xs ring-1 ring-emerald-500/20'
                    : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/50 text-slate-600'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    <span className="font-extrabold text-xs text-slate-900">Langsung Aktif</span>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded-full">
                    Siap Pakai
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Layanan langsung diaktifkan tanpa survei (cocok untuk migrasi pelanggan lama atau teknisi sudah menyelesaikan instalasi di tempat).
                </p>
              </button>
            </div>
          </div>
        </div>

        {/* BAGIAN D: Penugasan ODP & Port Jaringan (2-Step Visual Interface) */}
        <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Network className="h-4 w-4 text-sky-600" />
              <h3 className="font-bold text-slate-800 text-sm">D. Penugasan ODP & Port Distribusi FTTH</h3>
            </div>
            <span className="text-[11px] font-medium text-slate-400">Alokasi port kabel fiber</span>
          </div>

          {/* Mode Selector Toggle */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-1 text-xs">
            <button
              type="button"
              onClick={() => {
                setPortAssignmentMode('later');
                setFormData({ ...formData, odpPortId: '' });
              }}
              className={`p-3.5 rounded-xl border-2 text-left transition-all flex items-center justify-between ${
                portAssignmentMode === 'later'
                  ? 'border-sky-500 bg-sky-50/50 text-sky-950 font-bold shadow-xs'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Clock className="h-4 w-4 text-sky-600 flex-shrink-0" />
                <div>
                  <div className="text-xs font-bold text-slate-900">Ditentukan Nanti saat Survei</div>
                  <div className="text-[10px] text-slate-500 font-normal mt-0.5">Dialokasikan oleh teknisi lapangan</div>
                </div>
              </div>
              {portAssignmentMode === 'later' && <CheckCircle2 className="h-4 w-4 text-sky-600 flex-shrink-0" />}
            </button>

            <button
              type="button"
              onClick={() => setPortAssignmentMode('now')}
              className={`p-3.5 rounded-xl border-2 text-left transition-all flex items-center justify-between ${
                portAssignmentMode === 'now'
                  ? 'border-sky-500 bg-sky-50/50 text-sky-950 font-bold shadow-xs'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Network className="h-4 w-4 text-sky-600 flex-shrink-0" />
                <div>
                  <div className="text-xs font-bold text-slate-900">Pilih ODP & Port Sekarang</div>
                  <div className="text-[10px] text-slate-500 font-normal mt-0.5">Alokasikan titik port secara visual</div>
                </div>
              </div>
              {portAssignmentMode === 'now' && <CheckCircle2 className="h-4 w-4 text-sky-600 flex-shrink-0" />}
            </button>
          </div>

          {/* When Port Mode is 'now': Interactive Visual ODP & Port Selector */}
          {portAssignmentMode === 'now' && (
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-4 text-xs">
              {/* Step 1: Dropdown ODP */}
              <div>
                <label className="block font-bold text-slate-800 mb-1.5 flex items-center justify-between">
                  <span>1. Pilih Titik Kotak ODP Terdekat</span>
                  <span className="text-[11px] font-normal text-slate-500">
                    Total: {odpsData?.length || 0} ODP terpasang
                  </span>
                </label>
                <select
                  value={selectedOdpId}
                  onChange={(e) => {
                    setSelectedOdpId(e.target.value);
                    setFormData({ ...formData, odpPortId: '' });
                  }}
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 text-slate-800 shadow-xs"
                >
                  <option value="">-- Pilih Titik ODP --</option>
                  {odpsData?.map((odp: any) => (
                    <option key={odp.id} value={odp.id} disabled={odp.isFull}>
                      {odp.code} - {odp.name} ({odp.odc?.name || 'ODC Induk'}) • [Tersedia: {odp.availablePorts}/{odp.totalPorts} port] {odp.isFull ? '(PENUH)' : ''}
                    </option>
                  ))}
                </select>
                <span className="text-[11px] text-slate-400 mt-1 block">
                  Pilih tiang ODP yang melayani area rumah calon pelanggan.
                </span>
              </div>

              {/* Step 2: Visual Port Grid */}
              {selectedOdp && (
                <div className="space-y-3 pt-3 border-t border-slate-200">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-bold text-slate-800 block">
                        2. Pilih Nomor Port pada Kotak ODP: <span className="font-mono text-sky-700">{selectedOdp.code}</span>
                      </span>
                      <span className="text-[11px] text-slate-500">
                        Lokasi: {selectedOdp.name} ({selectedOdp.odc?.region?.name || 'Wilayah'})
                      </span>
                    </div>
                    <span className="text-[11px] font-bold px-2.5 py-1 bg-emerald-100 text-emerald-800 rounded-lg">
                      {selectedOdp.availablePorts} Port Tersedia
                    </span>
                  </div>

                  {/* Interactive Visual Port Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-8 gap-2 pt-1">
                    {selectedOdp.ports?.map((port: any) => {
                      const isSelected = formData.odpPortId === port.id;
                      const isUsed = port.isUsed;

                      return (
                        <button
                          key={port.id}
                          type="button"
                          disabled={isUsed}
                          onClick={() => setFormData({ ...formData, odpPortId: port.id })}
                          className={`py-3 px-2 rounded-xl text-xs font-bold transition-all flex flex-col items-center justify-center gap-1 border-2 ${
                            isUsed
                              ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed opacity-60'
                              : isSelected
                              ? 'bg-sky-600 border-sky-600 text-white shadow-md shadow-sky-600/30 scale-105 ring-2 ring-sky-500/20'
                              : 'bg-emerald-50 hover:bg-emerald-100 border-emerald-300 text-emerald-800 hover:scale-[1.02] cursor-pointer'
                          }`}
                        >
                          <div className="text-[11px] font-mono">Port {port.portNumber}</div>
                          <div className="text-[9px] font-semibold uppercase tracking-wider">
                            {isUsed ? 'Terpakai' : isSelected ? '✓ Dipilih' : 'Kosong'}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Color Legend */}
                  <div className="flex items-center gap-4 text-[11px] text-slate-500 pt-1">
                    <div className="flex items-center gap-1.5">
                      <span className="h-3 w-3 rounded-full bg-emerald-500 flex-shrink-0" />
                      <span>Kosong (Bisa dipilih)</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="h-3 w-3 rounded-full bg-sky-600 flex-shrink-0" />
                      <span>Port Terpilih</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="h-3 w-3 rounded-full bg-slate-300 flex-shrink-0" />
                      <span>Sudah Terpakai</span>
                    </div>
                  </div>

                  {/* Selected Port Confirmation Callout */}
                  {formData.odpPortId && (
                    <div className="p-3 bg-sky-100/70 border border-sky-300 text-sky-950 rounded-xl text-xs flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-sky-700 flex-shrink-0" />
                        <span>
                          Port yang dialokasikan:{' '}
                          <strong className="font-mono text-sky-800">
                            {selectedOdp.code} - Port {selectedOdp.ports?.find((p: any) => p.id === formData.odpPortId)?.portNumber}
                          </strong>
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, odpPortId: '' })}
                        className="text-[11px] text-rose-600 hover:underline font-semibold"
                      >
                        Batal Pilih
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* BAGIAN E: Informasi Alat & Perangkat Pelanggan */}
        <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Router className="h-4 w-4 text-sky-600" />
              <h3 className="font-bold text-slate-800 text-sm">E. Informasi Alat & Perangkat Pelanggan (CPE / ONT)</h3>
            </div>
            <span className="text-[11px] font-medium text-slate-400">Data modem, SN, & kabel</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            {/* Nama Modem / Merek Tipe */}
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Nama Modem / Merek & Tipe
              </label>
              <input
                type="text"
                placeholder="Contoh: ZTE F609, Huawei HG8245H5, Fiberhome AN5506"
                value={formData.deviceModel}
                onChange={(e) => setFormData({ ...formData, deviceModel: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 text-slate-800"
              />
              <span className="text-[11px] text-slate-400 mt-1 block">
                Merek dan tipe modem ONT yang dipasang di tempat pelanggan.
              </span>
            </div>

            {/* Serial Number (SN) */}
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Nomor Seri Perangkat (Serial Number / SN)
              </label>
              <input
                type="text"
                placeholder="Contoh: ZTEGC8923401 atau HWTC12345678"
                value={formData.deviceSerialNumber}
                onChange={(e) => setFormData({ ...formData, deviceSerialNumber: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono font-semibold focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 text-slate-800 uppercase"
              />
              <span className="text-[11px] text-slate-400 mt-1 block">
                Barcode nomor seri di belakang modem ONT pelanggan.
              </span>
            </div>

            {/* Kabel FO & LAN */}
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Informasi Kabel FO / LAN
              </label>
              <input
                type="text"
                placeholder="Contoh: Dropcore FO 85 meter + LAN Cat6 10 meter"
                value={formData.cableDetails}
                onChange={(e) => setFormData({ ...formData, cableDetails: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 text-slate-800"
              />
              <span className="text-[11px] text-slate-400 mt-1 block">
                Panjang dan jenis tarikan kabel dropcore FO dari ODP serta kabel LAN.
              </span>
            </div>

            {/* MAC Address (Opsional) */}
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Alamat MAC (MAC Address - Opsional)
              </label>
              <input
                type="text"
                placeholder="Contoh: 00:1A:2B:3C:4D:5E"
                value={formData.deviceMac}
                onChange={(e) => setFormData({ ...formData, deviceMac: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-xs focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 text-slate-800 uppercase"
              />
              <span className="text-[11px] text-slate-400 mt-1 block">
                Alamat fisik hardware modem (opsional untuk bind DHCP/PPPoE).
              </span>
            </div>
          </div>
        </div>

        {/* BAGIAN F: Persetujuan Syarat & PDP */}
        <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            <h3 className="font-bold text-slate-800 text-sm">F. Persetujuan Layanan & Regulasi PDP</h3>
          </div>

          <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 text-xs text-slate-600 space-y-2">
            <p>
              Dengan ini pemohon menyatakan data yang diisi adalah benar dan menyetujui syarat & ketentuan berlangganan internet FTTH, termasuk pemrosesan data pribadi untuk operasional penagihan dan teknis jaringan.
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

        {/* Action Buttons */}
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
