import React, { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  UserPlus,
  Network,
  Package,
  Receipt,
  CreditCard,
  Settings,
  Building2,
  ExternalLink,
  ChevronDown,
  ChevronRight,
  PanelLeftClose,
  PanelLeftOpen
} from 'lucide-react';

interface SidebarProps {
  isCollapsed: boolean;
  onToggleCollapse: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ isCollapsed, onToggleCollapse }) => {
  const location = useLocation();
  const isCustomerPath = location.pathname.startsWith('/customers');

  // Accordion state for Pelanggan
  const [customerMenuOpen, setCustomerMenuOpen] = useState(isCustomerPath);

  return (
    <aside
      className={`bg-slate-900 text-slate-300 flex flex-col flex-shrink-0 min-h-screen border-r border-slate-800 transition-all duration-300 ease-in-out ${
        isCollapsed ? 'w-20' : 'w-64'
      }`}
    >
      {/* Brand Header with Collapse Toggle */}
      <div className="h-16 flex items-center justify-between px-4 border-b border-slate-800">
        {!isCollapsed ? (
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-tr from-sky-500 to-indigo-600 flex items-center justify-center text-white font-black text-lg flex-shrink-0 shadow-md shadow-sky-500/20">
              N
            </div>
            <div className="truncate">
              <span className="font-extrabold text-white text-base tracking-tight">NEKOBILL</span>
              <span className="ml-1 text-[10px] bg-sky-950 text-sky-400 border border-sky-800 px-1.5 py-0.5 rounded font-mono font-semibold">
                FTTH
              </span>
            </div>
          </div>
        ) : (
          <div className="mx-auto h-8 w-8 rounded-lg bg-gradient-to-tr from-sky-500 to-indigo-600 flex items-center justify-center text-white font-black text-lg shadow-md shadow-sky-500/20">
            N
          </div>
        )}

        <button
          onClick={onToggleCollapse}
          title={isCollapsed ? 'Buka Sidebar' : 'Tutup Sidebar'}
          className={`p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors ${
            isCollapsed ? 'hidden' : 'block'
          }`}
        >
          <PanelLeftClose className="h-4 w-4" />
        </button>
      </div>

      {/* When collapsed, small button under logo to expand */}
      {isCollapsed && (
        <div className="pt-2 flex justify-center">
          <button
            onClick={onToggleCollapse}
            title="Buka Sidebar"
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Nav List */}
      <nav className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto">
        {!isCollapsed && (
          <div className="px-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Menu Operasional
          </div>
        )}

        {/* Dashboard */}
        <NavLink
          to="/"
          end
          title="Dashboard"
          className={({ isActive }) =>
            `flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all ${
              isActive
                ? 'bg-sky-600 text-white shadow-sm shadow-sky-600/30'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
            } ${isCollapsed ? 'justify-center px-0' : ''}`
          }
        >
          <LayoutDashboard className="h-4 w-4 flex-shrink-0" />
          {!isCollapsed && <span>Dashboard</span>}
        </NavLink>

        {/* Accordion: Manajemen Pelanggan */}
        <div>
          <button
            type="button"
            title="Manajemen Pelanggan"
            onClick={() => {
              if (isCollapsed) {
                onToggleCollapse(); // Expand sidebar if clicked while collapsed
                setCustomerMenuOpen(true);
              } else {
                setCustomerMenuOpen(!customerMenuOpen);
              }
            }}
            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition-all ${
              isCustomerPath
                ? 'text-sky-400 bg-slate-800/60 font-bold'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
            } ${isCollapsed ? 'justify-center px-0' : ''}`}
          >
            <div className="flex items-center gap-3">
              <Users className="h-4 w-4 flex-shrink-0 text-sky-400" />
              {!isCollapsed && <span>Data Pelanggan</span>}
            </div>
            {!isCollapsed && (
              customerMenuOpen ? (
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
              )
            )}
          </button>

          {/* Submenu Accordion */}
          {!isCollapsed && customerMenuOpen && (
            <div className="mt-1 pl-4 space-y-1 border-l-2 border-slate-800 ml-4">
              <NavLink
                to="/customers"
                end
                className={({ isActive }) =>
                  `flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                    isActive
                      ? 'bg-sky-600/20 text-sky-300 font-bold'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800/40'
                  }`
                }
              >
                <div className="h-1.5 w-1.5 rounded-full bg-sky-400" />
                <span>Daftar Pelanggan</span>
              </NavLink>

              <NavLink
                to="/customers/new"
                className={({ isActive }) =>
                  `flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                    isActive
                      ? 'bg-sky-600/20 text-sky-300 font-bold'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800/40'
                  }`
                }
              >
                <UserPlus className="h-3.5 w-3.5 text-sky-400" />
                <span>Pendaftaran Baru</span>
              </NavLink>
            </div>
          )}
        </div>

        {/* Jaringan (ODC / ODP) */}
        <NavLink
          to="/network"
          title="Jaringan (ODC / ODP)"
          className={({ isActive }) =>
            `flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all ${
              isActive
                ? 'bg-sky-600 text-white shadow-sm shadow-sky-600/30'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
            } ${isCollapsed ? 'justify-center px-0' : ''}`
          }
        >
          <Network className="h-4 w-4 flex-shrink-0" />
          {!isCollapsed && <span>Jaringan (ODC / ODP)</span>}
        </NavLink>

        {/* Paket Layanan */}
        <NavLink
          to="/packages"
          title="Paket Layanan"
          className={({ isActive }) =>
            `flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all ${
              isActive
                ? 'bg-sky-600 text-white shadow-sm shadow-sky-600/30'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
            } ${isCollapsed ? 'justify-center px-0' : ''}`
          }
        >
          <Package className="h-4 w-4 flex-shrink-0" />
          {!isCollapsed && <span>Paket Layanan</span>}
        </NavLink>

        {/* Tagihan & Invoice */}
        <NavLink
          to="/billing"
          title="Tagihan & Invoice"
          className={({ isActive }) =>
            `flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all ${
              isActive
                ? 'bg-sky-600 text-white shadow-sm shadow-sky-600/30'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
            } ${isCollapsed ? 'justify-center px-0' : ''}`
          }
        >
          <Receipt className="h-4 w-4 flex-shrink-0" />
          {!isCollapsed && <span>Tagihan & Invoice</span>}
        </NavLink>

        {/* Kasir & Pembayaran */}
        <NavLink
          to="/payments"
          title="Kasir & Pembayaran"
          className={({ isActive }) =>
            `flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all ${
              isActive
                ? 'bg-sky-600 text-white shadow-sm shadow-sky-600/30'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
            } ${isCollapsed ? 'justify-center px-0' : ''}`
          }
        >
          <CreditCard className="h-4 w-4 flex-shrink-0" />
          {!isCollapsed && <span>Kasir & Pembayaran</span>}
        </NavLink>

        {/* Siklus Tagihan */}
        <NavLink
          to="/cycles"
          title="Siklus Tagihan"
          className={({ isActive }) =>
            `flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all ${
              isActive
                ? 'bg-sky-600 text-white shadow-sm shadow-sky-600/30'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
            } ${isCollapsed ? 'justify-center px-0' : ''}`
          }
        >
          <Settings className="h-4 w-4 flex-shrink-0" />
          {!isCollapsed && <span>Siklus Tagihan</span>}
        </NavLink>

        {/* Profil ISP */}
        <NavLink
          to="/settings/profile"
          title="Profil ISP"
          className={({ isActive }) =>
            `flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all ${
              isActive
                ? 'bg-sky-600 text-white shadow-sm shadow-sky-600/30'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
            } ${isCollapsed ? 'justify-center px-0' : ''}`
          }
        >
          <Building2 className="h-4 w-4 flex-shrink-0 text-amber-400" />
          {!isCollapsed && <span>Profil ISP</span>}
        </NavLink>

        {/* Shortcut Portal Pelanggan */}
        <div className="pt-4">
          <a
            href="/portal"
            target="_blank"
            rel="noopener noreferrer"
            title="Portal Pelanggan"
            className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold text-slate-400 hover:text-emerald-400 hover:bg-slate-800/60 transition-all border border-slate-800/80 ${
              isCollapsed ? 'justify-center px-0' : ''
            }`}
          >
            <div className="flex items-center gap-3">
              <ExternalLink className="h-4 w-4 text-emerald-500 flex-shrink-0" />
              {!isCollapsed && <span>Portal Pelanggan</span>}
            </div>
            {!isCollapsed && (
              <span className="text-[9px] bg-emerald-950 text-emerald-400 px-1.5 py-0.5 rounded border border-emerald-800 font-mono">
                Tab Baru
              </span>
            )}
          </a>
        </div>
      </nav>

      {/* Footer Info */}
      {!isCollapsed ? (
        <div className="p-3 border-t border-slate-800 text-[11px] text-slate-500 text-center">
          SaaS Multi-Tenant v1.0
        </div>
      ) : (
        <div className="p-2 border-t border-slate-800 text-[9px] text-slate-500 text-center font-mono">
          v1.0
        </div>
      )}
    </aside>
  );
};
