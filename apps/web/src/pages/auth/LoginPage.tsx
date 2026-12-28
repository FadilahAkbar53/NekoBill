import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import {
  ShieldCheck,
  User,
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Clock
} from 'lucide-react';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { loginStaff, loginCustomer, isLoading } = useAuth();

  const initialTab = searchParams.get('tab') === 'customer' ? 'customer' : 'staff';
  const sessionReason = searchParams.get('reason');

  const [activeTab, setActiveTab] = useState<'staff' | 'customer'>(initialTab);
  const [emailOrId, setEmailOrId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam === 'customer' || tabParam === 'staff') {
      setActiveTab(tabParam);
    }
  }, [searchParams]);

  const handleTabChange = (tab: 'staff' | 'customer') => {
    setActiveTab(tab);
    setError(null);
    setEmailOrId('');
    setPassword('');
    setShowPassword(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    try {
      if (activeTab === 'staff') {
        await loginStaff({
          email: emailOrId.trim(),
          password
        });
        navigate('/');
      } else {
        await loginCustomer({
          identifier: emailOrId.trim(),
          password
        });
        navigate('/portal');
      }
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
        err.message ||
        'Gagal masuk. Periksa kembali data login Anda.'
      );
    }
  };

  return (
    <div className="min-h-screen bg-[#121212] text-neutral-100 flex flex-col justify-center items-center p-4 sm:p-6">
      <div className="max-w-md w-full">
        {/* Brand Header */}
        <div className="text-center mb-6">
          <img
            src="/images/nekobill-logo-lg.png"
            alt="NekoBill"
            className="h-14 w-auto mx-auto mb-1 object-contain select-none"
          />
          <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
            Sistem Billing ISP FTTH
          </h1>
          <p className="text-xs sm:text-sm text-neutral-400 mt-1">
            Platform Manajemen Layanan &amp; Penagihan Pelanggan
          </p>
        </div>

        {/* White Login Card */}
        <div className="bg-white text-neutral-950 rounded-2xl shadow-2xl overflow-hidden border border-neutral-200">
          {/* Tab Switcher */}
          <div className="flex border-b border-neutral-200 bg-neutral-50">
            <button
              type="button"
              onClick={() => handleTabChange('staff')}
              className={`flex-1 py-3.5 text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 border-b-2 transition-colors cursor-pointer ${activeTab === 'staff'
                ? 'border-[#FC4C13] text-neutral-950 bg-white'
                : 'border-transparent text-neutral-500 hover:text-neutral-900'
                }`}
            >
              <ShieldCheck
                className={`h-4 w-4 ${activeTab === 'staff' ? 'text-[#FC4C13]' : 'text-neutral-400'
                  }`}
              />
              <span>Staf ISP / Owner</span>
            </button>
            <button
              type="button"
              onClick={() => handleTabChange('customer')}
              className={`flex-1 py-3.5 text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 border-b-2 transition-colors cursor-pointer ${activeTab === 'customer'
                ? 'border-[#FC4C13] text-neutral-950 bg-white'
                : 'border-transparent text-neutral-500 hover:text-neutral-900'
                }`}
            >
              <User
                className={`h-4 w-4 ${activeTab === 'customer' ? 'text-[#FC4C13]' : 'text-neutral-400'
                  }`}
              />
              <span>Portal Pelanggan</span>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-6 sm:p-7 space-y-4">
            {(sessionReason === 'idle' || sessionReason === 'expired') && !error && (
              <div className="p-3 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl text-xs flex items-start gap-2">
                <Clock className="h-4 w-4 flex-shrink-0 mt-0.5 text-amber-600" />
                <span>
                  {sessionReason === 'idle'
                    ? 'Sesi Anda berakhir otomatis karena tidak ada aktivitas. Silakan login kembali.'
                    : 'Masa sesi login Anda telah berakhir. Silakan masuk ulang.'}
                </span>
              </div>
            )}

            {error && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs flex items-start gap-2">
                <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {/* Email or Customer Identifier */}
            <div>
              <label className="block text-[11px] font-semibold text-neutral-700 uppercase tracking-wider mb-1.5">
                {activeTab === 'staff' ? 'Email Staf / Owner' : 'ID Pelanggan / Nomor HP / Email'}
              </label>
              <input
                type={activeTab === 'staff' ? 'email' : 'text'}
                required
                value={emailOrId}
                onChange={(e) => setEmailOrId(e.target.value)}
                placeholder={
                  activeTab === 'staff'
                    ? 'nama@isp.id'
                    : 'CUST-0001 / 08123456789 / email'
                }
                autoComplete={activeTab === 'staff' ? 'email' : 'username'}
                style={{ colorScheme: 'light' }}
                className="w-full px-3.5 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-sm text-neutral-950 placeholder-neutral-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#FC4C13]/25 focus:border-[#FC4C13] transition-colors"
              />
              <span className="text-[11px] text-neutral-500 mt-1 block">
                {activeTab === 'staff'
                  ? 'Gunakan email resmi staf atau owner yang terdaftar'
                  : 'Masukkan ID pelanggan, nomor WhatsApp terdaftar, atau email Anda'}
              </span>
            </div>

            {/* Password */}
            <div>
              <label className="block text-[11px] font-semibold text-neutral-700 uppercase tracking-wider mb-1.5">
                Kata Sandi
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  style={{ colorScheme: 'light' }}
                  className="w-full pl-3.5 pr-10 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-sm text-neutral-950 placeholder-neutral-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#FC4C13]/25 focus:border-[#FC4C13] transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-800 cursor-pointer"
                  tabIndex={-1}
                  title={showPassword ? 'Sembunyikan sandi' : 'Lihat sandi'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full mt-2 py-2.5 px-4 bg-[#FC4C13] hover:bg-[#e0400d] active:bg-[#c8360a] text-white rounded-xl text-sm font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <span>{isLoading ? 'Memproses...' : 'Masuk Sekarang'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          {/* Footer */}
          <div className="bg-neutral-50 px-6 py-3.5 border-t border-neutral-200 text-center text-xs text-neutral-600">
            {activeTab === 'staff' ? (
              <p>
                Belum memiliki akun ISP?{' '}
                <Link
                  to="/register-tenant"
                  className="text-[#FC4C13] font-semibold hover:underline"
                >
                  Daftar ISP Baru
                </Link>
              </p>
            ) : (
              <p>Kendala akses akun? Hubungi layanan pelanggan ISP Anda.</p>
            )}
          </div>
        </div>

        {/* Bottom Caption */}
        <div className="text-center mt-5 text-[11px] text-neutral-500">
          NekoBill · Billing &amp; Monitoring ISP FTTH
        </div>
      </div>
    </div>
  );
};
