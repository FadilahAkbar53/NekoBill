import React, { useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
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
  ShieldCheck,
  User,
  UserCog,
  LogOut,
  Wallet,
  TrendingUp
} from 'lucide-react';

interface SidebarProps {
  isCollapsed: boolean;
  onToggleCollapse: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ isCollapsed, onToggleCollapse }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { staffUser, logout } = useAuth();
  const isCustomerPath = location.pathname.startsWith('/customers');

  // Accordion state for Pelanggan
  const [customerMenuOpen, setCustomerMenuOpen] = useState(isCustomerPath);

  // Role Detection & Permissions
  const isOwner = staffUser?.role === 'OWNER' || staffUser?.role === 'SUPER_ADMIN';
  const isBillingAdmin = staffUser?.subRole === 'BILLING_ADMIN';
  const isTechnician = staffUser?.subRole === 'TECHNICIAN';

  const canSeeNetwork = isOwner || isTechnician;
  const canSeePackages = isOwner || isBillingAdmin;
  const canSeeBilling = isOwner || isBillingAdmin;
  const canSeePayments = isOwner || isBillingAdmin;
  const canSeeReports = isOwner || isBillingAdmin;
  const canSeeCycles = isOwner;
  const canRegisterCustomer = isOwner || isBillingAdmin;

  const renderRoleBadge = () => {
    if (isOwner) {
      return (
        <span className="bg-rose-600 text-white text-[10px] font-extrabold px-2 py-0.5 rounded uppercase font-mono tracking-wider shadow-sm">
          OWNER
        </span>
      );
    }
    if (isBillingAdmin) {
      return (
        <span className="bg-sky-600 text-white text-[10px] font-extrabold px-2 py-0.5 rounded uppercase font-mono tracking-wider shadow-sm">
          KASIR
        </span>
      );
    }
    if (isTechnician) {
      return (
        <span className="bg-amber-600 text-white text-[10px] font-extrabold px-2 py-0.5 rounded uppercase font-mono tracking-wider shadow-sm">
          TEKNISI
        </span>
      );
    }
    return (
      <span className="bg-slate-600 text-white text-[10px] font-extrabold px-2 py-0.5 rounded uppercase font-mono tracking-wider shadow-sm">
        STAF
      </span>
    );
  };

  return (
    <aside
      className={`bg-[#0b1329] text-slate-300 flex flex-col flex-shrink-0 h-screen max-h-screen border-r border-slate-800 transition-all duration-300 ease-in-out z-20 select-none ${
        isCollapsed ? 'w-16' : 'w-64'
      }`}
    >
      {/* Brand Header */}
      <div className="h-16 flex items-center px-3.5 border-b border-slate-800/80 flex-shrink-0">
        {!isCollapsed ? (
          <div className="flex items-center gap-3 overflow-hidden">
            {/* Blue Shield Logo in White Square Box */}
            <div className="h-10 w-10 rounded-xl bg-white flex items-center justify-center text-sky-600 shadow-sm flex-shrink-0 border border-slate-200/50">
              <ShieldCheck className="h-6 w-6 text-sky-600 fill-sky-500/20" />
            </div>
            <div className="truncate">
              <div className="font-extrabold text-white text-base leading-tight tracking-tight">
                Neko<span className="text-sky-400">Bill</span>
              </div>
              <div className="text-xs text-slate-400 font-medium truncate">
                Monitoring & Billing
              </div>
            </div>
          </div>
        ) : (
          <div
            onClick={onToggleCollapse}
            title="Klik untuk membuka sidebar"
            className="mx-auto h-10 w-10 rounded-xl bg-white flex items-center justify-center text-sky-600 shadow-sm border border-slate-200/50 cursor-pointer hover:scale-105 transition-transform"
          >
            <ShieldCheck className="h-6 w-6 text-sky-600 fill-sky-500/20" />
          </div>
        )}
      </div>

      {/* Nav List */}
      <nav className="flex-1 px-2.5 py-4 space-y-1.5 overflow-y-auto min-h-0 sidebar-scrollbar">
        {/* SECTION 1: MENU UTAMA */}
        {!isCollapsed && (
          <div className="px-3 pt-1 pb-1.5 text-xs font-bold uppercase tracking-wider text-slate-400">
            Menu Utama
          </div>
        )}

        {/* Dashboard */}
        <NavLink
          to="/"
          end
          title="Dashboard Admin"
          className={({ isActive }) =>
            isCollapsed
              ? `h-10 w-10 mx-auto flex items-center justify-center rounded-xl transition-all ${
                  isActive
                    ? 'bg-sky-600 text-white shadow-md shadow-sky-600/40'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/80'
                }`
              : `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                  isActive
                    ? 'bg-sky-600 text-white shadow-sm shadow-sky-600/30'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                }`
          }
        >
          <LayoutDashboard className="h-5 w-5 flex-shrink-0" />
          {!isCollapsed && <span>Dashboard Admin</span>}
        </NavLink>

        {/* Accordion: Data Pelanggan */}
        <div>
          {isCollapsed ? (
            <button
              type="button"
              title="Data Pelanggan"
              onClick={() => navigate('/customers')}
              className={`h-10 w-10 mx-auto flex items-center justify-center rounded-xl transition-all ${
                isCustomerPath
                  ? 'bg-sky-600 text-white shadow-md shadow-sky-600/40'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/80'
              }`}
            >
              <Users className="h-5 w-5 flex-shrink-0" />
            </button>
          ) : (
            <div>
              <button
                type="button"
                onClick={() => setCustomerMenuOpen(!customerMenuOpen)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                  isCustomerPath
                    ? 'text-sky-400 bg-slate-800/60 font-bold'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Users className="h-5 w-5 flex-shrink-0 text-sky-400" />
                  <span>Data Pelanggan</span>
                </div>
                {customerMenuOpen ? (
                  <ChevronDown className="h-4 w-4 text-slate-400" />
                ) : (
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                )}
              </button>

              {/* Submenu Accordion */}
              {customerMenuOpen && (
                <div className="mt-1 pl-3.5 space-y-1 border-l-2 border-slate-800 ml-4">
                  <NavLink
                    to="/customers"
                    end
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                        isActive
                          ? 'bg-sky-600/20 text-sky-300 font-semibold'
                          : 'text-slate-400 hover:text-white hover:bg-slate-800/40'
                      }`
                    }
                  >
                    <div className="h-2 w-2 rounded-full bg-sky-400" />
                    <span>Daftar Pelanggan</span>
                  </NavLink>

                  {canRegisterCustomer && (
                    <NavLink
                      to="/customers/new"
                      className={({ isActive }) =>
                        `flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                          isActive
                            ? 'bg-sky-600/20 text-sky-300 font-semibold'
                            : 'text-slate-400 hover:text-white hover:bg-slate-800/40'
                        }`
                      }
                    >
                      <UserPlus className="h-4 w-4 text-sky-400" />
                      <span>Pendaftaran Baru</span>
                    </NavLink>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Jaringan (ODC / ODP) - Khusus Owner & Teknisi */}
        {canSeeNetwork && (
          <NavLink
            to="/network"
            title="Jaringan (ODC / ODP)"
            className={({ isActive }) =>
              isCollapsed
                ? `h-10 w-10 mx-auto flex items-center justify-center rounded-xl transition-all ${
                    isActive
                      ? 'bg-sky-600 text-white shadow-md shadow-sky-600/40'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800/80'
                  }`
                : `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                    isActive
                      ? 'bg-sky-600 text-white shadow-sm shadow-sky-600/30'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                  }`
            }
          >
            <Network className="h-5 w-5 flex-shrink-0" />
            {!isCollapsed && <span>Jaringan (ODC / ODP)</span>}
          </NavLink>
        )}

        {/* Paket Layanan - Khusus Owner & Kasir */}
        {canSeePackages && (
          <NavLink
            to="/packages"
            title="Paket Layanan"
            className={({ isActive }) =>
              isCollapsed
                ? `h-10 w-10 mx-auto flex items-center justify-center rounded-xl transition-all ${
                    isActive
                      ? 'bg-sky-600 text-white shadow-md shadow-sky-600/40'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800/80'
                  }`
                : `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                    isActive
                      ? 'bg-sky-600 text-white shadow-sm shadow-sky-600/30'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                  }`
            }
          >
            <Package className="h-5 w-5 flex-shrink-0" />
            {!isCollapsed && <span>Paket Layanan</span>}
          </NavLink>
        )}

        {/* Tagihan & Invoice - Khusus Owner & Kasir */}
        {canSeeBilling && (
          <NavLink
            to="/billing"
            title="Tagihan & Invoice"
            className={({ isActive }) =>
              isCollapsed
                ? `h-10 w-10 mx-auto flex items-center justify-center rounded-xl transition-all ${
                    isActive
                      ? 'bg-sky-600 text-white shadow-md shadow-sky-600/40'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800/80'
                  }`
                : `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                    isActive
                      ? 'bg-sky-600 text-white shadow-sm shadow-sky-600/30'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                  }`
            }
          >
            <Receipt className="h-5 w-5 flex-shrink-0" />
            {!isCollapsed && <span>Tagihan & Invoice</span>}
          </NavLink>
        )}

        {/* Kasir & Pembayaran - Khusus Owner & Kasir */}
        {canSeePayments && (
          <NavLink
            to="/payments"
            title="Kasir & Pembayaran"
            className={({ isActive }) =>
              isCollapsed
                ? `h-10 w-10 mx-auto flex items-center justify-center rounded-xl transition-all ${
                    isActive
                      ? 'bg-sky-600 text-white shadow-md shadow-sky-600/40'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800/80'
                  }`
                : `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                    isActive
                      ? 'bg-sky-600 text-white shadow-sm shadow-sky-600/30'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                  }`
            }
          >
            <CreditCard className="h-5 w-5 flex-shrink-0" />
            {!isCollapsed && <span>Kasir & Pembayaran</span>}
          </NavLink>
        )}

        {/* Laporan & Rekap - Khusus Owner & Kasir */}
        {canSeeReports && (
          <NavLink
            to="/reports"
            title="Laporan & Rekap Keuangan"
            className={({ isActive }) =>
              isCollapsed
                ? `h-10 w-10 mx-auto flex items-center justify-center rounded-xl transition-all ${
                    isActive
                      ? 'bg-sky-600 text-white shadow-md shadow-sky-600/40'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800/80'
                  }`
                : `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                    isActive
                      ? 'bg-sky-600 text-white shadow-sm shadow-sky-600/30'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                  }`
            }
          >
            <TrendingUp className="h-5 w-5 flex-shrink-0" />
            {!isCollapsed && <span>Laporan Keuangan</span>}
          </NavLink>
        )}

        {/* Siklus Tagihan - Khusus Owner */}
        {canSeeCycles && (
          <NavLink
            to="/cycles"
            title="Siklus Tagihan"
            className={({ isActive }) =>
              isCollapsed
                ? `h-10 w-10 mx-auto flex items-center justify-center rounded-xl transition-all ${
                    isActive
                      ? 'bg-sky-600 text-white shadow-md shadow-sky-600/40'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800/80'
                  }`
                : `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                    isActive
                      ? 'bg-sky-600 text-white shadow-sm shadow-sky-600/30'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                  }`
            }
          >
            <Settings className="h-5 w-5 flex-shrink-0" />
            {!isCollapsed && <span>Siklus Tagihan</span>}
          </NavLink>
        )}

        {/* SECTION 2: ADMINISTRASI SISTEM - Khusus Owner */}
        {isOwner && (
          <>
            {isCollapsed ? (
              <div className="border-t border-slate-800/80 my-2.5 mx-2" />
            ) : (
              <div className="px-3 pt-4 pb-1.5 text-xs font-bold uppercase tracking-wider text-slate-400">
                Administrasi Sistem
              </div>
            )}

            {/* Manajemen Staf */}
            <NavLink
              to="/settings/staff"
              title="Manajemen Staf"
              className={({ isActive }) =>
                isCollapsed
                  ? `h-10 w-10 mx-auto flex items-center justify-center rounded-xl transition-all ${
                      isActive
                        ? 'bg-sky-600 text-white shadow-md shadow-sky-600/40'
                        : 'text-slate-400 hover:text-white hover:bg-slate-800/80'
                    }`
                  : `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                      isActive
                        ? 'bg-sky-600 text-white shadow-sm shadow-sky-600/30'
                        : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                    }`
              }
            >
              <UserCog className="h-5 w-5 flex-shrink-0 text-sky-400" />
              {!isCollapsed && <span>Manajemen Staf</span>}
            </NavLink>

            {/* Profil ISP */}
            <NavLink
              to="/settings/profile"
              title="Profil ISP"
              className={({ isActive }) =>
                isCollapsed
                  ? `h-10 w-10 mx-auto flex items-center justify-center rounded-xl transition-all ${
                      isActive
                        ? 'bg-sky-600 text-white shadow-md shadow-sky-600/40'
                        : 'text-slate-400 hover:text-white hover:bg-slate-800/80'
                    }`
                  : `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                      isActive
                        ? 'bg-sky-600 text-white shadow-sm shadow-sky-600/30'
                        : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                    }`
              }
            >
              <Building2 className="h-5 w-5 flex-shrink-0 text-amber-400" />
              {!isCollapsed && <span>Profil ISP</span>}
            </NavLink>

            {/* Metode Pembayaran */}
            <NavLink
              to="/settings/payment-methods"
              title="Metode Pembayaran"
              className={({ isActive }) =>
                isCollapsed
                  ? `h-10 w-10 mx-auto flex items-center justify-center rounded-xl transition-all ${
                      isActive
                        ? 'bg-sky-600 text-white shadow-md shadow-sky-600/40'
                        : 'text-slate-400 hover:text-white hover:bg-slate-800/80'
                    }`
                  : `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                      isActive
                        ? 'bg-sky-600 text-white shadow-sm shadow-sky-600/30'
                        : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                    }`
              }
            >
              <Wallet className="h-5 w-5 flex-shrink-0 text-emerald-400" />
              {!isCollapsed && <span>Metode Pembayaran</span>}
            </NavLink>
          </>
        )}

        {/* Shortcut Portal Pelanggan */}
        <a
          href="/portal"
          target="_blank"
          rel="noopener noreferrer"
          title="Portal Pelanggan (Tab Baru)"
          className={
            isCollapsed
              ? 'h-10 w-10 mx-auto flex items-center justify-center rounded-xl text-slate-400 hover:text-emerald-400 hover:bg-slate-800/80 transition-all mt-2'
              : 'flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold text-slate-300 hover:text-emerald-400 hover:bg-slate-800/60 transition-all border border-slate-800/60 mt-2'
          }
        >
          <div className="flex items-center gap-3">
            <ExternalLink className="h-5 w-5 text-emerald-500 flex-shrink-0" />
            {!isCollapsed && <span>Portal Pelanggan</span>}
          </div>
          {!isCollapsed && (
            <span className="text-[10px] bg-emerald-950 text-emerald-400 px-2 py-0.5 rounded border border-emerald-800 font-mono font-medium">
              Tab Baru
            </span>
          )}
        </a>
      </nav>

      {/* Bottom User Profile & Logout (matches reference Image 2 & 3) */}
      {!isCollapsed ? (
        <div className="p-3.5 border-t border-slate-800/80 bg-slate-950/60 flex items-center justify-between gap-2 flex-shrink-0">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="h-10 w-10 rounded-full bg-slate-200 border border-slate-300 flex items-center justify-center text-slate-600 flex-shrink-0 font-bold">
              <User className="h-5 w-5" />
            </div>
            <div className="overflow-hidden">
              <div className="font-bold text-white text-sm truncate leading-snug">
                {staffUser?.fullName || 'Budi Santoso (Owner)'}
              </div>
              <div className="mt-0.5">
                {renderRoleBadge()}
              </div>
            </div>
          </div>
          <button
            onClick={logout}
            title="Keluar / Logout"
            className="h-8.5 w-8.5 flex items-center justify-center rounded-xl border border-rose-500/60 text-rose-400 hover:bg-rose-500/20 hover:text-rose-300 transition-colors flex-shrink-0 cursor-pointer"
          >
            <LogOut className="h-4.5 w-4.5" />
          </button>
        </div>
      ) : (
        <div className="p-3 border-t border-slate-800/80 bg-slate-950/60 flex justify-center flex-shrink-0">
          <button
            onClick={logout}
            title="Keluar / Logout"
            className="h-10 w-10 flex items-center justify-center rounded-xl border border-rose-500/60 text-rose-400 hover:bg-rose-500/20 hover:text-rose-300 transition-colors cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      )}
    </aside>
  );
};
