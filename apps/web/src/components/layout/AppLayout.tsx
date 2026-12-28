import React, { useState, useEffect, Suspense } from 'react';
import { Outlet, Navigate, Link, useLocation } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Navbar } from './Navbar';
import { useAuth } from '../../contexts/AuthContext';
import { Eye, ArrowLeft, Megaphone, AlertTriangle, X, ChevronRight } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';

export const AppLayout: React.FC = () => {
  const { staffToken, staffUser, stopImpersonation } = useAuth();

  const isSuperAdmin = staffUser?.role === 'SUPER_ADMIN';
  const isImpersonating = !!staffUser?.isImpersonated;
  const isPlatformAdmin = isSuperAdmin && !isImpersonating;

  // Collapsible sidebar state with local storage persistence (desktop) + drawer state (mobile)
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    return localStorage.getItem('isp_sidebar_collapsed') === 'true';
  });
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState<boolean>(false);
  const location = useLocation();

  useEffect(() => {
    setIsMobileSidebarOpen(false);
  }, [location.pathname, location.search]);

  const [dismissedBannerIds, setDismissedBannerIds] = useState<string[]>(() => {
    try {
      return JSON.parse(sessionStorage.getItem('dismissed_banners') || '[]');
    } catch {
      return [];
    }
  });

  const dismissBanner = (id: string) => {
    const updated = [...dismissedBannerIds, id];
    setDismissedBannerIds(updated);
    sessionStorage.setItem('dismissed_banners', JSON.stringify(updated));
  };

  const toggleSidebar = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setIsMobileSidebarOpen((prev) => !prev);
      return;
    }
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem('isp_sidebar_collapsed', String(next));
      return next;
    });
  };

  // Fetch Platform Broadcasts for Banner
  const { data: broadcastData } = useQuery<{
    bannerAnnouncement?: {
      id: string;
      title: string;
      content: string;
      category: string;
      priority: string;
    } | null;
  }>({
    queryKey: ['tenant-platform-broadcasts'],
    queryFn: async () => {
      const res = await api.get('/tenant/broadcasts/platform');
      return res.data.data;
    },
    enabled: !isPlatformAdmin && !!staffUser?.tenant?.id,
    refetchInterval: 30000
  });

  const banner = broadcastData?.bannerAnnouncement;
  const showBanner = banner && !dismissedBannerIds.includes(banner.id);

  if (!staffToken) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="flex h-screen max-h-screen overflow-hidden bg-neutral-50 dark:bg-[#121212] text-neutral-950 dark:text-neutral-100 font-sans">
      {/* Mobile Sidebar Backdrop */}
      {isMobileSidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs md:hidden"
          onClick={() => setIsMobileSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar with desktop collapse & mobile drawer */}
      <Sidebar
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={toggleSidebar}
        isMobileOpen={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
      />

      {/* Main content wrapper */}
      <div className="flex-1 flex flex-col h-screen max-h-screen min-w-0 overflow-hidden">
        {/* Impersonation Warning Banner */}
        {staffUser?.isImpersonated && (
          <div className="bg-white dark:bg-[#1D1D1D] text-neutral-950 dark:text-white px-3 sm:px-4 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 z-40 text-xs sm:text-sm font-medium flex-shrink-0 border-b border-neutral-200 dark:border-neutral-800">
            <div className="flex items-center space-x-2 min-w-0">
              <span className="h-2 w-2 rounded-full bg-[#FC4C13] flex-shrink-0" />
              <Eye className="h-4 w-4 text-neutral-600 dark:text-neutral-400 flex-shrink-0" />
              <span className="truncate">
                <strong className="text-neutral-950 dark:text-white">Mode Impersonasi:</strong>{' '}
                <strong className="text-neutral-950 dark:text-white">{staffUser.tenant?.name || 'ISP'}</strong> (
                <span className="font-mono text-neutral-800 dark:text-neutral-300">{staffUser.tenant?.code}</span>)
              </span>
            </div>
            <button
              onClick={stopImpersonation}
              className="self-start sm:self-auto bg-neutral-100 dark:bg-white/10 hover:bg-[#FC4C13] text-neutral-950 dark:text-white hover:text-white px-3 py-1 rounded-lg font-medium text-xs transition-colors flex items-center gap-1.5 border border-neutral-200 dark:border-white/15 cursor-pointer flex-shrink-0"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Kembali ke Super Admin</span>
            </button>
          </div>
        )}

        {/* Persistent Platform Announcement Top Banner (Maintenance, Urgent, Critical) */}
        {showBanner && (
          <div
            className={`px-4 py-2 flex items-center justify-between z-35 text-xs sm:text-sm font-medium flex-shrink-0 border-b ${
              banner.category === 'MAINTENANCE'
                ? 'bg-amber-50 dark:bg-amber-950/70 text-amber-900 dark:text-amber-200 border-amber-200 dark:border-amber-800/60'
                : banner.priority === 'URGENT' || banner.category === 'CRITICAL'
                ? 'bg-rose-50 dark:bg-rose-950/70 text-rose-900 dark:text-rose-200 border-rose-200 dark:border-rose-800/60'
                : 'bg-white dark:bg-[#1D1D1D] text-neutral-950 dark:text-neutral-100 border-neutral-200 dark:border-neutral-800'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0 pr-3">
              <span className="flex-shrink-0">
                {banner.category === 'MAINTENANCE' || banner.priority === 'URGENT' ? (
                  <AlertTriangle className="h-4 w-4" />
                ) : (
                  <Megaphone className="h-4 w-4" />
                )}
              </span>
              <div className="truncate">
                <span className="font-semibold tracking-tight">[{banner.category}] {banner.title}: </span>
                <span className="opacity-90">{banner.content.slice(0, 120)}...</span>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <Link
                to="/broadcasts"
                className="px-2.5 py-1 rounded-lg text-xs font-medium transition flex items-center gap-1 border border-white/15 bg-white/10 hover:bg-white/20 text-neutral-950 dark:text-white cursor-pointer"
              >
                <span>Rincian</span>
                <ChevronRight className="h-3 w-3" />
              </Link>
              <button
                type="button"
                onClick={() => dismissBanner(banner.id)}
                title="Tutup banner ini"
                className="p-1 rounded-lg opacity-75 hover:opacity-100 transition cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        <Navbar onToggleSidebar={toggleSidebar} isSidebarCollapsed={isSidebarCollapsed} />
        {/* Fluid and wide container - eliminates whitespace on zoom out with smooth independent scrolling */}
        <main className="flex-1 overflow-y-auto overflow-x-hidden p-3.5 sm:p-5 md:p-6 lg:p-8 w-full max-w-[1800px] mx-auto transition-all duration-300">
          <Suspense
            fallback={
              <div className="min-h-[50vh] flex flex-col items-center justify-center text-neutral-500 dark:text-neutral-400 gap-2.5">
                <div className="h-8 w-8 rounded-full border-3 border-neutral-200 dark:border-neutral-800 border-t-[#FC4C13] animate-spin" />
                <span className="text-xs font-medium">Memuat modul...</span>
              </div>
            }
          >
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
};
