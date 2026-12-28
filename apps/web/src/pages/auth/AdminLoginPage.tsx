import React, { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useNavigate, Link, Navigate, useSearchParams } from 'react-router-dom';
import {
  Lock,
  Mail,
  AlertCircle,
  ArrowRight,
  ShieldCheck,
  Eye,
  EyeOff,
  Clock
} from 'lucide-react';

export const AdminLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const sessionReason = searchParams.get('reason');
  const { loginSuperAdmin, staffUser, staffToken, isLoading } = useAuth();

  // If already logged in as super admin, redirect to superadmin panel
  if (staffToken && staffUser?.role === 'SUPER_ADMIN') {
    return <Navigate to="/superadmin" replace />;
  }

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    try {
      await loginSuperAdmin({
        email: email.trim(),
        password
      });
      navigate('/superadmin');
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
          err.message ||
          'Gagal masuk sebagai Super Admin. Periksa kembali email dan kata sandi Anda.'
      );
    }
  };

  return (
    <div className="min-h-screen bg-[#121212] text-neutral-100 flex flex-col justify-center items-center p-4 sm:p-6">
      <div className="max-w-md w-full">
        {/* Platform Branding */}
        <div className="text-center mb-6">
          <img
            src="/images/nekobill-logo-lg.png"
            alt="NekoBill"
            className="h-14 w-auto mx-auto mb-1 object-contain select-none"
          />
          <div className="inline-flex items-center gap-1.5 bg-[#FC4C13]/15 text-[#FF8259] border border-[#FC4C13]/30 px-2.5 py-0.5 rounded-full text-[11px] font-semibold mb-2">
            <span>Platform SaaS Admin</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
            Masuk Super Administrator
          </h1>
          <p className="text-xs sm:text-sm text-neutral-400 mt-1">
            Akses pengelolaan mitra ISP, lisensi tenant, dan sistem platform.
          </p>
        </div>

        {/* White Login Card */}
        <div className="bg-white text-neutral-950 rounded-2xl shadow-2xl border border-neutral-200 overflow-hidden">
          <div className="px-6 py-3.5 bg-neutral-50 border-b border-neutral-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              <span className="text-xs font-semibold text-neutral-700">
                Autentikasi Internal Platform
              </span>
            </div>
            <span className="text-[11px] font-mono text-neutral-500 bg-white px-2 py-0.5 rounded border border-neutral-200">
              /admin/login
            </span>
          </div>

          <div className="p-6 sm:p-7 space-y-4">
            {(sessionReason === 'idle' || sessionReason === 'expired') && !error && (
              <div className="p-3 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl text-xs flex items-start gap-2">
                <Clock className="h-4 w-4 flex-shrink-0 mt-0.5 text-amber-600" />
                <span>
                  {sessionReason === 'idle'
                    ? 'Sesi Super Admin berakhir otomatis karena idle 15 menit demi keamanan platform.'
                    : 'Masa berlaku sesi Super Admin (5 jam) telah habis. Silakan login ulang.'}
                </span>
              </div>
            )}

            {error && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs flex items-start gap-2">
                <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" />
                <span className="leading-relaxed">{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Email Super Admin */}
              <div>
                <label className="flex items-center gap-1.5 text-[11px] font-semibold text-neutral-700 uppercase tracking-wider mb-1.5">
                  <Mail className="h-3.5 w-3.5 text-[#FC4C13]" />
                  <span>Email Administrator</span>
                </label>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="superadmin@nekobill.id"
                  style={{ colorScheme: 'light' }}
                  className="w-full px-3.5 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-sm text-neutral-950 placeholder-neutral-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#FC4C13]/25 focus:border-[#FC4C13] transition-colors font-mono"
                />
              </div>

              {/* Password */}
              <div>
                <label className="flex items-center gap-1.5 text-[11px] font-semibold text-neutral-700 uppercase tracking-wider mb-1.5">
                  <Lock className="h-3.5 w-3.5 text-[#FC4C13]" />
                  <span>Kata Sandi</span>
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    style={{ colorScheme: 'light' }}
                    className="w-full pl-3.5 pr-10 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-sm text-neutral-950 placeholder-neutral-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#FC4C13]/25 focus:border-[#FC4C13] transition-colors font-mono"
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

              {/* Submit Button */}
              <button
                type="submit"
                disabled={isLoading}
                className="w-full mt-2 py-2.5 px-4 bg-[#FC4C13] hover:bg-[#e0400d] active:bg-[#c8360a] text-white rounded-xl text-sm font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <span>{isLoading ? 'Memverifikasi...' : 'Masuk ke Panel Platform'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          </div>

          {/* Footer Link */}
          <div className="bg-neutral-50 px-6 py-3.5 border-t border-neutral-200 flex items-center justify-between text-xs text-neutral-600 gap-2">
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <span>Akses Terbatas</span>
            </div>
            <Link to="/login" className="text-[#FC4C13] font-semibold hover:underline">
              Ke Login Mitra ISP &rarr;
            </Link>
          </div>
        </div>

        {/* Bottom Note */}
        <div className="text-center mt-5 text-[11px] text-neutral-500">
          NekoBill SaaS Monitoring &amp; Billing Engine
        </div>
      </div>
    </div>
  );
};
