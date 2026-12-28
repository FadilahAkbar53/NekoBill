import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { api } from '../../lib/api';
import {
  Globe,
  Building2,
  User,
  Phone,
  Mail,
  Lock,
  AlertCircle,
  CheckCircle2,
  Zap,
  ShieldCheck
} from 'lucide-react';
import { SaasPlanTier } from '@isp/shared';

export const RegisterTenantPage: React.FC = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    name: '',
    code: '',
    ownerName: '',
    email: '',
    phone: '',
    password: '',
    address: '',
    planTier: SaasPlanTier.BUSINESS
  });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      await api.post('/auth/register/tenant', formData);
      setSuccess(true);
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Gagal mendaftarkan ISP baru');
    } finally {
      setIsLoading(false);
    }
  };

  const inputClass =
    'w-full px-3.5 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-sm text-neutral-950 placeholder-neutral-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#FC4C13]/25 focus:border-[#FC4C13] transition-colors';

  if (success) {
    return (
      <div className="min-h-screen bg-[#121212] text-neutral-100 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white text-neutral-950 rounded-2xl p-7 text-center space-y-4 shadow-2xl border border-neutral-200">
          <div className="h-14 w-14 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <h2 className="text-lg font-bold text-neutral-950">
            Pendaftaran ISP Berhasil Diajukan
          </h2>
          <div className="p-4 bg-neutral-50 border border-neutral-200 rounded-xl text-left space-y-2 text-xs text-neutral-700">
            <div className="flex justify-between">
              <span className="text-neutral-500">Nama ISP:</span>
              <strong className="text-neutral-950 font-semibold">{formData.name}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-500">Paket Langganan:</span>
              <span className="px-2 py-0.5 bg-[#FC4C13] text-white font-bold rounded text-[10px]">
                {formData.planTier}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-500">Email Owner:</span>
              <span className="font-mono text-neutral-900">{formData.email}</span>
            </div>
          </div>
          <p className="text-xs text-neutral-600 leading-relaxed">
            Akun ISP Anda telah terdaftar dan{' '}
            <strong className="text-amber-700">
              akan aktif setelah diverifikasi oleh Super Administrator
            </strong>
            .
          </p>
          <div className="pt-2">
            <button
              onClick={() => navigate('/login')}
              className="w-full py-2.5 bg-[#FC4C13] hover:bg-[#e0400d] active:bg-[#c8360a] text-white font-semibold rounded-xl text-sm transition-colors cursor-pointer"
            >
              Kembali ke Halaman Login
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#121212] text-neutral-100 flex flex-col justify-center items-center p-4 py-10">
      <div className="max-w-2xl w-full space-y-5">
        {/* Header */}
        <div className="text-center">
          <img
            src="/images/nekobill-logo-lg.png"
            alt="NekoBill"
            className="h-12 w-auto mx-auto mb-1 object-contain select-none"
          />
          <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
            Daftarkan ISP Anda
          </h1>
          <p className="text-xs sm:text-sm text-neutral-400 mt-1">
            Platform Manajemen FTTH, ODC/ODP, Billing &amp; Penagihan Pelanggan
          </p>
        </div>

        {/* White Card */}
        <div className="bg-white text-neutral-950 rounded-2xl shadow-2xl p-6 md:p-8 border border-neutral-200">
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs flex items-start gap-2 mb-4">
              <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Pilihan Paket SaaS */}
            <div>
              <label className="flex items-center gap-1.5 text-xs font-bold text-neutral-800 mb-2">
                <Zap className="h-4 w-4 text-[#FC4C13]" />
                <span>PILIH PAKET LAYANAN SAAS</span>
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* Starter */}
                <div
                  onClick={() => setFormData({ ...formData, planTier: SaasPlanTier.STARTER })}
                  className={`p-3.5 rounded-xl border-2 cursor-pointer transition-colors ${
                    formData.planTier === SaasPlanTier.STARTER
                      ? 'border-[#FC4C13] bg-[#FC4C13]/[0.04]'
                      : 'border-neutral-200 hover:border-neutral-300 bg-white'
                  }`}
                >
                  <div className="flex justify-between items-center mb-1">
                    <span className="font-bold text-xs text-neutral-950">STARTER</span>
                    <span className="text-[10px] font-semibold text-[#FC4C13]">Rp 150rb/bln</span>
                  </div>
                  <ul className="text-[11px] text-neutral-600 space-y-0.5 mt-2">
                    <li>• s/d 100 Pelanggan</li>
                    <li>• Maksimal 3 Staf</li>
                  </ul>
                </div>

                {/* Business */}
                <div
                  onClick={() => setFormData({ ...formData, planTier: SaasPlanTier.BUSINESS })}
                  className={`p-3.5 rounded-xl border-2 cursor-pointer transition-colors relative ${
                    formData.planTier === SaasPlanTier.BUSINESS
                      ? 'border-[#FC4C13] bg-[#FC4C13]/[0.04]'
                      : 'border-neutral-200 hover:border-neutral-300 bg-white'
                  }`}
                >
                  <span className="absolute -top-2 right-2 px-1.5 py-0.5 bg-[#FC4C13] text-white font-bold text-[9px] rounded-full">
                    Rekomendasi
                  </span>
                  <div className="flex justify-between items-center mb-1">
                    <span className="font-bold text-xs text-neutral-950">BUSINESS</span>
                    <span className="text-[10px] font-semibold text-[#FC4C13]">Rp 450rb/bln</span>
                  </div>
                  <ul className="text-[11px] text-neutral-600 space-y-0.5 mt-2">
                    <li>• s/d 500 Pelanggan</li>
                    <li>• Maksimal 10 Staf</li>
                  </ul>
                </div>

                {/* Pro */}
                <div
                  onClick={() => setFormData({ ...formData, planTier: SaasPlanTier.PRO })}
                  className={`p-3.5 rounded-xl border-2 cursor-pointer transition-colors ${
                    formData.planTier === SaasPlanTier.PRO
                      ? 'border-[#FC4C13] bg-[#FC4C13]/[0.04]'
                      : 'border-neutral-200 hover:border-neutral-300 bg-white'
                  }`}
                >
                  <div className="flex justify-between items-center mb-1">
                    <span className="font-bold text-xs text-neutral-950">PRO ENTERPRISE</span>
                    <span className="text-[10px] font-semibold text-[#FC4C13]">Rp 1,2jt/bln</span>
                  </div>
                  <ul className="text-[11px] text-neutral-600 space-y-0.5 mt-2">
                    <li>• Unlimited Pelanggan</li>
                    <li>• Unlimited Staf</li>
                  </ul>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-neutral-700 mb-1">
                  <Building2 className="h-3.5 w-3.5 text-[#FC4C13]" />
                  <span>Nama ISP / Usaha</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="misal: CepatNet Fiber"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  style={{ colorScheme: 'light' }}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-neutral-700 mb-1">
                  <Globe className="h-3.5 w-3.5 text-[#FC4C13]" />
                  <span>Kode ISP Unik</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="misal: cepatnet"
                  value={formData.code}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      code: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '')
                    })
                  }
                  style={{ colorScheme: 'light' }}
                  className={`${inputClass} font-mono`}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-neutral-700 mb-1">
                  <User className="h-3.5 w-3.5 text-[#FC4C13]" />
                  <span>Nama Pemilik (Owner)</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Nama Lengkap"
                  value={formData.ownerName}
                  onChange={(e) => setFormData({ ...formData, ownerName: e.target.value })}
                  style={{ colorScheme: 'light' }}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-neutral-700 mb-1">
                  <Phone className="h-3.5 w-3.5 text-[#FC4C13]" />
                  <span>Nomor WhatsApp Aktif</span>
                </label>
                <input
                  type="tel"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={15}
                  required
                  placeholder="081234567890"
                  value={formData.phone}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      phone: e.target.value.replace(/[^0-9]/g, '').slice(0, 15)
                    })
                  }
                  style={{ colorScheme: 'light' }}
                  className={`${inputClass} font-mono`}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-neutral-700 mb-1">
                  <Mail className="h-3.5 w-3.5 text-[#FC4C13]" />
                  <span>Email Akun Owner (Untuk Login)</span>
                </label>
                <input
                  type="email"
                  required
                  placeholder="owner@domain.id"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  style={{ colorScheme: 'light' }}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-neutral-700 mb-1">
                  <Lock className="h-3.5 w-3.5 text-[#FC4C13]" />
                  <span>Kata Sandi</span>
                </label>
                <input
                  type="password"
                  name="tenant_reg_password"
                  autoComplete="new-password"
                  required
                  placeholder="Minimal 8 karakter"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  style={{ colorScheme: 'light' }}
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Alamat Kantor / Operasional
              </label>
              <textarea
                rows={2}
                placeholder="Jl. ..., Kota ..."
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                style={{ colorScheme: 'light' }}
                className={inputClass}
              />
            </div>

            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 text-xs flex items-start gap-2">
              <ShieldCheck className="h-4 w-4 text-amber-600 flex-shrink-0 mt-0.5" />
              <span>
                Setelah pendaftaran dikirim, akun ISP Anda akan ditinjau dan{' '}
                <strong>diaktifkan setelah dikonfirmasi oleh Super Administrator</strong>.
              </span>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-2.5 bg-[#FC4C13] hover:bg-[#e0400d] active:bg-[#c8360a] text-white rounded-xl text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer"
            >
              {isLoading ? 'Mengirim Pendaftaran...' : 'Daftarkan ISP Sekarang'}
            </button>
          </form>

          <div className="mt-4 pt-4 border-t border-neutral-200 text-center text-xs text-neutral-600">
            Sudah memiliki akun?{' '}
            <Link to="/login" className="text-[#FC4C13] font-semibold hover:underline">
              Masuk di sini
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
