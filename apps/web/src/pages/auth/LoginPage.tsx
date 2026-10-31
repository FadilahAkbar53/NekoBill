import React, { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useNavigate, Link } from 'react-router-dom';
import { ShieldCheck, User, Globe, AlertCircle, ArrowRight } from 'lucide-react';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { loginStaff, loginCustomer, isLoading } = useAuth();

  const [activeTab, setActiveTab] = useState<'staff' | 'customer'>('staff');
  const [tenantCode, setTenantCode] = useState('nekonet');
  const [emailOrId, setEmailOrId] = useState('owner@nekonet.id');
  const [password, setPassword] = useState('password123');
  const [error, setError] = useState<string | null>(null);

  const handleTabChange = (tab: 'staff' | 'customer') => {
    setActiveTab(tab);
    setError(null);
    if (tab === 'staff') {
      setEmailOrId('owner@nekonet.id');
      setPassword('password123');
    } else {
      setEmailOrId('CUST-202610-0001');
      setPassword('123456');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    try {
      if (activeTab === 'staff') {
        await loginStaff({
          tenantCode: tenantCode.trim(),
          email: emailOrId.trim(),
          password
        });
        navigate('/');
      } else {
        await loginCustomer({
          tenantCode: tenantCode.trim(),
          identifier: emailOrId.trim(),
          password
        });
        navigate('/portal');
      }
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Gagal masuk. Periksa kembali data login Anda.');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-sky-950 flex flex-col justify-center items-center p-4">
      <div className="max-w-md w-full">
        {/* Brand */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center h-14 w-14 rounded-2xl bg-sky-500 shadow-lg shadow-sky-500/30 text-white font-black text-2xl mb-4">
            N
          </div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">Sistem Billing ISP FTTH</h1>
          <p className="text-sm text-slate-400 mt-1">Platform Manajemen Billing & Pelanggan Multi-Tenant</p>
        </div>

        {/* Card */}
        <div className="bg-white rounded-2xl shadow-2xl overflow-hidden border border-slate-100">
          {/* Tab Switcher */}
          <div className="flex border-b border-slate-200 bg-slate-50">
            <button
              type="button"
              onClick={() => handleTabChange('staff')}
              className={`flex-1 py-3.5 text-sm font-semibold flex items-center justify-center gap-2 border-b-2 transition-all ${
                activeTab === 'staff'
                  ? 'border-sky-600 text-sky-700 bg-white'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <ShieldCheck className="h-4 w-4" />
              <span>Staf ISP / Kasir</span>
            </button>
            <button
              type="button"
              onClick={() => handleTabChange('customer')}
              className={`flex-1 py-3.5 text-sm font-semibold flex items-center justify-center gap-2 border-b-2 transition-all ${
                activeTab === 'customer'
                  ? 'border-sky-600 text-sky-700 bg-white'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <User className="h-4 w-4" />
              <span>Portal Pelanggan</span>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-6 md:p-8 space-y-4">
            {error && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs flex items-start gap-2">
                <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {/* Tenant Code */}
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                <Globe className="h-3.5 w-3.5 text-sky-600" />
                <span>Kode ISP (Tenant)</span>
              </label>
              <input
                type="text"
                required
                value={tenantCode}
                onChange={(e) => setTenantCode(e.target.value)}
                placeholder="misal: nekonet"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
              />
              <span className="text-[11px] text-slate-400 mt-1 block">
                Kode unik ISP penyedia layanan internet Anda
              </span>
            </div>

            {/* Email or Customer Identifier */}
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                {activeTab === 'staff' ? 'Email Staf' : 'ID Pelanggan / No WhatsApp'}
              </label>
              <input
                type={activeTab === 'staff' ? 'email' : 'text'}
                required
                value={emailOrId}
                onChange={(e) => setEmailOrId(e.target.value)}
                placeholder={activeTab === 'staff' ? 'nama@isp.id' : 'CUST-202610-0001 / 0812...'}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
              />
            </div>

            {/* Password */}
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Kata Sandi
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
              />
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full mt-2 py-3 px-4 bg-sky-600 hover:bg-sky-700 active:bg-sky-800 text-white rounded-xl text-sm font-semibold shadow-lg shadow-sky-600/25 flex items-center justify-center gap-2 transition-all disabled:opacity-50"
            >
              {isLoading ? 'Memproses...' : 'Masuk Sekarang'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          {/* Quick Demo Footer */}
          <div className="bg-slate-50 p-4 border-t border-slate-100 text-center text-xs text-slate-500">
            {activeTab === 'staff' ? (
              <div className="space-y-1">
                <p>
                  Belum punya tenant ISP?{' '}
                  <Link to="/register-tenant" className="text-sky-600 font-semibold hover:underline">
                    Daftar ISP Baru (Trial)
                  </Link>
                </p>
                <p className="text-[11px] text-slate-400">
                  Demo login: <span className="font-mono text-slate-600">nekonet | owner@nekonet.id | password123</span>
                </p>
              </div>
            ) : (
              <p className="text-[11px] text-slate-400">
                Demo portal pelanggan: <span className="font-mono text-slate-600">nekonet | CUST-202610-0001 | 123456</span>
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

