import React, { useState } from 'react';
import { Outlet, Navigate } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Navbar } from './Navbar';
import { useAuth } from '../../contexts/AuthContext';

export const AppLayout: React.FC = () => {
  const { staffToken } = useAuth();

  // Collapsible sidebar state with local storage persistence
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    return localStorage.getItem('isp_sidebar_collapsed') === 'true';
  });

  const toggleSidebar = () => {
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem('isp_sidebar_collapsed', String(next));
      return next;
    });
  };

  if (!staffToken) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="flex h-screen max-h-screen overflow-hidden bg-slate-50 font-sans">
      {/* Sidebar with collapse toggle */}
      <Sidebar isCollapsed={isSidebarCollapsed} onToggleCollapse={toggleSidebar} />

      {/* Main content wrapper */}
      <div className="flex-1 flex flex-col h-screen max-h-screen min-w-0 overflow-hidden">
        <Navbar onToggleSidebar={toggleSidebar} isSidebarCollapsed={isSidebarCollapsed} />
        {/* Fluid and wide container - eliminates whitespace on zoom out with smooth independent scrolling */}
        <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8 w-full max-w-[1800px] mx-auto transition-all duration-300">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
