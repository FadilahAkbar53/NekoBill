import React from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { Link } from 'react-router-dom';
import { LogOut, Globe, User, ShieldCheck, Building2 } from 'lucide-react';

interface NavbarProps {
  onToggleSidebar?: () => void;
}

export const Navbar: React.FC<NavbarProps> = () => {
  const { staffUser, logout } = useAuth();

  return (
    <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between sticky top-0 z-30 shadow-xs">
      {/* Active Tenant / ISP Banner (Clickable -> Profile) */}
      <Link
        to="/settings/profile"
        title="Klik untuk membuka Profil ISP"
        className="flex items-center gap-3 p-1.5 -ml-1.5 rounded-xl hover:bg-slate-50 transition-colors group"
      >
        <div className="h-9 w-9 rounded-lg bg-sky-500/10 group-hover:bg-sky-500/20 flex items-center justify-center text-sky-600 font-bold transition-colors">
          <Building2 className="h-5 w-5" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-bold text-slate-800 text-sm md:text-base leading-tight group-hover:text-sky-700 transition-colors">
              {staffUser?.tenant.name || 'Sistem Billing ISP FTTH'}
            </h1>
            <span className="bg-sky-100 text-sky-800 text-xs px-2 py-0.5 rounded font-mono font-medium">
              {staffUser?.tenant.code}
            </span>
          </div>
          <p className="text-xs text-slate-500">
            Paket SaaS: <span className="font-semibold text-emerald-600">{staffUser?.tenant.planTier}</span> • <span className="text-sky-600 hover:underline">Kelola Profil →</span>
          </p>
        </div>
      </Link>

      {/* User profile & actions */}
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2 text-right">
          <div>
            <p className="text-sm font-semibold text-slate-800 leading-tight">{staffUser?.fullName}</p>
            <div className="flex items-center justify-end gap-1 text-xs text-slate-500">
              <ShieldCheck className="h-3.5 w-3.5 text-sky-600" />
              <span>{staffUser?.role === 'OWNER' ? 'Owner / Pimpinan' : staffUser?.subRole || 'Staf'}</span>
            </div>
          </div>
          <div className="h-9 w-9 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-600">
            <User className="h-5 w-5" />
          </div>
        </div>

        <button
          onClick={logout}
          title="Keluar"
          className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
        >
          <LogOut className="h-5 w-5" />
        </button>
      </div>
    </header>
  );
};
