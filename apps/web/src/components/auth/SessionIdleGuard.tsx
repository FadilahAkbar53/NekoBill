import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { ShieldAlert, Clock, LogOut, RefreshCw } from 'lucide-react';

const WARNING_WINDOW_MS = 60 * 1000; // 60 seconds countdown before auto-logout
const ACTIVITY_THROTTLE_MS = 5 * 1000; // Throttle localStorage writes to once per 5s
const TICK_INTERVAL_MS = 1000;

function parseJwtExpMs(token: string | null): number | null {
  if (!token) return null;
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    const payload = JSON.parse(json);
    return typeof payload.exp === 'number' ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

export const SessionIdleGuard: React.FC = () => {
  const { staffToken, staffUser, customerToken, customerUser, logout, logoutCustomer } = useAuth();
  const location = useLocation();

  const isPortalRoute = location.pathname.startsWith('/portal');
  const isPublicAuthRoute =
    location.pathname === '/login' ||
    location.pathname === '/admin/login' ||
    location.pathname === '/register-tenant';

  // Determine active session type, idle threshold, storage key, and role label
  const activeConfig = React.useMemo(() => {
    if (isPublicAuthRoute) return null;

    if (isPortalRoute && customerToken && customerUser) {
      return {
        kind: 'customer' as const,
        token: customerToken,
        storageKey: 'isp_customer_last_activity',
        idleLimitMs: 60 * 60 * 1000, // 60 minutes idle for Customers (JWT is 3d)
        roleLabel: 'Portal Pelanggan',
        idleLabel: '60 menit'
      };
    }

    if (!isPortalRoute && staffToken && staffUser) {
      const isSuperAdminSession = staffUser.role === 'SUPER_ADMIN' || !!staffUser.isImpersonated;
      if (isSuperAdminSession) {
        return {
          kind: 'staff' as const,
          token: staffToken,
          storageKey: 'isp_staff_last_activity',
          idleLimitMs: 15 * 60 * 1000, // 15 minutes idle for Super Admin (JWT is 5h)
          roleLabel: staffUser.isImpersonated ? 'Super Admin (Impersonasi)' : 'Super Administrator',
          idleLabel: '15 menit'
        };
      }

      if (staffUser.subRole === 'TECHNICIAN') {
        return {
          kind: 'staff' as const,
          token: staffToken,
          storageKey: 'isp_staff_last_activity',
          idleLimitMs: 60 * 60 * 1000, // 60 minutes idle for Technicians (JWT is 12h)
          roleLabel: 'Teknisi Lapangan',
          idleLabel: '60 menit'
        };
      }

      return {
        kind: 'staff' as const,
        token: staffToken,
        storageKey: 'isp_staff_last_activity',
        idleLimitMs: 30 * 60 * 1000, // 30 minutes idle for Owner & Kasir/Billing Admin (JWT is 12h)
        roleLabel: staffUser.role === 'OWNER' ? 'Owner / Pimpinan' : 'Kasir / Admin Billing',
        idleLabel: '30 menit'
      };
    }

    return null;
  }, [isPublicAuthRoute, isPortalRoute, customerToken, customerUser, staffToken, staffUser]);

  const [showWarning, setShowWarning] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(60);
  const lastWriteRef = useRef<number>(0);
  const showWarningRef = useRef<boolean>(false);
  const triggeredLogoutRef = useRef<boolean>(false);

  useEffect(() => {
    showWarningRef.current = showWarning;
  }, [showWarning]);

  const performLogout = useCallback(
    (reason: 'idle' | 'expired' | 'manual') => {
      if (!activeConfig || triggeredLogoutRef.current) return;
      triggeredLogoutRef.current = true;
      setShowWarning(false);
      if (activeConfig.kind === 'customer') {
        logoutCustomer(reason);
      } else {
        logout(reason);
      }
    },
    [activeConfig, logout, logoutCustomer]
  );

  const resetActivity = useCallback(
    (force = false) => {
      if (!activeConfig) return;
      const now = Date.now();
      if (!force && now - lastWriteRef.current < ACTIVITY_THROTTLE_MS) return;
      lastWriteRef.current = now;
      localStorage.setItem(activeConfig.storageKey, String(now));
      if (force) {
        setShowWarning(false);
      }
    },
    [activeConfig]
  );

  // Initialize activity timestamp & monitor activity + idle timer
  useEffect(() => {
    if (!activeConfig) {
      setShowWarning(false);
      return;
    }

    triggeredLogoutRef.current = false;

    const existingTs = Number(localStorage.getItem(activeConfig.storageKey) || '0');
    const now = Date.now();
    if (!existingTs || Number.isNaN(existingTs)) {
      localStorage.setItem(activeConfig.storageKey, String(now));
      lastWriteRef.current = now;
    }

    const tokenExpMs = parseJwtExpMs(activeConfig.token);

    const evaluateSession = () => {
      if (triggeredLogoutRef.current) return;
      const current = Date.now();

      // 1. Check hard JWT expiry
      if (tokenExpMs && current >= tokenExpMs) {
        performLogout('expired');
        return;
      }

      // 2. Check idle timeout across tabs
      const lastAct = Number(localStorage.getItem(activeConfig.storageKey) || String(current));
      const elapsed = current - lastAct;
      const remaining = activeConfig.idleLimitMs - elapsed;

      if (remaining <= 0) {
        performLogout('idle');
        return;
      }

      if (remaining <= WARNING_WINDOW_MS) {
        setShowWarning(true);
        setSecondsLeft(Math.max(1, Math.ceil(remaining / 1000)));
      } else if (showWarningRef.current) {
        setShowWarning(false);
      }
    };

    const handleUserActivity = () => {
      // Once the security warning modal is displayed, require explicit click on "Tetap Login"
      if (showWarningRef.current) return;
      resetActivity(false);
    };

    const handleStorageSync = (e: StorageEvent) => {
      if (e.key === activeConfig.storageKey) {
        evaluateSession();
      }
    };

    const events: (keyof WindowEventMap)[] = [
      'mousemove',
      'mousedown',
      'keydown',
      'scroll',
      'touchstart',
      'click'
    ];

    events.forEach((evt) => window.addEventListener(evt, handleUserActivity, { passive: true }));
    window.addEventListener('storage', handleStorageSync);
    window.addEventListener('focus', evaluateSession);
    document.addEventListener('visibilitychange', evaluateSession);

    evaluateSession();
    const interval = window.setInterval(evaluateSession, TICK_INTERVAL_MS);

    return () => {
      window.clearInterval(interval);
      events.forEach((evt) => window.removeEventListener(evt, handleUserActivity));
      window.removeEventListener('storage', handleStorageSync);
      window.removeEventListener('focus', evaluateSession);
      document.removeEventListener('visibilitychange', evaluateSession);
    };
  }, [activeConfig, performLogout, resetActivity]);

  if (!activeConfig || !showWarning) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/60 dark:bg-black/80 backdrop-blur-xs">
      <div className="bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-700 rounded-2xl shadow-2xl max-w-md w-full p-6 animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-start gap-3.5">
          <div className="h-11 w-11 rounded-xl bg-[#FC4C13]/15 border border-[#FC4C13]/30 text-[#FC4C13] flex items-center justify-center flex-shrink-0">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <div className="flex-1 min-w-0">
            <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700 mb-1.5">
              Keamanan Sesi · {activeConfig.roleLabel}
            </span>
            <h3 className="text-base font-bold text-neutral-950 dark:text-white leading-snug">
              Sesi Akan Berakhir Otomatis
            </h3>
            <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-1.5 leading-relaxed">
              Tidak ada aktivitas terdeteksi selama hampir <strong>{activeConfig.idleLabel}</strong>. Demi keamanan data, Anda akan otomatis keluar dalam:
            </p>
          </div>
        </div>

        <div className="my-5 py-3 px-4 rounded-xl bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 flex items-center justify-center gap-2.5">
          <Clock className="h-5 w-5 text-[#FC4C13] animate-pulse" />
          <span className="text-2xl font-bold font-mono tabular-nums text-neutral-950 dark:text-white">
            {secondsLeft} detik
          </span>
        </div>

        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={() => performLogout('manual')}
            className="px-4 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#262626] hover:bg-neutral-100 dark:hover:bg-[#303030] text-neutral-800 dark:text-neutral-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Keluar Sekarang</span>
          </button>
          <button
            type="button"
            onClick={() => resetActivity(true)}
            className="px-4 py-2 rounded-xl bg-[#FC4C13] hover:bg-[#e0400d] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors shadow-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Tetap Login</span>
          </button>
        </div>
      </div>
    </div>
  );
};
