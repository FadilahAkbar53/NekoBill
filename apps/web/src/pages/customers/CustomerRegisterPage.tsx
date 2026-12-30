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
  Router,
  Lock,
  Eye,
  EyeOff,
  MessageCircle
} from 'lucide-react';
import { ServiceType, CustomerStatus } from '@isp/shared';
import { useAuth } from '../../contexts/AuthContext';
import { KtpCaptureUpload } from '../../components/customers/KtpCaptureUpload';
import { composeFullKtpAddress, type KtpParsedData } from '../../lib/ktpOcr';
import { buildWaUrl, buildWelcomeCustomerMessage } from '../../lib/whatsappTemplates';

export const CustomerRegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const { staffUser } = useAuth();
  const isTechnician = staffUser?.role === 'STAFF' && staffUser?.subRole === 'TECHNICIAN';

  // Load active service packages
  const { data: packagesData } = useQuery({
    queryKey: ['packages', 'active'],
    queryFn: async () => {
      const res = await api.get('/packages', { params: { active: 'true' } });
      return res.data.data;
    }
  });

  // Load regions
  const { data: regionsData } = useQuery({
    queryKey: ['network-regions'],
    queryFn: async () => (await api.get('/network/regions')).data.data
  });

  // Load ODCs
  const { data: odcsData } = useQuery({
    queryKey: ['network-odcs'],
    queryFn: async () => (await api.get('/network/odcs')).data.data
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
    village: '',
    district: '',
    regency: '',
    province: '',
    packageId: '',
    serviceType: ServiceType.HOME,
    initialStatus: CustomerStatus.WAITING_CONFIRMATION, // Default: Menunggu Konfirmasi Owner
    odpPortId: '',
    pppoeUsername: '',
    pppoePassword: '',
    notes: '',
    deviceModel: '',
    deviceSerialNumber: '',
    deviceMac: '',
    cableDetails: '',
    portalPassword: '',
    confirmPortalPassword: '',
    consentAgreed: false
  });
  const [showPortalPwd, setShowPortalPwd] = useState(false);
  const [showConfirmPortalPwd, setShowConfirmPortalPwd] = useState(false);
  const [showPppoePwd, setShowPppoePwd] = useState(false);

  // Mode ODP: 'later' (Tentukan saat survei) vs 'now' (Pilih ODP & Port sekarang)
  const [portAssignmentMode, setPortAssignmentMode] = useState<'later' | 'now'>('later');
  const [selectedRegionId, setSelectedRegionId] = useState<string>('');
  const [selectedOdcId, setSelectedOdcId] = useState<string>('');
  const [odpSearchQuery, setOdpSearchQuery] = useState<string>('');
  const [selectedOdpId, setSelectedOdpId] = useState<string>('');

  // Cascading Filtered ODCs & ODPs
  const filteredOdcs = selectedRegionId
    ? odcsData?.filter((odc: any) => odc.regionId === selectedRegionId || odc.region?.id === selectedRegionId)
    : odcsData;

  const filteredOdps = (odpsData || []).filter((odp: any) => {
    if (selectedRegionId && odp.odc?.region?.id !== selectedRegionId && odp.odc?.regionId !== selectedRegionId) {
      return false;
    }
    if (selectedOdcId && odp.odcId !== selectedOdcId && odp.odc?.id !== selectedOdcId) {
      return false;
    }
    if (odpSearchQuery.trim()) {
      const q = odpSearchQuery.toLowerCase();
      const matchCode = odp.code?.toLowerCase().includes(q);
      const matchName = odp.name?.toLowerCase().includes(q);
      return matchCode || matchName;
    }
    return true;
  });

  const [duplicateWarnings, setDuplicateWarnings] = useState<string[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<any | null>(null);
  const [ktpFile, setKtpFile] = useState<File | null>(null);
  const [uploadedKtp, setUploadedKtp] = useState<{ file: File; name: string; url: string } | null>(null);
  const [isUploadingKtp, setIsUploadingKtp] = useState(false);

  const formatApiErrorMessage = (err: any, fallback: string) => {
    const data = err?.response?.data;
    if (Array.isArray(data?.errors) && data.errors.length > 0) {
      const details = data.errors
        .map((e: any) => (e.field ? `${e.field}: ${e.message}` : e.message))
        .join(' • ');
      return `${data.message || fallback} (${details})`;
    }
    return data?.message || err?.message || fallback;
  };

  const handleOcrDetected = (detected: KtpParsedData) => {
    setFormData((prev) => {
      const nextRtRw = prev.rtRw.trim() ? prev.rtRw : detected.rtRw || prev.rtRw;
      const nextVillage = prev.village.trim() ? prev.village : detected.village || prev.village;
      const nextDistrict = prev.district.trim() ? prev.district : detected.district || prev.district;

      // Alamat Lengkap menggabungkan hanya bagian yang benar-benar terdeteksi:
      // (alamat, RT/RW, Kel/Desa, Kecamatan)
      const combinedAddress =
        detected.fullAddress ||
        composeFullKtpAddress({
          address: detected.address,
          rtRw: detected.rtRw,
          village: detected.village,
          district: detected.district
        });

      return {
        ...prev,
        fullName: prev.fullName.trim() ? prev.fullName : detected.fullName || prev.fullName,
        nik: prev.nik.trim() ? prev.nik : detected.nik || prev.nik,
        ktpAddress: prev.ktpAddress.trim() ? prev.ktpAddress : combinedAddress || prev.ktpAddress,
        installationAddress: prev.installationAddress.trim()
          ? prev.installationAddress
          : combinedAddress || prev.installationAddress,
        rtRw: nextRtRw,
        village: nextVillage,
        district: nextDistrict
      };
    });
  };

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
      setErrorMessage(formatApiErrorMessage(err, 'Pendaftaran gagal'));
    }
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (formData.nik && (formData.nik.length < 14 || formData.nik.length > 16)) {
      setErrorMessage(
        `NIK KTP harus 14–16 digit (saat ini ${formData.nik.length} digit), atau kosongkan jika belum ada.`
      );
      return;
    }

    if (!formData.packageId) {
      setErrorMessage('Pilih paket layanan internet terlebih dahulu');
      return;
    }

    if (!formData.portalPassword || formData.portalPassword.length < 6) {
      setErrorMessage('Password login portal pelanggan wajib diisi minimal 6 karakter');
      return;
    }

    if (formData.portalPassword !== formData.confirmPortalPassword) {
      setErrorMessage('Konfirmasi password tidak identik dengan password portal pelanggan');
      return;
    }

    if (!formData.consentAgreed) {
      setErrorMessage('Persetujuan syarat ketentuan dan regulasi PDP wajib dicentang');
      return;
    }

    let ktpImageUrl: string | undefined;
    if (ktpFile) {
      const trimmedApplicant = formData.fullName.trim();
      if (uploadedKtp && uploadedKtp.file === ktpFile && uploadedKtp.name === trimmedApplicant) {
        ktpImageUrl = uploadedKtp.url;
      } else {
        try {
          setIsUploadingKtp(true);
          const fd = new FormData();
          fd.append('file', ktpFile);
          fd.append('category', 'CUSTOMER_KTP');
          // Ensures filename format: <nama ISP>_<nama pendaftar>_<tanggal upload>
          fd.append('itemName', trimmedApplicant);
          const upRes = await api.post('/upload', fd, {
            headers: { 'Content-Type': 'multipart/form-data' }
          });
          ktpImageUrl = upRes.data?.data?.url;
          if (ktpImageUrl) {
            setUploadedKtp({ file: ktpFile, name: trimmedApplicant, url: ktpImageUrl });
          }
        } catch (err: any) {
          setErrorMessage(formatApiErrorMessage(err, 'Gagal mengunggah foto KTP'));
          return;
        } finally {
          setIsUploadingKtp(false);
        }
      }
    }

    registerMutation.mutate({
      ...formData,
      initialStatus: isTechnician ? CustomerStatus.WAITING_CONFIRMATION : formData.initialStatus,
      nik: formData.nik || undefined,
      email: formData.email || undefined,
      ktpImageUrl: ktpImageUrl || undefined,
      pppoeUsername: formData.pppoeUsername.trim() || undefined,
      pppoePassword: formData.pppoePassword || undefined,
      odpPortId: portAssignmentMode === 'now' && formData.odpPortId ? formData.odpPortId : undefined
    });
  };

  // Find currently selected ODP for visual port rendering
  const selectedOdp = odpsData?.find((o: any) => o.id === selectedOdpId);

  if (successInfo) {
    return (
      <div className="max-w-xl mx-auto bg-white dark:bg-[#1D1D1D] rounded-2xl p-8 border border-neutral-200 dark:border-neutral-800 shadow-xl text-center space-y-4">
        <div className="h-16 w-16 bg-emerald-100 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 rounded-full flex items-center justify-center mx-auto">
          <CheckCircle2 className="h-8 w-8" />
        </div>
        <h2 className="text-xl font-bold text-neutral-950 dark:text-neutral-100">Pelanggan Berhasil Didaftarkan!</h2>
        <div className="bg-neutral-50 dark:bg-[#141414] p-4 rounded-xl text-left text-xs space-y-1.5 border border-neutral-200 dark:border-neutral-800 font-mono">
          <div><span className="text-neutral-600 dark:text-neutral-400">ID Pelanggan:</span> <strong className="text-[#FC4C13] dark:text-[#FF8259]">{successInfo.customer.customerNumber}</strong></div>
          <div><span className="text-neutral-600 dark:text-neutral-400">Nama:</span> <strong className="text-neutral-950 dark:text-neutral-100">{successInfo.customer.fullName}</strong></div>
          <div><span className="text-neutral-600 dark:text-neutral-400">Status Awal:</span> <strong className={successInfo.customer.status === CustomerStatus.ACTIVE ? 'text-emerald-800 dark:text-emerald-300' : 'text-amber-600 dark:text-amber-400'}>{successInfo.customer.status}</strong></div>
          <div><span className="text-neutral-600 dark:text-neutral-400">Password Login Portal:</span> <strong className="text-emerald-800 dark:text-emerald-300">{successInfo.defaultPortalPassword}</strong></div>
        </div>
        <p className="text-xs text-neutral-600 dark:text-neutral-400">
          Akun pelanggan telah terdaftar dalam sistem. Pelanggan dapat masuk ke portal menggunakan ID Pelanggan atau nomor telepon beserta password di atas.
        </p>
        {successInfo.customer?.phone && (
          <a
            href={buildWaUrl(
              successInfo.customer.phone,
              buildWelcomeCustomerMessage({
                ispName: staffUser?.tenant?.name,
                customerName: successInfo.customer.fullName,
                customerNumber: successInfo.customer.customerNumber,
                packageName:
                  (packagesData || []).find((p: any) => p.id === successInfo.customerService?.packageId)?.name ||
                  null,
                statusLabel: successInfo.customer.status,
                portalPassword: successInfo.defaultPortalPassword || ''
              })
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl inline-flex items-center justify-center gap-2 transition-colors"
          >
            <MessageCircle className="h-4 w-4" />
            <span>Kirim Detail Akun & Password via WhatsApp</span>
          </a>
        )}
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
                village: '',
                district: '',
                regency: '',
                province: '',
                packageId: '',
                serviceType: ServiceType.HOME,
                initialStatus: CustomerStatus.WAITING_CONFIRMATION,
                odpPortId: '',
                pppoeUsername: '',
                pppoePassword: '',
                notes: '',
                deviceModel: '',
                deviceSerialNumber: '',
                deviceMac: '',
                cableDetails: '',
                portalPassword: '',
                confirmPortalPassword: '',
                consentAgreed: false
              });
              setPortAssignmentMode('later');
              setSelectedOdpId('');
              setKtpFile(null);
              setUploadedKtp(null);
            }}
            className="flex-1 py-2.5 bg-neutral-100 dark:bg-[#262626] hover:bg-neutral-200 dark:hover:bg-[#303030] text-neutral-900 dark:text-neutral-200 text-xs font-semibold rounded-xl"
          >
            Daftar Lagi
          </button>
          <button
            onClick={() => navigate('/customers')}
            className="flex-1 py-2.5 bg-[#FC4C13] hover:bg-[#e0400d] text-white text-xs font-medium rounded-lg transition-colors"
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
      <div className="flex items-center gap-3 pb-4 border-b border-neutral-200 dark:border-neutral-800">
        <Link
          to="/customers"
          className="p-2 bg-white hover:bg-neutral-50 dark:hover:bg-neutral-200 text-neutral-950 border border-neutral-200 dark:border-neutral-300 rounded-lg transition-colors shadow-xs"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <p className="text-[14px] font-bold uppercase tracking-wider text-[#FC4C13]">
            Pendaftaran Baru
          </p>
          <h2 className="text-xl font-semibold tracking-tight text-neutral-950 dark:text-white">
            Formulir Pendaftaran Pelanggan Digital (WiFi FTTH)
          </h2>
          <p className="text-xs text-neutral-600 dark:text-neutral-400">
            Standar formulir pemasangan baru sesuai proses bisnis ISP dan regulasi PDP.
          </p>
        </div>
      </div>

      {errorMessage && (
        <div className="p-3 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 rounded-xl text-xs flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 flex-shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {duplicateWarnings.length > 0 && (
        <div className="p-3 bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-amber-800 dark:text-amber-300 rounded-xl text-xs space-y-1">
          <div className="font-semibold flex items-center gap-1.5">
            <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            <span>Peringatan Duplikasi Data:</span>
          </div>
          {duplicateWarnings.map((w, idx) => (
            <div key={idx} className="pl-5 text-[11px] list-disc">• {w}</div>
          ))}
        </div>
      )}

      <form onSubmit={handleSubmit} autoComplete="off" spellCheck={false} className="space-y-6">
        {/* BAGIAN A: Data Diri */}
        <div className="bg-white dark:bg-[#1D1D1D] rounded-2xl p-6 border border-neutral-200 dark:border-neutral-800 shadow-sm space-y-4">
          <div className="flex items-center gap-2 border-b border-neutral-200 dark:border-neutral-800 pb-3">
            <User className="h-4 w-4 text-[#FC4C13]" />
            <h3 className="font-bold text-neutral-950 dark:text-neutral-100 text-sm">A. Data Diri Pemohon</h3>
          </div>

          <KtpCaptureUpload
            ispName={staffUser?.tenant?.name || staffUser?.tenant?.code || 'isp'}
            applicantName={formData.fullName}
            existingValues={{
              nik: formData.nik,
              fullName: formData.fullName,
              address: formData.installationAddress,
              rtRw: formData.rtRw,
              village: formData.village,
              district: formData.district
            }}
            selectedFile={ktpFile}
            onFileChange={(f) => {
              setKtpFile(f);
              setUploadedKtp(null);
            }}
            onOcrDetected={handleOcrDetected}
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">
                Nama Lengkap Pendaftar <span className="text-rose-600 dark:text-rose-400">*</span>
              </label>
              <input
                type="text"
                required
                name="reg_fullname"
                autoComplete="off"
                placeholder="Sesuai KTP"
                value={formData.fullName}
                onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs focus:ring-2 focus:ring-[#FC4C13]/25 focus:border-[#FC4C13] text-neutral-950 dark:text-neutral-100"
              />
            </div>

            <div>
              <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">
                NIK KTP (14–16 Digit) <span className="text-neutral-600 dark:text-neutral-400 font-normal">(Disimpan Terenkripsi)</span>
              </label>
              <input
                type="text"
                maxLength={16}
                name="reg_nik"
                autoComplete="off"
                placeholder="14–16 digit angka (opsional)"
                value={formData.nik}
                onChange={(e) => handleNikChange(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs font-mono focus:ring-2 focus:ring-[#FC4C13]/25 focus:border-[#FC4C13] text-neutral-950 dark:text-neutral-100"
              />
              <span
                className={`text-[10px] mt-1 block ${
                  formData.nik && (formData.nik.length < 14 || formData.nik.length > 16)
                    ? 'text-rose-600 dark:text-rose-400 font-semibold'
                    : 'text-neutral-600 dark:text-neutral-400'
                }`}
              >
                {formData.nik
                  ? formData.nik.length >= 14 && formData.nik.length <= 16
                    ? `${formData.nik.length}/16 digit (Valid)`
                    : `${formData.nik.length}/16 digit — NIK harus 14–16 digit atau kosongkan`
                  : 'Hanya angka, 14–16 digit (maksimal 16)'}
              </span>
            </div>

            <div>
              <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">
                Nomor WhatsApp Aktif <span className="text-rose-600 dark:text-rose-400">*</span>
              </label>
              <input
                type="tel"
                required
                maxLength={16}
                name="reg_phone"
                autoComplete="off"
                placeholder="081234567890 atau +6281234567890"
                value={formData.phone}
                onChange={(e) => handlePhoneChange(e.target.value, 'phone')}
                className="w-full px-3.5 py-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs font-mono focus:ring-2 focus:ring-[#FC4C13]/25 focus:border-[#FC4C13] text-neutral-950 dark:text-neutral-100 font-semibold"
              />
              <span className="text-[10px] text-neutral-600 dark:text-neutral-400 mt-1 block">
                Hanya angka & tanda + (maks. 16 karakter). Digunakan untuk notifikasi tagihan & login portal.
              </span>
            </div>

            <div>
              <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Nomor Telepon Alternatif / Rumah</label>
              <input
                type="tel"
                maxLength={16}
                name="reg_alt_phone"
                autoComplete="off"
                placeholder="081987654321 (opsional)"
                value={formData.altPhone}
                onChange={(e) => handlePhoneChange(e.target.value, 'altPhone')}
                className="w-full px-3.5 py-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs font-mono focus:ring-2 focus:ring-[#FC4C13]/25 focus:border-[#FC4C13] text-neutral-950 dark:text-neutral-100"
              />
              <span className="text-[10px] text-neutral-600 dark:text-neutral-400 mt-1 block">
                Kontak darurat atau keluarga jika nomor utama tidak aktif.
              </span>
            </div>

            <div className="md:col-span-2">
              <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Email Pelanggan</label>
              <input
                type="email"
                name="reg_email"
                autoComplete="off"
                placeholder="nama@gmail.com (opsional untuk e-invoice)"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs focus:ring-2 focus:ring-[#FC4C13]/25 focus:border-[#FC4C13] text-neutral-950 dark:text-neutral-100"
              />
            </div>

            {/* Password Portal Pelanggan (Input 2x Identik) */}
            <div className="md:col-span-2 p-4 rounded-xl bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-neutral-900 dark:text-neutral-100 flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5 text-[#FC4C13]" />
                  <span>Password Login Portal Pelanggan (Input 2x)</span>
                </span>
                {formData.portalPassword && formData.confirmPortalPassword && (
                  <span
                    className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                      formData.portalPassword === formData.confirmPortalPassword && formData.portalPassword.length >= 6
                        ? 'bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                        : 'bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300'
                    }`}
                  >
                    {formData.portalPassword.length < 6
                      ? 'Minimal 6 karakter'
                      : formData.portalPassword === formData.confirmPortalPassword
                      ? '✓ Password cocok'
                      : '✕ Password belum sama'}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">
                    Password Portal <span className="text-rose-600 dark:text-rose-400">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type={showPortalPwd ? 'text' : 'password'}
                      required
                      minLength={6}
                      name="reg_portal_password"
                      autoComplete="new-password"
                      placeholder="Minimal 6 karakter"
                      value={formData.portalPassword}
                      onChange={(e) => setFormData({ ...formData, portalPassword: e.target.value })}
                      className="w-full pl-3.5 pr-10 py-2.5 bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs font-mono focus:ring-2 focus:ring-[#FC4C13]/25 focus:border-[#FC4C13] text-neutral-950 dark:text-neutral-100"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPortalPwd((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-200 cursor-pointer"
                      title={showPortalPwd ? 'Sembunyikan' : 'Lihat Password'}
                    >
                      {showPortalPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">
                    Ulangi Password Portal <span className="text-rose-600 dark:text-rose-400">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type={showConfirmPortalPwd ? 'text' : 'password'}
                      required
                      minLength={6}
                      name="reg_confirm_portal_password"
                      autoComplete="new-password"
                      placeholder="Ketik ulang password harus identik"
                      value={formData.confirmPortalPassword}
                      onChange={(e) => setFormData({ ...formData, confirmPortalPassword: e.target.value })}
                      className="w-full pl-3.5 pr-10 py-2.5 bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs font-mono focus:ring-2 focus:ring-[#FC4C13]/25 focus:border-[#FC4C13] text-neutral-950 dark:text-neutral-100"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPortalPwd((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-200 cursor-pointer"
                      title={showConfirmPortalPwd ? 'Sembunyikan' : 'Lihat Password'}
                    >
                      {showConfirmPortalPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              </div>
              <p className="text-[11px] text-neutral-600 dark:text-neutral-400">
                Password ini digunakan pelanggan untuk masuk ke Portal Pelanggan bersama ID Pelanggan / Nomor WhatsApp / Email.
              </p>
            </div>
          </div>
        </div>

        {/* BAGIAN B: Alamat Pemasangan */}
        <div className="bg-white dark:bg-[#1D1D1D] rounded-2xl p-6 border border-neutral-200 dark:border-neutral-800 shadow-sm space-y-4">
          <div className="flex items-center gap-2 border-b border-neutral-200 dark:border-neutral-800 pb-3">
            <MapPin className="h-4 w-4 text-[#FC4C13]" />
            <h3 className="font-bold text-neutral-950 dark:text-neutral-100 text-sm">B. Alamat Pemasangan Jaringan FTTH</h3>
          </div>

          <div className="space-y-4 text-xs">
            <div>
              <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">
                Alamat Lengkap Lokasi Rumah / Kantor <span className="text-rose-600 dark:text-rose-400">*</span>
              </label>
              <textarea
                rows={2}
                required
                name="reg_address"
                autoComplete="off"
                placeholder="Nama jalan, nomor rumah, blok, patokan bangunan..."
                value={formData.installationAddress}
                onChange={(e) => setFormData({ ...formData, installationAddress: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs focus:ring-2 focus:ring-[#FC4C13]/25 focus:border-[#FC4C13] text-neutral-950 dark:text-neutral-100"
              />
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div>
                <label className="block font-semibold text-neutral-900 dark:text-neutral-200 mb-1">RT / RW</label>
                <input
                  type="text"
                  name="reg_rtrw"
                  autoComplete="off"
                  placeholder="001 / 005"
                  value={formData.rtRw}
                  onChange={(e) => setFormData({ ...formData, rtRw: e.target.value })}
                  className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs"
                />
              </div>

              <div>
                <label className="block font-semibold text-neutral-900 dark:text-neutral-200 mb-1">Kelurahan / Desa</label>
                <input
                  type="text"
                  required
                  name="reg_village"
                  autoComplete="off"
                  placeholder="Nama kelurahan/desa"
                  value={formData.village}
                  onChange={(e) => setFormData({ ...formData, village: e.target.value })}
                  className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs"
                />
              </div>

              <div>
                <label className="block font-semibold text-neutral-900 dark:text-neutral-200 mb-1">Kecamatan</label>
                <input
                  type="text"
                  required
                  name="reg_district"
                  autoComplete="off"
                  placeholder="Nama kecamatan"
                  value={formData.district}
                  onChange={(e) => setFormData({ ...formData, district: e.target.value })}
                  className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs"
                />
              </div>

              <div>
                <label className="block font-semibold text-neutral-900 dark:text-neutral-200 mb-1">Kabupaten / Kota</label>
                <input
                  type="text"
                  required
                  name="reg_regency"
                  autoComplete="off"
                  placeholder="Nama kota/kabupaten"
                  value={formData.regency}
                  onChange={(e) => setFormData({ ...formData, regency: e.target.value })}
                  className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs"
                />
              </div>

              <div>
                <label className="block font-semibold text-neutral-900 dark:text-neutral-200 mb-1">Provinsi</label>
                <input
                  type="text"
                  required
                  name="reg_province"
                  autoComplete="off"
                  placeholder="Contoh: Jawa Barat"
                  value={formData.province}
                  onChange={(e) => setFormData({ ...formData, province: e.target.value })}
                  className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs"
                />
              </div>
            </div>
          </div>
        </div>

        {/* BAGIAN C: Pilihan Paket Layanan & Status Awal */}
        <div className="bg-white dark:bg-[#1D1D1D] rounded-2xl p-6 border border-neutral-200 dark:border-neutral-800 shadow-sm space-y-5">
          <div className="flex items-center gap-2 border-b border-neutral-200 dark:border-neutral-800 pb-3">
            <Wifi className="h-4 w-4 text-[#FC4C13]" />
            <h3 className="font-bold text-neutral-950 dark:text-neutral-100 text-sm">C. Layanan Internet & Status Aktivasi</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">
                Pilih Paket Internet <span className="text-rose-600 dark:text-rose-400">*</span>
              </label>
              <select
                required
                value={formData.packageId}
                onChange={(e) => setFormData({ ...formData, packageId: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-[#FC4C13]/25 focus:border-[#FC4C13] text-neutral-950 dark:text-neutral-100"
              >
                <option value="">-- Pilih Paket Layanan ISP --</option>
                {(packagesData || [])
                  .filter((pkg: any) => {
                    if (!selectedRegionId || portAssignmentMode !== 'now') return true;
                    const rIds: string[] = pkg.regionIds || [];
                    return rIds.length === 0 || rIds.includes(selectedRegionId);
                  })
                  .map((pkg: any) => (
                    <option key={pkg.id} value={pkg.id}>
                      {pkg.name} ({pkg.speedMbps} Mbps) - Rp {pkg.monthlyFee.toLocaleString('id-ID')}/bln
                      {pkg.regions?.length > 0 ? ` [Khusus: ${pkg.regions.map((r: any) => r.name).join(', ')}]` : ''}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Peruntukan Layanan</label>
              <select
                value={formData.serviceType}
                onChange={(e) => setFormData({ ...formData, serviceType: e.target.value as ServiceType })}
                className="w-full px-3.5 py-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs font-medium text-neutral-950 dark:text-neutral-100"
              >
                <option value={ServiceType.HOME}>WiFi Rumah Tangga (Home)</option>
                <option value={ServiceType.BUSINESS}>WiFi Usaha / UMKM (Business)</option>
                <option value={ServiceType.OFFICE}>Internet Kantor (Office)</option>
                <option value={ServiceType.OTHER}>Lainnya</option>
              </select>
            </div>
          </div>

          {/* Status Awal Pendaftaran (Dropdown + Cards: Menunggu Konfirmasi Owner vs Langsung Aktif vs Menunggu Survei) */}
          <div className="pt-2 border-t border-neutral-200 dark:border-neutral-800 text-xs space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <div>
                <label className="block font-bold text-neutral-950 dark:text-neutral-100 text-xs">
                  Status Awal Pendaftaran & Kebijakan Billing
                </label>
                <p className="text-[11px] text-neutral-600 dark:text-neutral-400">
                  Tentukan apakah layanan langsung aktif dan ditagih, atau menunggu persetujuan Owner.
                </p>
              </div>
              <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30 w-fit">
                Aturan Siklus Tagihan
              </span>
            </div>

            {/* Visual Selector Cards */}
            {isTechnician ? (
              <div className="p-4 rounded-xl border-2 border-amber-500 bg-amber-50 dark:bg-amber-500/10 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                    <span className="font-extrabold text-xs text-neutral-950 dark:text-white">
                      Menunggu Konfirmasi (Default Teknisi)
                    </span>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30 rounded-full">
                    Terkunci
                  </span>
                </div>
                <p className="text-[11px] text-neutral-700 dark:text-neutral-300 leading-relaxed">
                  Pendaftaran yang diinput oleh Teknisi otomatis berstatus <strong>Menunggu Konfirmasi</strong>. Notifikasi akan langsung dikirim ke panel <strong>Owner &amp; Kasir</strong> untuk ditinjau sebelum layanan diaktifkan dan ditagihkan.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Option 1: Menunggu Konfirmasi Owner (DEFAULT SOP) */}
              <button
                type="button"
                onClick={() => setFormData({ ...formData, initialStatus: CustomerStatus.WAITING_CONFIRMATION })}
                className={`p-3.5 rounded-xl border-2 text-left transition-all ${formData.initialStatus === CustomerStatus.WAITING_CONFIRMATION
                  ? 'border-amber-500 bg-amber-50 dark:bg-amber-500/10 shadow-xs ring-1 ring-amber-500/20'
                  : 'border-neutral-200 dark:border-neutral-700 hover:border-neutral-300 dark:hover:border-neutral-600 hover:bg-neutral-50 dark:hover:bg-[#141414]/50 text-neutral-800 dark:text-neutral-300'
                  }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-1.5">
                    <Clock className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                    <span className="font-extrabold text-xs text-neutral-950 dark:text-white">Menunggu Konfirmasi</span>
                  </div>
                  <span className="text-[9px] font-bold px-1.5 py-0.5 bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 rounded-full">
                    SOP Owner
                  </span>
                </div>
                <p className="text-[11px] text-neutral-600 dark:text-neutral-400 leading-relaxed">
                  Port ODP dipesan, tetapi <strong>tidak akan digenerate tagihan bulanan</strong> sebelum Owner menekan persetujuan.
                </p>
              </button>

              {/* Option 2: Langsung Aktif */}
              <button
                type="button"
                onClick={() => setFormData({ ...formData, initialStatus: CustomerStatus.ACTIVE })}
                className={`p-3.5 rounded-xl border-2 text-left transition-all ${formData.initialStatus === CustomerStatus.ACTIVE
                  ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-500/10 shadow-xs ring-1 ring-emerald-500/20'
                  : 'border-neutral-200 dark:border-neutral-700 hover:border-neutral-300 dark:hover:border-neutral-600 hover:bg-neutral-50 dark:hover:bg-[#141414]/50 text-neutral-800 dark:text-neutral-300'
                  }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    <span className="font-extrabold text-xs text-neutral-950 dark:text-white">Langsung Aktif</span>
                  </div>
                  <span className="text-[9px] font-bold px-1.5 py-0.5 bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 rounded-full">
                    Siap Pakai
                  </span>
                </div>
                <p className="text-[11px] text-neutral-600 dark:text-neutral-400 leading-relaxed">
                  Layanan langsung aktif & <strong>otomatis disertakan dalam penagihan bulanan</strong> pada siklus berikutnya.
                </p>
              </button>

              {/* Option 3: Menunggu Survei */}
              <button
                type="button"
                onClick={() => setFormData({ ...formData, initialStatus: CustomerStatus.SURVEY_PENDING })}
                className={`p-3.5 rounded-xl border-2 text-left transition-all ${formData.initialStatus === CustomerStatus.SURVEY_PENDING
                  ? 'border-[#FC4C13] bg-[#FC4C13]/10 shadow-xs ring-1 ring-[#FC4C13]/25'
                  : 'border-neutral-200 dark:border-neutral-700 hover:border-neutral-300 dark:hover:border-neutral-600 hover:bg-neutral-50 dark:hover:bg-[#141414]/50 text-neutral-800 dark:text-neutral-300'
                  }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-1.5">
                    <Clock className="h-4 w-4 text-[#FC4C13]" />
                    <span className="font-extrabold text-xs text-neutral-950 dark:text-white">Menunggu Survei</span>
                  </div>
                  <span className="text-[9px] font-bold px-1.5 py-0.5 bg-[#FC4C13]/15 text-[#FC4C13] dark:text-[#FF8259] border border-[#FC4C13]/30 rounded-full">
                    Survei FO
                  </span>
                </div>
                <p className="text-[11px] text-neutral-600 dark:text-neutral-400 leading-relaxed">
                  Pendaftaran dimasukkan ke antrean teknisi untuk survei rute kabel fiber dan nilai redaman optik ODP.
                </p>
              </button>
            </div>
            )}
          </div>
        </div>

        {/* BAGIAN D: Penugasan ODP & Port Jaringan (2-Step Visual Interface) */}
        <div className="bg-white dark:bg-[#1D1D1D] rounded-2xl p-6 border border-neutral-200 dark:border-neutral-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 pb-3">
            <div className="flex items-center gap-2">
              <Network className="h-4 w-4 text-[#FC4C13]" />
              <h3 className="font-bold text-neutral-950 dark:text-neutral-100 text-sm">D. Penugasan ODP & Port Distribusi FTTH</h3>
            </div>
            <span className="text-[11px] font-medium text-neutral-600 dark:text-neutral-400">Alokasi port kabel fiber</span>
          </div>

          {/* Mode Selector Toggle */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-1 text-xs">
            <button
              type="button"
              onClick={() => {
                setPortAssignmentMode('later');
                setFormData({ ...formData, odpPortId: '' });
              }}
              className={`p-3.5 rounded-xl border-2 text-left transition-all flex items-center justify-between ${portAssignmentMode === 'later'
                ? 'border-[#FC4C13] bg-[#FC4C13]/10 text-neutral-950 dark:text-white font-bold shadow-xs'
                : 'border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-[#141414]'
                }`}
            >
              <div className="flex items-center gap-2.5">
                <Clock className="h-4 w-4 text-[#FC4C13] flex-shrink-0" />
                <div>
                  <div className="text-xs font-bold text-neutral-950 dark:text-white">Ditentukan Nanti saat Survei</div>
                  <div className="text-[10px] text-neutral-600 dark:text-neutral-400 font-normal mt-0.5">Dialokasikan oleh teknisi lapangan</div>
                </div>
              </div>
              {portAssignmentMode === 'later' && <CheckCircle2 className="h-4 w-4 text-[#FC4C13] flex-shrink-0" />}
            </button>

            <button
              type="button"
              onClick={() => setPortAssignmentMode('now')}
              className={`p-3.5 rounded-xl border-2 text-left transition-all flex items-center justify-between ${portAssignmentMode === 'now'
                ? 'border-[#FC4C13] bg-[#FC4C13]/10 text-neutral-950 dark:text-white font-bold shadow-xs'
                : 'border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-[#141414]'
                }`}
            >
              <div className="flex items-center gap-2.5">
                <Network className="h-4 w-4 text-[#FC4C13] flex-shrink-0" />
                <div>
                  <div className="text-xs font-bold text-neutral-950 dark:text-white">Pilih ODP & Port Sekarang</div>
                  <div className="text-[10px] text-neutral-600 dark:text-neutral-400 font-normal mt-0.5">Alokasikan titik port secara visual</div>
                </div>
              </div>
              {portAssignmentMode === 'now' && <CheckCircle2 className="h-4 w-4 text-[#FC4C13] flex-shrink-0" />}
            </button>
          </div>

          {/* When Port Mode is 'now': Interactive Visual ODP & Port Selector (Cascading Wilayah -> ODC -> ODP) */}
          {portAssignmentMode === 'now' && (
            <div className="p-4 bg-neutral-50 dark:bg-[#141414] rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-4 text-xs">
              {/* Filter Bertingkat: Wilayah & ODC */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">
                    1. Filter Wilayah / Area Coverage
                  </label>
                  <select
                    value={selectedRegionId}
                    onChange={(e) => {
                      setSelectedRegionId(e.target.value);
                      setSelectedOdcId('');
                      setSelectedOdpId('');
                      setFormData({ ...formData, odpPortId: '' });
                    }}
                    className="w-full px-3.5 py-2.5 bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-[#FC4C13]/25 focus:border-[#FC4C13] text-neutral-950 dark:text-neutral-100 shadow-xs"
                  >
                    <option value="">-- Semua Wilayah (Total: {regionsData?.length || 0}) --</option>
                    {regionsData?.map((r: any) => (
                      <option key={r.id} value={r.id}>
                        {r.code} - {r.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">
                    2. Filter Kotak ODC Induk
                  </label>
                  <select
                    value={selectedOdcId}
                    onChange={(e) => {
                      setSelectedOdcId(e.target.value);
                      setSelectedOdpId('');
                      setFormData({ ...formData, odpPortId: '' });
                    }}
                    className="w-full px-3.5 py-2.5 bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-[#FC4C13]/25 focus:border-[#FC4C13] text-neutral-950 dark:text-neutral-100 shadow-xs"
                  >
                    <option value="">
                      {selectedRegionId ? '-- Semua ODC di Wilayah Ini --' : '-- Semua ODC Induk --'}
                    </option>
                    {filteredOdcs?.map((odc: any) => (
                      <option key={odc.id} value={odc.id}>
                        {odc.code} - {odc.name} ({odc.region?.name || 'Area'})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Step 3: Dropdown ODP Terfilter & Pencarian Cepat */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="font-bold text-neutral-950 dark:text-neutral-100 mb-1.5 flex items-center justify-between">
                    <span>3. Pilih Titik Kotak ODP Terdekat</span>
                    <span className="text-[11px] font-semibold text-[#FC4C13] dark:text-[#FF8259]">
                      ({filteredOdps.length} ODP cocok)
                    </span>
                  </label>
                  <select
                    value={selectedOdpId}
                    onChange={(e) => {
                      const id = e.target.value;
                      const found = odpsData?.find((o: any) => o.id === id);
                      setSelectedOdpId(id);
                      setFormData({ ...formData, odpPortId: '' });
                      if (found) {
                        if (found.odcId && !selectedOdcId) setSelectedOdcId(found.odcId);
                        if (found.odc?.region?.id && !selectedRegionId) setSelectedRegionId(found.odc.region.id);
                      }
                    }}
                    className="w-full px-3.5 py-2.5 bg-white dark:bg-[#1D1D1D] border-2 border-neutral-200 dark:border-neutral-700 rounded-xl text-xs font-bold focus:ring-2 focus:ring-[#FC4C13]/25 focus:border-[#FC4C13] text-neutral-950 dark:text-neutral-100 shadow-xs"
                  >
                    <option value="">-- Pilih Titik ODP --</option>
                    {filteredOdps.map((odp: any) => (
                      <option key={odp.id} value={odp.id} disabled={odp.isFull}>
                        {odp.code} - {odp.name} [{odp.odc?.code || 'ODC'}] • Sisa: {odp.availablePorts}/{odp.totalPorts} port {odp.isFull ? '(PENUH)' : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">
                    Cari Cepat Kode / Lokasi Tiang ODP
                  </label>
                  <input
                    type="text"
                    placeholder="Ketik kode ODP atau nama jalan..."
                    value={odpSearchQuery}
                    onChange={(e) => setOdpSearchQuery(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs focus:ring-2 focus:ring-[#FC4C13]/25 focus:border-[#FC4C13] text-neutral-950 dark:text-neutral-100 shadow-xs"
                  />
                </div>
              </div>

              {/* Step 2: Visual Port Grid */}
              {selectedOdp && (
                <div className="space-y-3 pt-3 border-t border-neutral-200 dark:border-neutral-700">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-bold text-neutral-950 dark:text-neutral-100 block">
                        2. Pilih Nomor Port pada Kotak ODP: <span className="font-mono text-[#FC4C13] dark:text-[#FF8259]">{selectedOdp.code}</span>
                      </span>
                      <span className="text-[11px] text-neutral-600 dark:text-neutral-400">
                        Lokasi: {selectedOdp.name} ({selectedOdp.odc?.region?.name || 'Wilayah'})
                      </span>
                    </div>
                    <span className="text-[11px] font-bold px-2.5 py-1 bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 rounded-lg">
                      {selectedOdp.availablePorts} Port Tersedia
                    </span>
                  </div>

                  {/* Dropdown Port dengan Kontras Tinggi */}
                  <div>
                    <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">
                      Pilih Port via Dropdown <span className="text-neutral-600 dark:text-neutral-400 font-normal">(Hijau: Tersedia, Abu-abu: Terpakai)</span>
                    </label>
                    <select
                      value={formData.odpPortId}
                      onChange={(e) => setFormData({ ...formData, odpPortId: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-white dark:bg-[#1D1D1D] border-2 border-neutral-200 dark:border-neutral-700 rounded-xl text-xs font-bold text-neutral-950 dark:text-neutral-100 shadow-xs focus:ring-2 focus:ring-[#FC4C13]/25 focus:border-[#FC4C13]"
                    >
                      <option value="">-- Pilih Port ODP --</option>
                      {selectedOdp.ports?.map((p: any) => {
                        const isUsed = p.isUsed;
                        return (
                          <option
                            key={p.id}
                            value={p.id}
                            disabled={isUsed}
                            style={
                              isUsed
                                ? { fontWeight: 400, color: '#94a3b8', backgroundColor: '#f8fafc' }
                                : { fontWeight: 800, color: '#047857', backgroundColor: '#ecfdf5' }
                            }
                          >
                            {isUsed
                              ? `🔒 Port ${p.portNumber} — TERPAKAI (Penuh)`
                              : `🟢 Port ${p.portNumber} — TERSEDIA (Siap Pakai)`}
                          </option>
                        );
                      })}
                    </select>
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
                          className={`py-3 px-2 rounded-xl text-xs font-bold transition-all flex flex-col items-center justify-center gap-1 border-2 ${isUsed
                            ? 'bg-neutral-100 dark:bg-[#262626] border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-400 cursor-not-allowed opacity-50 line-through'
                            : isSelected
                              ? 'bg-sky-600 border-[#FC4C13]/60 text-white shadow-lg ring-2 ring-sky-400/40 scale-105'
                              : 'bg-emerald-50 dark:bg-emerald-500/10 hover:bg-emerald-500/15 border-emerald-400 dark:border-emerald-500/50 text-emerald-900 dark:text-emerald-200 font-extrabold hover:scale-105 cursor-pointer shadow-xs'
                            }`}
                        >
                          <div className="text-[11px] font-mono">Port {port.portNumber}</div>
                          <div className="text-[9px] font-bold uppercase tracking-wider">
                            {isUsed ? 'Penuh' : isSelected ? '✓ Dipilih' : 'Tersedia'}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Color Legend */}
                  <div className="flex items-center gap-4 text-[11px] text-neutral-600 dark:text-neutral-400 pt-1">
                    <div className="flex items-center gap-1.5">
                      <span className="h-3 w-3 rounded-full bg-emerald-500/100 flex-shrink-0" />
                      <span>Kosong (Bisa dipilih)</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="h-3 w-3 rounded-full bg-sky-500 flex-shrink-0" />
                      <span>Port Terpilih</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="h-3 w-3 rounded-full bg-neutral-200 dark:bg-neutral-700 flex-shrink-0" />
                      <span>Sudah Terpakai</span>
                    </div>
                  </div>

                  {/* Selected Port Confirmation Callout */}
                  {formData.odpPortId && (
                    <div className="p-3 bg-sky-100 dark:bg-sky-500/15 border border-[#FC4C13]/30 text-sky-900 dark:text-sky-200 rounded-xl text-xs flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-sky-600 dark:text-sky-400 flex-shrink-0" />
                        <span>
                          Port yang dialokasikan:{' '}
                          <strong className="font-mono text-sky-800 dark:text-sky-300">
                            {selectedOdp.code} - Port {selectedOdp.ports?.find((p: any) => p.id === formData.odpPortId)?.portNumber}
                          </strong>
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, odpPortId: '' })}
                        className="text-[11px] text-rose-600 dark:text-rose-400 hover:underline font-semibold"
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

        {/* BAGIAN D2: Kredensial PPPoE Secret (Opsional) */}
        <div className="bg-white dark:bg-[#1D1D1D] rounded-2xl p-6 border border-neutral-200 dark:border-neutral-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 pb-3">
            <div className="flex items-center gap-2">
              <Wifi className="h-4 w-4 text-[#FC4C13]" />
              <h3 className="font-bold text-neutral-950 dark:text-neutral-100 text-sm">PPPoE Secret Pelanggan (Opsional)</h3>
            </div>
            <span className="text-[11px] font-medium text-neutral-600 dark:text-neutral-400">Untuk pemantauan koneksi PPPoE</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">
                Username PPPoE
              </label>
              <input
                type="text"
                name="reg_pppoe_username"
                autoComplete="off"
                placeholder="Contoh: neko_budi01"
                value={formData.pppoeUsername}
                onChange={(e) => setFormData({ ...formData, pppoeUsername: e.target.value.replace(/\s+/g, '') })}
                className="w-full px-3.5 py-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl font-mono focus:ring-2 focus:ring-[#FC4C13]/25 focus:border-[#FC4C13] text-neutral-950 dark:text-neutral-100"
              />
              <span className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-1 block">
                Tanpa spasi (huruf, angka, titik, `_`, `-`, `@`).
              </span>
            </div>

            <div>
              <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">
                Password PPPoE
              </label>
              <div className="relative">
                <input
                  type={showPppoePwd ? 'text' : 'password'}
                  name="reg_pppoe_password"
                  autoComplete="new-password"
                  placeholder="Minimal 4 karakter (opsional)"
                  value={formData.pppoePassword}
                  onChange={(e) => setFormData({ ...formData, pppoePassword: e.target.value })}
                  className="w-full px-3.5 py-2.5 pr-10 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl font-mono focus:ring-2 focus:ring-[#FC4C13]/25 focus:border-[#FC4C13] text-neutral-950 dark:text-neutral-100"
                />
                <button
                  type="button"
                  onClick={() => setShowPppoePwd((v) => !v)}
                  className="absolute right-2.5 top-2.5 text-neutral-500 hover:text-neutral-800 dark:hover:text-white cursor-pointer"
                  title={showPppoePwd ? 'Sembunyikan' : 'Tampilkan'}
                >
                  {showPppoePwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <span className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-1 block">
                Disimpan terenkripsi di database dan tidak ditampilkan ke portal pelanggan.
              </span>
            </div>
          </div>
        </div>

        {/* BAGIAN E: Informasi Alat & Perangkat Pelanggan */}
        <div className="bg-white dark:bg-[#1D1D1D] rounded-2xl p-6 border border-neutral-200 dark:border-neutral-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 pb-3">
            <div className="flex items-center gap-2">
              <Router className="h-4 w-4 text-[#FC4C13]" />
              <h3 className="font-bold text-neutral-950 dark:text-neutral-100 text-sm">E. Informasi Alat & Perangkat Pelanggan (CPE / ONT)</h3>
            </div>
            <span className="text-[11px] font-medium text-neutral-600 dark:text-neutral-400">Data modem, SN, & kabel</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            {/* Nama Modem / Merek Tipe */}
            <div>
              <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">
                Nama Modem / Merek & Tipe
              </label>
              <input
                type="text"
                name="reg_device_model"
                autoComplete="off"
                placeholder="Contoh: ZTE F609, Huawei HG8245H5, Fiberhome AN5506"
                value={formData.deviceModel}
                onChange={(e) => setFormData({ ...formData, deviceModel: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl font-medium focus:ring-2 focus:ring-[#FC4C13]/25 focus:border-[#FC4C13] text-neutral-950 dark:text-neutral-100"
              />
              <span className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-1 block">
                Merek dan tipe modem ONT yang dipasang di tempat pelanggan.
              </span>
            </div>

            {/* Serial Number (SN) */}
            <div>
              <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">
                Nomor Seri Perangkat (Serial Number / SN)
              </label>
              <input
                type="text"
                name="reg_device_sn"
                autoComplete="off"
                placeholder="Contoh: ZTEGC8923401 atau HWTC12345678"
                value={formData.deviceSerialNumber}
                onChange={(e) => setFormData({ ...formData, deviceSerialNumber: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl font-mono font-semibold focus:ring-2 focus:ring-[#FC4C13]/25 focus:border-[#FC4C13] text-neutral-950 dark:text-neutral-100 uppercase"
              />
              <span className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-1 block">
                Barcode nomor seri di belakang modem ONT pelanggan.
              </span>
            </div>

            {/* Kabel FO & LAN */}
            <div>
              <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">
                Informasi Kabel FO / LAN
              </label>
              <input
                type="text"
                name="reg_device_cable"
                autoComplete="off"
                placeholder="Contoh: Dropcore FO 85 meter + LAN Cat6 10 meter"
                value={formData.cableDetails}
                onChange={(e) => setFormData({ ...formData, cableDetails: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl font-medium focus:ring-2 focus:ring-[#FC4C13]/25 focus:border-[#FC4C13] text-neutral-950 dark:text-neutral-100"
              />
              <span className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-1 block">
                Panjang dan jenis tarikan kabel dropcore FO dari ODP serta kabel LAN.
              </span>
            </div>

            {/* MAC Address (Opsional) */}
            <div>
              <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">
                Alamat MAC (MAC Address - Opsional)
              </label>
              <input
                type="text"
                name="reg_device_mac"
                autoComplete="off"
                placeholder="Contoh: 00:1A:2B:3C:4D:5E"
                value={formData.deviceMac}
                onChange={(e) => setFormData({ ...formData, deviceMac: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl font-mono text-xs focus:ring-2 focus:ring-[#FC4C13]/25 focus:border-[#FC4C13] text-neutral-950 dark:text-neutral-100 uppercase"
              />
              <span className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-1 block">
                Alamat fisik hardware modem (opsional untuk bind DHCP/PPPoE).
              </span>
            </div>
          </div>
        </div>

        {/* BAGIAN F: Persetujuan Syarat & PDP */}
        <div className="bg-white dark:bg-[#1D1D1D] rounded-2xl p-6 border border-neutral-200 dark:border-neutral-800 shadow-sm space-y-4">
          <div className="flex items-center gap-2 border-b border-neutral-200 dark:border-neutral-800 pb-3">
            <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <h3 className="font-bold text-neutral-950 dark:text-neutral-100 text-sm">F. Persetujuan Layanan & Regulasi PDP</h3>
          </div>

          <div className="p-4 bg-neutral-50 dark:bg-[#141414] rounded-xl border border-neutral-200 dark:border-neutral-800 text-xs text-neutral-800 dark:text-neutral-300 space-y-2">
            <p>
              Dengan ini pemohon menyatakan data yang diisi adalah benar dan menyetujui syarat & ketentuan berlangganan internet FTTH, termasuk pemrosesan data pribadi untuk operasional penagihan dan teknis jaringan.
            </p>
            <label className="flex items-center gap-2.5 pt-2 cursor-pointer font-bold text-neutral-950 dark:text-neutral-100">
              <input
                type="checkbox"
                required
                checked={formData.consentAgreed}
                onChange={(e) => setFormData({ ...formData, consentAgreed: e.target.checked })}
                className="h-4 w-4 text-[#FC4C13] rounded border-neutral-200 dark:border-neutral-700 focus:ring-[#FC4C13]/30"
              />
              <span>Saya menyetujui Syarat & Ketentuan serta Kebijakan Privasi ISP</span>
            </label>
          </div>
        </div>

        {/* Inline Error Message right above Submit so user always sees exact 400 validation reason */}
        {errorMessage && (
          <div className="p-3 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 rounded-xl text-xs flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 flex-shrink-0 mt-0.5" />
            <span className="break-words">{errorMessage}</span>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={() => navigate('/customers')}
            className="px-5 py-2.5 bg-white hover:bg-neutral-50 dark:hover:bg-neutral-200 border border-neutral-200 dark:border-neutral-300 text-neutral-950 font-semibold rounded-lg text-xs transition-colors cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={registerMutation.isPending || isUploadingKtp}
            className="px-6 py-2.5 bg-[#FC4C13] hover:bg-[#e0400d] text-white font-medium rounded-lg text-xs transition-colors disabled:opacity-50"
          >
            {isUploadingKtp
              ? 'Mengunggah Foto KTP...'
              : registerMutation.isPending
              ? 'Mendaftarkan...'
              : 'Simpan & Daftarkan Pelanggan'}
          </button>
        </div>
      </form>
    </div>
  );
};
