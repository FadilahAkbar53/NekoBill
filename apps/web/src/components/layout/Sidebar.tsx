import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  UserPlus,
  Network,
  Package,
  Receipt,
  CreditCard,
  Settings,
  ExternalLink
} from 'lucide-react';

const navItems = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/customers', label: 'Daftar Pelanggan', icon: Users },
  { to: '/customers/new', label: 'Pendaftaran Baru', icon: UserPlus },
  { to: '/network', label: 'Jaringan (ODC / ODP)', icon: Network },
  { to: '/packages', label: 'Paket Layanan', icon: Package },
  { to: '/billing', label: 'Tagihan & Invoice', icon: Receipt },
  { to: '/payments', label: 'Kasir & Pembayaran', icon: CreditCard },
  { to: '/cycles', label: 'Siklus Tagihan', icon: Settings }
];

export const Sidebar: React.FC = () => {
  return (
    <aside className="w-64 bg-slate-900 text-slate-300 flex flex-col flex-shrink-0 min-h-screen">
      {/* Brand Header */}
      <div className="h-16 flex items-center px-6 border-b border-slate-800">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded bg-gradient-to-tr from-sky-500 to-indigo-600 flex items-center justify-center text-white font-black text-lg">
            N
          </div>
          <div>
            <span className="font-extrabold text-white text-base tracking-tight">NEKOBILL</span>
            <span className="ml-1 text-[10px] bg-sky-950 text-sky-400 border border-sky-800 px-1.5 py-0.5 rounded font-mono">
              FTTH
            </span>
          </div>
        </div>
      </div>

      {/* Nav List */}
      <nav className="flex-1 px-4 py-6 space-y-1.5 overflow-y-auto">
        <div className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          Menu Operasional
        </div>
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-sky-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                }`
              }
            >
              <Icon className="h-4 w-4 flex-shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}

        <div className="pt-6 px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          Akses Pelanggan
        </div>
        <a
          href="/portal"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between px-3.5 py-2.5 rounded-lg text-sm font-medium text-slate-400 hover:text-emerald-400 hover:bg-slate-800/60 transition-all border border-slate-800"
        >
          <div className="flex items-center gap-3">
            <ExternalLink className="h-4 w-4 text-emerald-500" />
            <span>Portal Pelanggan</span>
          </div>
          <span className="text-[10px] bg-emerald-950 text-emerald-400 px-1.5 py-0.5 rounded border border-emerald-800">
            Preview
          </span>
        </a>
      </nav>

      {/* Footer Info */}
      <div className="p-4 border-t border-slate-800 text-xs text-slate-500 text-center">
        SaaS Multi-Tenant v1.0
      </div>
    </aside>
  );
};
