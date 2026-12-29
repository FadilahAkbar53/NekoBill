import React, { useState } from 'react';
import { NavLink, Link, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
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
  User,
  UserCog,
  LogOut,
  Wallet,
  TrendingUp,
  Crown,
  FileText,
  Server,
  Megaphone,
  LifeBuoy,
  History,
  X
} from 'lucide-react';

interface SidebarProps {
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  isMobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  isCollapsed,
  onToggleCollapse,
  isMobileOpen = false,
  onCloseMobile
}) => {
  const { staffUser, logout, stopImpersonation } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const compact = isCollapsed && !isMobileOpen;

  const isCustomerPath = location.pathname.startsWith('/customers');
  const isTicketPath = location.pathname.startsWith('/tickets');

  // Accordion states
  const [customerMenuOpen, setCustomerMenuOpen] = useState(isCustomerPath);
  const [helpMenuOpen, setHelpMenuOpen] = useState(isTicketPath);

  // Role Detection & Permissions
  const isSuperAdmin = staffUser?.role === 'SUPER_ADMIN';
  const isImpersonating = !!staffUser?.isImpersonated;
  const isPlatformAdmin = isSuperAdmin && !isImpersonating;

  const isOwner = staffUser?.role === 'OWNER' || (isSuperAdmin && isImpersonating);
  const isBillingAdmin = staffUser?.subRole === 'BILLING_ADMIN';
  const isTechnician = staffUser?.subRole === 'TECHNICIAN';

  const canSeeNetwork = isOwner || isTechnician;
  const canSeePackages = isOwner || isBillingAdmin;
  const canSeeBilling = isOwner || isBillingAdmin;
  const canSeePayments = isOwner || isBillingAdmin || isTechnician;
  const canVerifyPayments = !isPlatformAdmin && (isOwner || isBillingAdmin);
  const canSeeReports = isOwner;
  const canSeeCycles = isOwner;
  const canRegisterCustomer = isOwner || isBillingAdmin || isTechnician;

  // Shares queryKey ['pending-payments'] with PaymentsPage so badge stays instantly in sync
  const { data: pendingPaymentCount = 0 } = useQuery({
    queryKey: ['pending-payments'],
    queryFn: async () =>
      (
        await api.get('/payments/logs', {
          params: { status: 'PENDING_VERIFICATION', limit: 100 }
        })
      ).data,
    enabled: canVerifyPayments,
    refetchInterval: 60000,
    select: (res: any) => res?.pagination?.total ?? res?.data?.length ?? 0
  });

  const currentTab = new URLSearchParams(location.search).get('tab') || 'overview';
  const isSuperAdminTabActive = (tabKey: string) => {
    return location.pathname === '/superadmin' && currentTab === tabKey;
  };

  const superAdminNavItems = [
    { key: 'overview', label: 'Dashboard Global', path: '/superadmin?tab=overview', icon: TrendingUp },
    { key: 'tenants', label: 'Mitra ISP & Kuota', path: '/superadmin?tab=tenants', icon: Building2 },
    { key: 'recap', label: 'Rekapan Mitra Bulanan', path: '/superadmin?tab=recap', icon: Users },
    { key: 'plans', label: 'Paket & Lisensi SaaS', path: '/superadmin?tab=plans', icon: Crown },
    { key: 'invoices', label: 'Tagihan & Pembayaran SaaS', path: '/superadmin?tab=invoices', icon: Receipt },
    { key: 'broadcasts', label: 'Broadcast Pengumuman', path: '/superadmin?tab=broadcasts', icon: Megaphone },
    { key: 'tickets', label: 'Tiket Bantuan Platform', path: '/superadmin?tab=tickets', icon: LifeBuoy },
    { key: 'audit', label: 'Audit Log Aktivitas', path: '/superadmin?tab=audit', icon: FileText },
    { key: 'system', label: 'Status Sistem & Server', path: '/superadmin?tab=system', icon: Server },
    { key: 'profile', label: 'Profil & Akun', path: '/superadmin?tab=profile', icon: UserCog }
  ];

  const getRoleLabel = () => {
    if (staffUser?.role === 'SUPER_ADMIN') return 'SUPER ADMIN';
    if (isOwner) return 'OWNER';
    if (isBillingAdmin) return 'KASIR';
    if (isTechnician) return 'TEKNISI';
    return 'STAF';
  };

  const navItemClass = (active: boolean) =>
    compact
      ? `h-9 w-9 mx-auto flex items-center justify-center rounded-lg transition-colors ${
          active
            ? 'bg-[#FC4C13]/15 text-[#FC4C13] font-semibold'
            : 'text-neutral-400 hover:text-white hover:bg-white/[0.06]'
        }`
      : `flex items-center gap-3 px-3 py-2 rounded-lg text-[13px] transition-colors ${
          active
            ? 'bg-[#FC4C13]/15 text-white font-semibold border-l-2 border-[#FC4C13] rounded-l-none pl-[10px]'
            : 'text-neutral-300 font-normal hover:text-white hover:bg-white/[0.05]'
        }`;

  const subNavItemClass = (active: boolean) =>
    `flex items-center gap-2.5 px-3 py-1.5 rounded-md text-[13px] transition-colors ${
      active
        ? 'text-[#FC4C13] font-semibold bg-[#FC4C13]/10'
        : 'text-neutral-400 font-normal hover:text-white hover:bg-white/[0.05]'
    }`;

  return (
    <aside
      className={`fixed inset-y-0 left-0 z-50 md:static md:translate-x-0 bg-[#1D1D1D] text-neutral-200 flex flex-col flex-shrink-0 h-screen max-h-screen border-r border-neutral-800 transition-all duration-200 ease-in-out select-none ${
        isMobileOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
      } ${compact ? 'w-16' : 'w-64'}`}
    >
      {/* Brand Header */}
      <div
        className={`relative h-16 flex items-center justify-center border-b border-neutral-800 flex-shrink-0 ${
          compact ? 'px-1.5' : 'px-4'
        }`}
      >
        {!compact ? (
          <div className="w-full flex flex-col items-center justify-center text-center overflow-hidden">
            <img
              src="/images/nekobill-logo-lg.png"
              alt="NekoBill"
              className="h-14 w-auto object-contain object-center -my-3 select-none"
            />
            <div className="text-[11px] text-neutral-400 font-medium truncate leading-tight mt-0.5">
              {isPlatformAdmin ? 'Platform SaaS Admin' : 'Monitoring & Billing'}
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Klik untuk membuka sidebar"
            className="w-full h-11 rounded-lg flex items-center justify-center hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            <img
              src="/images/nekobill-logo-sm.png"
              alt="NekoBill"
              className="w-12 h-auto object-contain select-none"
            />
          </button>
        )}

        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            title="Tutup Menu"
            className="md:hidden absolute right-2.5 p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Nav List */}
      <nav className="flex-1 px-2.5 py-4 space-y-1 overflow-y-auto min-h-0 sidebar-scrollbar">
        {isPlatformAdmin ? (
          <>
            {!compact && (
              <div className="px-3 pt-1 pb-2 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                Pusat Kontrol Platform
              </div>
            )}

            {superAdminNavItems.map((item) => {
              const active = isSuperAdminTabActive(item.key);
              const Icon = item.icon;
              return (
                <Link
                  key={item.key}
                  to={item.path}
                  title={item.label}
                  className={navItemClass(active)}
                >
                  <Icon
                    className={`h-4 w-4 flex-shrink-0 ${
                      active ? 'text-[#FC4C13]' : 'text-neutral-400'
                    }`}
                  />
                  {!compact && <span className="truncate">{item.label}</span>}
                </Link>
              );
            })}
          </>
        ) : (
          <>
            {/* Exit Impersonation Button if active */}
            {isImpersonating && (
              <div className="mb-3 pb-3 border-b border-neutral-800">
                <button
                  type="button"
                  onClick={stopImpersonation}
                  title="Kembali ke Super Admin"
                  className={
                    compact
                      ? 'h-9 w-9 mx-auto flex items-center justify-center rounded-lg bg-[#FC4C13] hover:bg-[#e0400d] text-white shadow-sm transition-colors cursor-pointer'
                      : 'w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold bg-[#FC4C13] hover:bg-[#e0400d] text-white shadow-sm transition-colors cursor-pointer'
                  }
                >
                  <Crown className="h-3.5 w-3.5 text-white flex-shrink-0" />
                  {!compact && <span>Exit Impersonasi</span>}
                </button>
              </div>
            )}

            {/* SECTION 1: MENU UTAMA */}
            {!compact && (
              <div className="px-3 pt-1 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                Menu Utama
              </div>
            )}

            {/* Dashboard */}
            <NavLink to="/" end title="Dashboard Admin" className={({ isActive }) => navItemClass(isActive)}>
              {({ isActive }) => (
                <>
                  <LayoutDashboard className={`h-4 w-4 flex-shrink-0 ${isActive ? 'text-[#FC4C13]' : 'text-neutral-400'}`} />
                  {!compact && <span>Dashboard Admin</span>}
                </>
              )}
            </NavLink>

            {/* Accordion: Data Pelanggan */}
            <div>
              {compact ? (
                <button
                  type="button"
                  title="Data Pelanggan"
                  onClick={() => navigate('/customers')}
                  className={navItemClass(isCustomerPath)}
                >
                  <Users className={`h-4 w-4 flex-shrink-0 ${isCustomerPath ? 'text-[#FC4C13]' : 'text-neutral-400'}`} />
                </button>
              ) : (
                <div>
                  <button
                    type="button"
                    onClick={() => setCustomerMenuOpen(!customerMenuOpen)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-[13px] transition-colors cursor-pointer ${
                      isCustomerPath
                        ? 'text-white font-semibold bg-white/[0.06]'
                        : 'text-neutral-300 font-normal hover:text-white hover:bg-white/[0.05]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <Users className={`h-4 w-4 flex-shrink-0 ${isCustomerPath ? 'text-[#FC4C13]' : 'text-neutral-400'}`} />
                      <span>Data Pelanggan</span>
                    </div>
                    {customerMenuOpen ? (
                      <ChevronDown className="h-3.5 w-3.5 text-neutral-400" />
                    ) : (
                      <ChevronRight className="h-3.5 w-3.5 text-neutral-400" />
                    )}
                  </button>

                  {customerMenuOpen && (
                    <div className="mt-1 pl-3 space-y-0.5 border-l border-neutral-800 ml-5">
                      <NavLink to="/customers" end className={({ isActive }) => subNavItemClass(isActive)}>
                        <span>Daftar Pelanggan</span>
                      </NavLink>

                      {canRegisterCustomer && (
                        <NavLink to="/customers/new" className={({ isActive }) => subNavItemClass(isActive)}>
                          <UserPlus className="h-3.5 w-3.5" />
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
              <NavLink to="/network" title="Jaringan (ODC / ODP)" className={({ isActive }) => navItemClass(isActive)}>
                {({ isActive }) => (
                  <>
                    <Network className={`h-4 w-4 flex-shrink-0 ${isActive ? 'text-[#FC4C13]' : 'text-neutral-400'}`} />
                    {!compact && <span>Jaringan (ODC / ODP)</span>}
                  </>
                )}
              </NavLink>
            )}

            {/* Paket Layanan - Khusus Owner & Kasir */}
            {canSeePackages && (
              <NavLink to="/packages" title="Paket Layanan" className={({ isActive }) => navItemClass(isActive)}>
                {({ isActive }) => (
                  <>
                    <Package className={`h-4 w-4 flex-shrink-0 ${isActive ? 'text-[#FC4C13]' : 'text-neutral-400'}`} />
                    {!compact && <span>Paket Layanan</span>}
                  </>
                )}
              </NavLink>
            )}

            {/* Tagihan & Invoice - Khusus Owner & Kasir */}
            {canSeeBilling && (
              <NavLink to="/billing" title="Tagihan & Invoice" className={({ isActive }) => navItemClass(isActive)}>
                {({ isActive }) => (
                  <>
                    <Receipt className={`h-4 w-4 flex-shrink-0 ${isActive ? 'text-[#FC4C13]' : 'text-neutral-400'}`} />
                    {!compact && <span>Tagihan & Invoice</span>}
                  </>
                )}
              </NavLink>
            )}

            {/* Kasir & Pembayaran (Owner/Kasir) / Setoran Tunai (Teknisi) */}
            {canSeePayments && (
              <NavLink
                to="/payments"
                title={
                  isTechnician
                    ? 'Setoran Tunai'
                    : pendingPaymentCount > 0
                    ? `Kasir & Pembayaran (${pendingPaymentCount} menunggu konfirmasi)`
                    : 'Kasir & Pembayaran'
                }
                className={({ isActive }) => navItemClass(isActive)}
              >
                {({ isActive }) => (
                  <>
                    <div className="relative flex-shrink-0">
                      <CreditCard className={`h-4 w-4 ${isActive ? 'text-[#FC4C13]' : 'text-neutral-400'}`} />
                      {compact && canVerifyPayments && pendingPaymentCount > 0 && (
                        <span className="absolute -top-1.5 -right-1.5 min-w-[14px] h-[14px] px-0.5 rounded-full bg-[#FC4C13] text-white text-[9px] font-bold flex items-center justify-center leading-none tabular-nums shadow-xs">
                          {pendingPaymentCount > 99 ? '99+' : pendingPaymentCount}
                        </span>
                      )}
                    </div>
                    {!compact && (
                      <div className="flex-1 flex items-center justify-between gap-2 min-w-0">
                        <span className="truncate">{isTechnician ? 'Setoran Tunai' : 'Kasir & Pembayaran'}</span>
                        {canVerifyPayments && pendingPaymentCount > 0 && (
                          <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#FC4C13] text-white text-[10px] font-bold flex items-center justify-center leading-none tabular-nums flex-shrink-0">
                            {pendingPaymentCount > 99 ? '99+' : pendingPaymentCount}
                          </span>
                        )}
                      </div>
                    )}
                  </>
                )}
              </NavLink>
            )}

            {/* Laporan & Rekap - Khusus Owner & Kasir */}
            {canSeeReports && (
              <NavLink to="/reports" title="Laporan & Rekap Keuangan" className={({ isActive }) => navItemClass(isActive)}>
                {({ isActive }) => (
                  <>
                    <TrendingUp className={`h-4 w-4 flex-shrink-0 ${isActive ? 'text-[#FC4C13]' : 'text-neutral-400'}`} />
                    {!compact && <span>Laporan Keuangan</span>}
                  </>
                )}
              </NavLink>
            )}

            {/* Broadcast & Pengumuman - Khusus Owner & Kasir */}
            {canSeeBilling && (
              <NavLink to="/broadcasts" title="Broadcast & Pengumuman" className={({ isActive }) => navItemClass(isActive)}>
                {({ isActive }) => (
                  <>
                    <Megaphone className={`h-4 w-4 flex-shrink-0 ${isActive ? 'text-[#FC4C13]' : 'text-neutral-400'}`} />
                    {!compact && <span>Broadcast Pengumuman</span>}
                  </>
                )}
              </NavLink>
            )}

            {/* Pusat Bantuan */}
            <div>
              {compact ? (
                <button
                  type="button"
                  title="Pusat Bantuan"
                  onClick={() => navigate('/tickets')}
                  className={navItemClass(isTicketPath)}
                >
                  <LifeBuoy className={`h-4 w-4 flex-shrink-0 ${isTicketPath ? 'text-[#FC4C13]' : 'text-neutral-400'}`} />
                </button>
              ) : isOwner ? (
                <div>
                  <button
                    type="button"
                    onClick={() => setHelpMenuOpen(!helpMenuOpen)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-[13px] transition-colors cursor-pointer ${
                      isTicketPath
                        ? 'text-white font-semibold bg-white/[0.06]'
                        : 'text-neutral-300 font-normal hover:text-white hover:bg-white/[0.05]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <LifeBuoy className={`h-4 w-4 flex-shrink-0 ${isTicketPath ? 'text-[#FC4C13]' : 'text-neutral-400'}`} />
                      <span>Pusat Bantuan</span>
                    </div>
                    {helpMenuOpen ? (
                      <ChevronDown className="h-3.5 w-3.5 text-neutral-400" />
                    ) : (
                      <ChevronRight className="h-3.5 w-3.5 text-neutral-400" />
                    )}
                  </button>

                  {helpMenuOpen && (
                    <div className="mt-1 pl-3 space-y-0.5 border-l border-neutral-800 ml-5">
                      <NavLink to="/tickets" end className={({ isActive }) => subNavItemClass(isActive)}>
                        <span>Bantuan Pelanggan</span>
                      </NavLink>
                      <NavLink to="/tickets/platform" className={({ isActive }) => subNavItemClass(isActive)}>
                        <span>Bantuan Platform</span>
                      </NavLink>
                    </div>
                  )}
                </div>
              ) : (
                <NavLink to="/tickets" className={({ isActive }) => navItemClass(isActive)}>
                  {({ isActive }) => (
                    <>
                      <LifeBuoy className={`h-4 w-4 flex-shrink-0 ${isActive ? 'text-[#FC4C13]' : 'text-neutral-400'}`} />
                      <span>Pusat Bantuan</span>
                    </>
                  )}
                </NavLink>
              )}
            </div>

            {/* SECTION 2: ADMINISTRASI SISTEM - Khusus Owner */}
            {isOwner && (
              <>
                {compact ? (
                  <div className="border-t border-neutral-800 my-2.5 mx-2" />
                ) : (
                  <div className="px-3 pt-4 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                    Administrasi Sistem
                  </div>
                )}

                <NavLink to="/settings/staff" title="Manajemen Staf" className={({ isActive }) => navItemClass(isActive)}>
                  {({ isActive }) => (
                    <>
                      <UserCog className={`h-4 w-4 flex-shrink-0 ${isActive ? 'text-[#FC4C13]' : 'text-neutral-400'}`} />
                      {!compact && <span>Manajemen Staf</span>}
                    </>
                  )}
                </NavLink>

                <NavLink to="/settings/profile" title="Profil ISP" className={({ isActive }) => navItemClass(isActive)}>
                  {({ isActive }) => (
                    <>
                      <Building2 className={`h-4 w-4 flex-shrink-0 ${isActive ? 'text-[#FC4C13]' : 'text-neutral-400'}`} />
                      {!compact && <span>Profil ISP</span>}
                    </>
                  )}
                </NavLink>

                <NavLink to="/settings/payment-methods" title="Metode Pembayaran" className={({ isActive }) => navItemClass(isActive)}>
                  {({ isActive }) => (
                    <>
                      <Wallet className={`h-4 w-4 flex-shrink-0 ${isActive ? 'text-[#FC4C13]' : 'text-neutral-400'}`} />
                      {!compact && <span>Metode Pembayaran</span>}
                    </>
                  )}
                </NavLink>

                {canSeeCycles && (
                  <NavLink to="/cycles" title="Siklus Tagihan" className={({ isActive }) => navItemClass(isActive)}>
                    {({ isActive }) => (
                      <>
                        <Settings className={`h-4 w-4 flex-shrink-0 ${isActive ? 'text-[#FC4C13]' : 'text-neutral-400'}`} />
                        {!compact && <span>Siklus Tagihan</span>}
                      </>
                    )}
                  </NavLink>
                )}

                <NavLink to="/activity-logs" title="Riwayat Aktivitas" className={({ isActive }) => navItemClass(isActive)}>
                  {({ isActive }) => (
                    <>
                      <History className={`h-4 w-4 flex-shrink-0 ${isActive ? 'text-[#FC4C13]' : 'text-neutral-400'}`} />
                      {!compact && <span>Riwayat Aktivitas</span>}
                    </>
                  )}
                </NavLink>
              </>
            )}

            {/* Shortcut Portal Pelanggan */}
            <div className="pt-2">
              <a
                href="/portal"
                target="_blank"
                rel="noopener noreferrer"
                title="Portal Pelanggan (Tab Baru)"
                className={
                  compact
                    ? 'h-9 w-9 mx-auto flex items-center justify-center rounded-lg text-neutral-400 hover:text-white hover:bg-white/[0.06] transition-colors'
                    : 'flex items-center justify-between px-3 py-2 rounded-lg text-[13px] font-medium text-neutral-300 hover:text-white hover:bg-white/[0.05] transition-colors border border-neutral-800'
                }
              >
                <div className="flex items-center gap-2.5">
                  <ExternalLink className="h-4 w-4 flex-shrink-0 text-neutral-400" />
                  {!compact && <span>Portal Pelanggan</span>}
                </div>
                {!compact && (
                  <span className="text-[10px] bg-neutral-800 text-neutral-300 px-1.5 py-0.5 rounded font-mono">
                    Tab Baru
                  </span>
                )}
              </a>
            </div>
          </>
        )}
      </nav>

      {/* Bottom User Profile & Logout */}
      {!compact ? (
        <div className="p-3 border-t border-neutral-800 bg-[#181818] flex items-center justify-between gap-2 flex-shrink-0">
          {isPlatformAdmin ? (
            <Link
              to="/superadmin?tab=profile"
              title="Kelola Profil & Akun Super Admin"
              className="flex items-center gap-2.5 overflow-hidden flex-1 min-w-0 rounded-lg -m-1 p-1 hover:bg-white/[0.05] transition-colors"
            >
              <div className="h-8 w-8 rounded-full flex items-center justify-center flex-shrink-0 bg-neutral-800 border border-neutral-700 text-neutral-200">
                <User className="h-4 w-4" />
              </div>
              <div className="overflow-hidden">
                <div className="font-semibold text-white text-[13px] truncate leading-snug">
                  {staffUser?.fullName || 'Super Administrator'}
                </div>
                <div className="mt-0.5">
                  <span className="inline-block bg-neutral-800 text-neutral-300 border border-neutral-700 text-[10px] font-medium px-1.5 py-0.2 rounded font-mono tracking-wide">
                    {getRoleLabel()}
                  </span>
                </div>
              </div>
            </Link>
          ) : (
            <div className="flex items-center gap-2.5 overflow-hidden">
              <div className="h-8 w-8 rounded-full flex items-center justify-center flex-shrink-0 bg-neutral-800 border border-neutral-700 text-neutral-200">
                <User className="h-4 w-4" />
              </div>
              <div className="overflow-hidden">
                <div className="font-semibold text-white text-[13px] truncate leading-snug">
                  {staffUser?.fullName || 'Owner'}
                </div>
                <div className="mt-0.5">
                  <span className="inline-block bg-neutral-800 text-neutral-300 border border-neutral-700 text-[10px] font-medium px-1.5 py-0.2 rounded font-mono tracking-wide">
                    {getRoleLabel()}
                  </span>
                </div>
              </div>
            </div>
          )}
          <button
            onClick={logout}
            title="Keluar / Logout"
            className="h-8 w-8 flex items-center justify-center rounded-lg text-neutral-400 hover:text-[#FC4C13] hover:bg-[#FC4C13]/15 transition-colors flex-shrink-0 cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <div className="p-2.5 border-t border-neutral-800 bg-[#181818] flex justify-center flex-shrink-0">
          <button
            onClick={logout}
            title="Keluar / Logout"
            className="h-9 w-9 flex items-center justify-center rounded-lg text-neutral-400 hover:text-[#FC4C13] hover:bg-[#FC4C13]/15 transition-colors cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      )}
    </aside>
  );
};
