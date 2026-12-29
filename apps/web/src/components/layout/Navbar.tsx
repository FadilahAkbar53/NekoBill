import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { Link, useNavigate } from 'react-router-dom';
import {
  LogOut,
  User,
  PanelLeft,
  Bell,
  Megaphone,
  CheckCheck,
  AlertTriangle,
  Info,
  Sparkles,
  ExternalLink,
  X,
  Sun,
  Moon,
  CreditCard,
  Receipt,
  LifeBuoy,
  Building2,
  ChevronRight,
  UserPlus
} from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';

export interface PlatformAnnouncement {
  id: string;
  title: string;
  content: string;
  category: 'INFO' | 'MAINTENANCE' | 'UPDATE' | 'WARNING' | 'CRITICAL';
  priority: 'NORMAL' | 'HIGH' | 'URGENT';
  displayMode: 'NORMAL' | 'BANNER' | 'POPUP';
  createdAt: string;
  isRead: boolean;
}

export interface AppNotificationItem {
  id: string;
  category: string;
  type: string;
  title: string;
  message: string;
  createdAt: string;
  isRead: boolean;
  priority: 'NORMAL' | 'HIGH' | 'URGENT';
  link?: string;
  actionRequired?: boolean;
  meta?: Record<string, any>;
}

interface NavbarProps {
  onToggleSidebar?: () => void;
  isSidebarCollapsed?: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({ onToggleSidebar, isSidebarCollapsed }) => {
  const { staffUser, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const isSuperAdmin = staffUser?.role === 'SUPER_ADMIN';
  const isImpersonating = !!staffUser?.isImpersonated;
  const isPlatformAdmin = isSuperAdmin && !isImpersonating;

  // Bell Dropdown State
  const [isBellOpen, setIsBellOpen] = useState(false);
  const [notifCategoryFilter, setNotifCategoryFilter] = useState<string>('ALL');
  const [selectedAnnouncement, setSelectedAnnouncement] = useState<PlatformAnnouncement | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  type NotifQueryPayload = {
    items: AppNotificationItem[];
    unreadCount: number;
    counts?: Record<string, number>;
  };

  const notificationsEndpoint = isPlatformAdmin ? '/superadmin/notifications' : '/tenant/notifications';
  const enabledNotifications = isPlatformAdmin ? !!staffUser?.id : !!staffUser?.tenant?.id;
  const notifQueryKey = ['app-notifications', isPlatformAdmin ? 'superadmin' : staffUser?.tenant?.id, staffUser?.id] as const;

  const { data: notifData } = useQuery<NotifQueryPayload>({
    queryKey: notifQueryKey,
    queryFn: async () => {
      const res = await api.get(notificationsEndpoint);
      return res.data.data;
    },
    enabled: enabledNotifications,
    refetchInterval: 15000 // Poll every 15s for near real-time payment & operational notifications
  });

  const notifications = notifData?.items || [];
  const unreadCount = notifData?.unreadCount || 0;
  const categoryCounts = notifData?.counts || {};

  const filteredNotifications = useMemo(() => {
    if (notifCategoryFilter === 'ALL') return notifications;
    return notifications.filter((n) => n.category === notifCategoryFilter);
  }, [notifications, notifCategoryFilter]);

  const markReadMutation = useMutation({
    mutationFn: async (id: string) => {
      const url = isPlatformAdmin ? '/superadmin/notifications/read' : '/tenant/notifications/read';
      return (await api.post(url, { id })).data;
    },
    onMutate: async (id: string) => {
      await queryClient.cancelQueries({ queryKey: notifQueryKey });
      const prev = queryClient.getQueryData<NotifQueryPayload>(notifQueryKey);
      if (prev) {
        const nextItems = prev.items.map((item) =>
          item.id === id ? { ...item, isRead: true } : item
        );
        const nextCounts: Record<string, number> = {};
        if (prev.counts) {
          for (const key of Object.keys(prev.counts)) {
            if (key === 'ALL') continue;
            nextCounts[key] = nextItems.filter((i) => i.category === key && !i.isRead).length;
          }
        }
        const nextUnread = nextItems.filter((i) => !i.isRead).length;
        nextCounts.ALL = nextUnread;
        queryClient.setQueryData<NotifQueryPayload>(notifQueryKey, {
          ...prev,
          items: nextItems,
          unreadCount: nextUnread,
          counts: nextCounts
        });
      }
      return { prev };
    },
    onError: (_err, _id, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(notifQueryKey, ctx.prev);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['app-notifications'] });
      queryClient.invalidateQueries({ queryKey: ['tenant-platform-broadcasts'] });
    }
  });

  const markAllReadMutation = useMutation({
    mutationFn: async () => {
      const url = isPlatformAdmin
        ? '/superadmin/notifications/read-all'
        : '/tenant/notifications/read-all';
      return (await api.post(url)).data;
    },
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: notifQueryKey });
      const prev = queryClient.getQueryData<NotifQueryPayload>(notifQueryKey);
      if (prev) {
        const zeroCounts: Record<string, number> = { ALL: 0 };
        if (prev.counts) {
          for (const key of Object.keys(prev.counts)) {
            zeroCounts[key] = 0;
          }
        }
        queryClient.setQueryData<NotifQueryPayload>(notifQueryKey, {
          ...prev,
          items: prev.items.map((item) => ({ ...item, isRead: true })),
          unreadCount: 0,
          counts: zeroCounts
        });
      }
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(notifQueryKey, ctx.prev);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['app-notifications'] });
      queryClient.invalidateQueries({ queryKey: ['tenant-platform-broadcasts'] });
    }
  });

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsBellOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleOpenNotification = (item: AppNotificationItem) => {
    setIsBellOpen(false);
    if (!item.isRead) {
      markReadMutation.mutate(item.id);
    }
    if (item.type === 'PLATFORM_ANNOUNCEMENT' && item.meta?.announcement) {
      setSelectedAnnouncement(item.meta.announcement);
      return;
    }
    if (item.link) {
      navigate(item.link);
    }
  };

  const getNotificationIcon = (item: AppNotificationItem) => {
    switch (item.type) {
      case 'CUSTOMER_PAYMENT_PROOF':
      case 'CUSTOMER_PAYMENT_RECEIVED':
      case 'SAAS_PAYMENT_PROOF':
        return <CreditCard className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />;
      case 'SAAS_PAYMENT_CONFIRMED':
        return <CheckCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />;
      case 'SAAS_INVOICE_DUE':
      case 'SAAS_INVOICE_OVERDUE':
      case 'SAAS_OVERDUE':
      case 'CUSTOMER_OVERDUE':
        return <Receipt className="h-4 w-4 text-rose-600 dark:text-rose-400" />;
      case 'CUSTOMER_TICKET':
      case 'PLATFORM_TICKET':
      case 'PLATFORM_TICKET_REPLY':
        return <LifeBuoy className="h-4 w-4 text-sky-600 dark:text-sky-400" />;
      case 'NEW_ISP_TENANT':
      case 'TENANT_QUOTA_WARNING':
        return <Building2 className="h-4 w-4 text-amber-600 dark:text-amber-400" />;
      case 'NEW_CUSTOMER_BY_TECH':
        return <UserPlus className="h-4 w-4 text-amber-600 dark:text-amber-400" />;
      case 'AUTO_BILLING_RUN':
        return <Sparkles className="h-4 w-4 text-[#FC4C13]" />;
      case 'PLATFORM_ANNOUNCEMENT': {
        const cat = item.meta?.announcement?.category || 'INFO';
        if (cat === 'CRITICAL' || cat === 'WARNING') {
          return <AlertTriangle className="h-4 w-4 text-rose-500" />;
        }
        if (cat === 'MAINTENANCE') {
          return <AlertTriangle className="h-4 w-4 text-amber-500" />;
        }
        return <Megaphone className="h-4 w-4 text-[#FC4C13]" />;
      }
      default:
        return <Info className="h-4 w-4 text-sky-500" />;
    }
  };

  const formatRelativeTime = (isoDate: string) => {
    const date = new Date(isoDate);
    if (isNaN(date.getTime())) return '';
    const diffMs = Date.now() - date.getTime();
    const diffMin = Math.floor(diffMs / 60000);
    if (diffMin < 1) return 'Baru saja';
    if (diffMin < 60) return `${diffMin} mnt lalu`;
    const diffHour = Math.floor(diffMin / 60);
    if (diffHour < 24) return `${diffHour} jam lalu`;
    return date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
  };

  const filterTabs = isPlatformAdmin
    ? [
      { key: 'ALL', label: 'Semua', count: categoryCounts.ALL ?? unreadCount },
      { key: 'SAAS_PAYMENT', label: 'Pembayaran SaaS', count: categoryCounts.SAAS_PAYMENT ?? 0 },
      { key: 'PARTNER_TICKET', label: 'Mitra & Tiket', count: categoryCounts.PARTNER_TICKET ?? 0 }
    ]
    : [
      { key: 'ALL', label: 'Semua', count: categoryCounts.ALL ?? unreadCount },
      { key: 'PAYMENT', label: 'Pembayaran', count: categoryCounts.PAYMENT ?? 0 },
      { key: 'OPERATIONAL', label: 'Operasional', count: categoryCounts.OPERATIONAL ?? 0 },
      { key: 'ANNOUNCEMENT', label: 'Pengumuman', count: categoryCounts.ANNOUNCEMENT ?? 0 }
    ];

  return (
    <header className="h-16 bg-white dark:bg-[#1D1D1D] border-b border-neutral-200 dark:border-neutral-800 px-3 sm:px-4 md:px-6 flex items-center justify-between gap-2 sticky top-0 z-30">
      <div className="flex items-center gap-2.5 sm:gap-3 md:gap-4 min-w-0">
        {/* Sidebar Toggle Button */}
        <button
          type="button"
          onClick={onToggleSidebar}
          title={isSidebarCollapsed ? 'Buka Sidebar Menu' : 'Perkecil Sidebar Menu'}
          className="h-9 w-9 flex items-center justify-center rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#161616] hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-800 dark:text-neutral-300 hover:text-neutral-950 dark:hover:text-white transition-colors focus:outline-none cursor-pointer flex-shrink-0"
        >
          <PanelLeft className="h-4 w-4" />
        </button>

        {/* Active Header Title / ISP Profile */}
        {isPlatformAdmin ? (
          <Link
            to="/superadmin"
            title="Pusat Kontrol SaaS Super Admin"
            className="flex items-center gap-2.5 py-1 rounded-lg transition-colors group min-w-0"
          >
            <span className="sm:hidden text-xs font-semibold text-neutral-950 dark:text-white truncate max-w-[115px]">
              Super Admin
            </span>
            <div className="hidden sm:block min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="font-semibold text-neutral-950 dark:text-white text-sm md:text-base leading-tight group-hover:text-[#FC4C13] dark:group-hover:text-neutral-200 transition-colors truncate">
                  Pusat Kontrol Super Admin
                </h1>
              </div>
              <p className="text-xs text-neutral-600 dark:text-neutral-400 truncate">
                Kelola Mitra ISP, Lisensi &amp; Infrastruktur Engine
              </p>
            </div>
          </Link>
        ) : (
          <Link
            to="/settings/profile"
            title="Klik untuk membuka Profil ISP"
            className="flex items-center gap-2.5 py-1 rounded-lg transition-colors group min-w-0"
          >
            <span className="sm:hidden text-xs font-semibold text-neutral-950 dark:text-white truncate max-w-[125px]">
              {staffUser?.tenant?.name || 'NekoBill'}
            </span>
            <div className="hidden sm:block min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="font-semibold text-neutral-950 dark:text-white text-sm md:text-base leading-tight group-hover:text-[#FC4C13] dark:group-hover:text-neutral-200 transition-colors truncate max-w-xs md:max-w-md">
                  {staffUser?.tenant?.name || 'Sistem Billing ISP FTTH'}
                </h1>
                {staffUser?.tenant?.code && (
                  <span className="bg-neutral-100 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-300 text-[11px] px-2 py-0.5 rounded font-mono font-medium flex-shrink-0 border border-neutral-200 dark:border-neutral-700">
                    {staffUser.tenant.code}
                  </span>
                )}
              </div>
              <p className="text-xs text-neutral-600 dark:text-neutral-400">
                Paket SaaS: <span className="font-semibold text-neutral-900 dark:text-neutral-200">{staffUser?.tenant?.planTier || 'PRO'}</span> ·{' '}
                <span className="text-neutral-800 dark:text-neutral-300 group-hover:text-[#FC4C13] group-hover:underline">Kelola Profil &rarr;</span>
              </p>
            </div>
          </Link>
        )}
      </div>

      {/* User profile & actions */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 md:gap-3.5 flex-shrink-0">
        {/* Theme Mode Toggle (Light / Dark) */}
        <div
          role="group"
          aria-label="Pilih mode tema"
          className="inline-flex items-center p-0.5 rounded-lg bg-neutral-100 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700"
        >
          <button
            type="button"
            onClick={() => setTheme('light')}
            title="Mode Terang (Light Mode)"
            className={`inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${theme === 'light'
              ? 'bg-white text-neutral-950 shadow-xs border border-neutral-200'
              : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
              }`}
          >
            <Sun className={`h-3.5 w-3.5 ${theme === 'light' ? 'text-[#FC4C13]' : ''}`} />
            <span className="hidden sm:inline">Terang</span>
          </button>
          <button
            type="button"
            onClick={() => setTheme('dark')}
            title="Mode Gelap (Dark Mode)"
            className={`inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${theme === 'dark'
              ? 'bg-[#FC4C13] text-white shadow-xs'
              : 'text-neutral-600 hover:text-neutral-950'
              }`}
          >
            <Moon className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Gelap</span>
          </button>
        </div>

        {/* Impersonation active badge */}
        {isImpersonating && (
          <div className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 text-xs font-medium border border-amber-200 dark:border-amber-500/30">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
            <span>Mode Impersonasi</span>
          </div>
        )}

        {/* UNIFIED NOTIFICATION BELL (Available for Tenant Staff AND SuperAdmin) */}
        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            onClick={() => {
              const next = !isBellOpen;
              setIsBellOpen(next);
              if (next) {
                queryClient.invalidateQueries({ queryKey: ['app-notifications'] });
              }
            }}
            title="Pusat Notifikasi Pembayaran & Aktivitas"
            className={`relative h-9 w-9 flex items-center justify-center rounded-lg border transition-colors cursor-pointer ${unreadCount > 0
              ? 'bg-[#FC4C13]/15 text-[#FC4C13] border-[#FC4C13]/40 hover:bg-[#FC4C13]/25'
              : 'bg-neutral-50 dark:bg-[#161616] text-neutral-800 dark:text-neutral-300 border-neutral-200 dark:border-neutral-700 hover:text-neutral-950 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800'
              }`}
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full bg-[#FC4C13] text-[10px] font-bold text-white ring-2 ring-white dark:ring-[#1D1D1D]">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {/* Dropdown Popover */}
          {isBellOpen && (
            <div className="fixed sm:absolute left-3 right-3 sm:left-auto sm:right-0 top-[4.25rem] sm:top-auto sm:mt-2.5 sm:w-[440px] bg-white dark:bg-[#1D1D1D] rounded-xl shadow-2xl border border-neutral-200 dark:border-neutral-700 z-50 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-150">
              {/* Header */}
              <div className="px-4 py-3 bg-neutral-50 dark:bg-[#141414] text-neutral-950 dark:text-white flex items-center justify-between gap-3 border-b border-neutral-200 dark:border-neutral-800">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Bell className="h-4 w-4 text-[#FC4C13] flex-shrink-0" />
                  <div className="flex items-center gap-2 min-w-0">
                    <h4 className="font-semibold text-xs sm:text-sm text-neutral-950 dark:text-white tracking-tight whitespace-nowrap">
                      Notifikasi
                    </h4>
                    {unreadCount > 0 && (
                      <span className="bg-[#FC4C13] text-white text-[10px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap leading-tight flex-shrink-0">
                        {unreadCount} Baru
                      </span>
                    )}
                  </div>
                </div>

                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={() => markAllReadMutation.mutate()}
                    disabled={markAllReadMutation.isPending}
                    className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-[#1D1D1D] hover:bg-neutral-100 dark:hover:bg-[#262626] text-neutral-900 dark:text-neutral-200 text-[11px] font-medium transition flex-shrink-0 cursor-pointer whitespace-nowrap border border-neutral-200 dark:border-neutral-700"
                    title="Tandai semua notifikasi sudah dibaca"
                  >
                    <CheckCheck className="h-3.5 w-3.5 text-[#FC4C13] flex-shrink-0" />
                    <span className="whitespace-nowrap">Tandai Dibaca</span>
                  </button>
                )}
              </div>

              {/* Category Filter Strip */}
              <div className="px-3 py-2 bg-neutral-50/60 dark:bg-[#181818] border-b border-neutral-200 dark:border-neutral-800 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {filterTabs.map((tab) => {
                  const active = notifCategoryFilter === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setNotifCategoryFilter(tab.key)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${active
                        ? 'bg-[#FC4C13] text-white'
                        : 'bg-white dark:bg-[#222222] text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-[#2A2A2A]'
                        }`}
                    >
                      <span>{tab.label}</span>
                      <span
                        className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold tabular-nums ${active
                          ? 'bg-white/25 text-white'
                          : tab.count > 0
                            ? 'bg-[#FC4C13]/15 text-[#FC4C13]'
                            : 'bg-neutral-100 dark:bg-[#303030] text-neutral-500 dark:text-neutral-400'
                          }`}
                      >
                        {tab.count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Notifications List */}
              <div className="max-h-96 overflow-y-auto divide-y divide-neutral-200 dark:divide-neutral-800">
                {filteredNotifications.length === 0 ? (
                  <div className="p-8 text-center text-neutral-600 dark:text-neutral-400 text-xs">
                    <Bell className="h-8 w-8 mx-auto text-neutral-300 dark:text-neutral-600 mb-2" />
                    Belum ada notifikasi pada kategori ini.
                  </div>
                ) : (
                  filteredNotifications.slice(0, 15).map((item) => (
                    <div
                      key={item.id}
                      onClick={() => handleOpenNotification(item)}
                      className={`p-3.5 hover:bg-neutral-100 dark:hover:bg-white/[0.04] transition cursor-pointer flex items-start gap-3 ${!item.isRead ? 'bg-[#FC4C13]/[0.05] dark:bg-[#FC4C13]/[0.08]' : ''
                        }`}
                    >
                      <div className="h-8 w-8 rounded-lg bg-neutral-100 dark:bg-[#262626] border border-neutral-200 dark:border-neutral-700 flex items-center justify-center flex-shrink-0 mt-0.5">
                        {getNotificationIcon(item)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-semibold text-xs text-neutral-950 dark:text-white leading-snug">
                            {item.title}
                          </span>
                          <div className="flex items-center gap-1.5 flex-shrink-0 mt-0.5">
                            {!item.isRead && (
                              <span
                                className="h-2 w-2 rounded-full bg-[#FC4C13] flex-shrink-0"
                                title="Belum dibaca"
                              />
                            )}
                          </div>
                        </div>
                        <p className="text-[11px] text-neutral-700 dark:text-neutral-300 line-clamp-2 leading-relaxed mt-0.5">
                          {item.message}
                        </p>
                        <div className="flex items-center justify-between gap-2 mt-1.5 text-[10px] text-neutral-500 dark:text-neutral-400 font-medium">
                          <div className="flex items-center gap-1.5">
                            <span>{formatRelativeTime(item.createdAt)}</span>
                            {item.actionRequired && (
                              <>
                                <span>•</span>
                                <span className="text-[#FC4C13] font-semibold">Perlu Tindak Lanjut</span>
                              </>
                            )}
                          </div>
                          {item.link && (
                            <span className="inline-flex items-center text-neutral-500 dark:text-neutral-400">
                              <ChevronRight className="h-3 w-3" />
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Footer */}
              <div className="p-2.5 bg-neutral-50 dark:bg-[#141414] border-t border-neutral-200 dark:border-neutral-800 flex items-center justify-between px-4 text-xs">
                {isPlatformAdmin ? (
                  <Link
                    to="/superadmin?tab=invoices"
                    onClick={() => setIsBellOpen(false)}
                    className="text-xs font-semibold text-[#FC4C13] hover:underline flex items-center gap-1.5 mx-auto"
                  >
                    <span>Buka Verifikasi Pembayaran SaaS</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                ) : (
                  <Link
                    to="/payments"
                    onClick={() => setIsBellOpen(false)}
                    className="text-xs font-semibold text-[#FC4C13] hover:underline flex items-center gap-1.5 mx-auto"
                  >
                    <span>Buka Kasir &amp; Antrean Pembayaran</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                )}
              </div>
            </div>
          )}
        </div>

        {isPlatformAdmin ? (
          <Link
            to="/superadmin?tab=profile"
            title="Kelola Profil, Email & Kata Sandi"
            className="flex items-center gap-2.5 text-right rounded-lg px-2 py-1 -my-1 hover:bg-neutral-100 dark:hover:bg-neutral-800/70 transition-colors"
          >
            <div className="hidden md:block">
              <p className="text-sm font-semibold text-neutral-950 dark:text-white leading-tight">
                {staffUser?.fullName || 'Super Administrator'}
              </p>
              <div className="text-xs text-neutral-600 dark:text-neutral-400">
                <span>Super Admin Platform</span>
              </div>
            </div>
            <div className="h-8 w-8 rounded-full flex items-center justify-center flex-shrink-0 bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-900 dark:text-neutral-200">
              <User className="h-4 w-4" />
            </div>
          </Link>
        ) : (
          <div className="flex items-center gap-2.5 text-right">
            <div className="hidden md:block">
              <p className="text-sm font-semibold text-neutral-950 dark:text-white leading-tight">
                {staffUser?.fullName || 'Staff'}
              </p>
              <div className="text-xs text-neutral-600 dark:text-neutral-400">
                {isImpersonating ? (
                  <span className="text-amber-800 dark:text-amber-300 font-medium">Impersonasi ({staffUser?.tenant?.code})</span>
                ) : (
                  <span>{staffUser?.role === 'OWNER' ? 'Owner / Pimpinan' : staffUser?.subRole || 'Staf'}</span>
                )}
              </div>
            </div>
            <div className="h-8 w-8 rounded-full flex items-center justify-center flex-shrink-0 bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-900 dark:text-neutral-200">
              <User className="h-4 w-4" />
            </div>
          </div>
        )}

        <button
          onClick={logout}
          title="Keluar"
          className="p-2 text-neutral-600 dark:text-neutral-400 hover:text-[#FC4C13] hover:bg-[#FC4C13]/15 rounded-lg transition-colors cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </div>

      {/* MODAL: DETAIL PENGUMUMAN PLATFORM SAAS */}
      {selectedAnnouncement && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 dark:bg-black/75 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white dark:bg-[#1D1D1D] rounded-xl shadow-2xl max-w-lg w-full p-6 border border-neutral-200 dark:border-neutral-700 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-start justify-between pb-3 border-b border-neutral-200 dark:border-neutral-800">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-200 border border-neutral-200 dark:border-neutral-700">
                    {selectedAnnouncement.category}
                  </span>
                  {selectedAnnouncement.priority === 'URGENT' && (
                    <span className="text-[11px] font-bold uppercase px-2 py-0.5 rounded bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-500/40">
                      URGENT
                    </span>
                  )}
                </div>
                <h3 className="text-base font-bold text-neutral-950 dark:text-white mt-2">
                  {selectedAnnouncement.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAnnouncement(null)}
                className="p-1.5 text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white rounded-lg cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="my-4 max-h-96 overflow-y-auto">
              <div className="text-xs sm:text-sm text-neutral-900 dark:text-neutral-200 whitespace-pre-line leading-relaxed bg-neutral-50 dark:bg-[#141414] p-4 rounded-lg border border-neutral-200 dark:border-neutral-800 font-sans">
                {selectedAnnouncement.content}
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-neutral-200 dark:border-neutral-800 text-xs text-neutral-600 dark:text-neutral-400">
              <span>
                Dipublikasikan:{' '}
                {new Date(selectedAnnouncement.createdAt).toLocaleDateString('id-ID', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric'
                })}
              </span>
              <button
                type="button"
                onClick={() => setSelectedAnnouncement(null)}
                className="px-4 py-1.5 bg-[#FC4C13] hover:bg-[#e0400d] text-white rounded-lg font-medium text-xs cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
