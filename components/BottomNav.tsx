import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';

export const BottomNav: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const isActive = (path: string) => {
    // Exact match or sub-path match for inventory/sales/clients mainly
    if (path === '/dashboard') return location.pathname === '/dashboard';
    if (path === '/sales') return location.pathname.startsWith('/sales') && location.pathname !== '/sales/new';
    if (path === '/inventory') return location.pathname.startsWith('/inventory') && location.pathname !== '/inventory/new';
    if (path === '/clients') return location.pathname.startsWith('/clients');
    if (path === '/finance') return location.pathname.startsWith('/finance');
    return false;
  };

  const navItemClass = (active: boolean) => 
    `flex flex-col items-center justify-center w-full h-full transition-colors group ${active ? 'text-primary' : 'text-slate-400 dark:text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'}`;

  const iconClass = (active: boolean) => 
    `material-symbols-outlined group-hover:scale-110 transition-transform ${active ? 'filled' : ''}`;

  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-surface-light/95 dark:bg-surface-dark/95 backdrop-blur-lg border-t border-slate-200 dark:border-slate-800 shadow-nav pb-safe z-50">
      <div className="max-w-md mx-auto px-6 h-16 flex items-center justify-between">
        
        <button onClick={() => navigate('/dashboard')} className={navItemClass(isActive('/dashboard'))}>
          <span className={iconClass(isActive('/dashboard'))}>home</span>
          <span className="text-[10px] font-medium mt-1">Início</span>
        </button>

        <button onClick={() => navigate('/finance')} className={navItemClass(isActive('/finance'))}>
          <span className={iconClass(isActive('/finance'))}>attach_money</span>
          <span className="text-[10px] font-medium mt-1">Finanças</span>
        </button>

        {/* Floating FAB Effect within Nav - Navigate to New Sale or Scanner */}
        <div className="relative -top-5">
          <button onClick={() => navigate('/sales/new')} className="bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-full p-4 shadow-xl shadow-slate-900/20 active:scale-90 transition-transform">
            <span className="material-symbols-outlined text-2xl">qr_code_scanner</span>
          </button>
        </div>

        <button onClick={() => navigate('/inventory')} className={navItemClass(isActive('/inventory'))}>
          <span className={iconClass(isActive('/inventory'))}>inventory_2</span>
          <span className="text-[10px] font-medium mt-1">Estoque</span>
        </button>

        <button onClick={() => navigate('/clients')} className={navItemClass(isActive('/clients'))}>
          <span className={iconClass(isActive('/clients'))}>group</span>
          <span className="text-[10px] font-medium mt-1">Clientes</span>
        </button>

      </div>
    </nav>
  );
};