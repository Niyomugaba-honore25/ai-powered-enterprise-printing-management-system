import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard, Printer, Layers, ShieldAlert, Coins, FileBarChart,
  Users, Lock, LogOut, Menu, X, Cpu
} from 'lucide-react';
import api from './api';
import { AuthUser, Role } from './types';
import { usePreferences } from './context/PreferencesContext';
import { PreferencesBar } from './components/PreferencesBar';
import { NotificationBell } from './components/NotificationBell';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { PrintQueuePage } from './pages/PrintQueuePage';
import { PrintersPage } from './pages/PrintersPage';
import { AiAuditPage } from './pages/AiAuditPage';
import { CostOptimizationPage } from './pages/CostOptimizationPage';
import { ReportsPage } from './pages/ReportsPage';
import { OrgManagementPage } from './pages/OrgManagementPage';
import { SecurityControlPage } from './pages/SecurityControlPage';
import { VirtualPrinterPage } from './pages/VirtualPrinterPage';

interface NavItem {
  id: string;
  labelKey: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: Role[];
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', labelKey: 'navDashboard', icon: LayoutDashboard, roles: ['USER', 'IT_ADMIN', 'AUDITOR', 'MANAGEMENT', 'ADMIN'] },
  { id: 'queue', labelKey: 'navQueue', icon: Layers, roles: ['USER', 'IT_ADMIN', 'AUDITOR', 'MANAGEMENT', 'ADMIN'] },
  { id: 'virtual-printer', labelKey: 'navVirtualPrinter', icon: Cpu, roles: ['USER', 'IT_ADMIN', 'AUDITOR', 'MANAGEMENT', 'ADMIN'] },
  { id: 'printers', labelKey: 'navPrinters', icon: Printer, roles: ['USER', 'IT_ADMIN', 'AUDITOR', 'MANAGEMENT', 'ADMIN'] },
  { id: 'audits', labelKey: 'navAudits', icon: ShieldAlert, roles: ['AUDITOR', 'MANAGEMENT', 'ADMIN'] },
  { id: 'costs', labelKey: 'navCosts', icon: Coins, roles: ['MANAGEMENT', 'AUDITOR', 'ADMIN'] },
  { id: 'reports', labelKey: 'navReports', icon: FileBarChart, roles: ['MANAGEMENT', 'AUDITOR', 'IT_ADMIN', 'ADMIN'] },
  { id: 'org', labelKey: 'navOrg', icon: Users, roles: ['ADMIN', 'MANAGEMENT', 'AUDITOR', 'IT_ADMIN'] },
  { id: 'security', labelKey: 'navSecurity', icon: Lock, roles: ['ADMIN'] },
];

function parseStoredUser(raw: string | null): AuthUser | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<AuthUser>;
    if (!parsed || typeof parsed !== 'object') return null;
    if (!parsed.token || !parsed.username || !parsed.role) return null;
    return parsed as AuthUser;
  } catch {
    return null;
  }
}

export function App() {
  const { t } = usePreferences();
  const [user, setUser] = useState<AuthUser | null>(() => parseStoredUser(localStorage.getItem('print_audit_auth')));
  const [activeTab, setActiveTab] = useState('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handler = () => {
      localStorage.removeItem('print_audit_auth');
      setUser(null);
      setActiveTab('dashboard');
    };
    window.addEventListener('auth-expired', handler);
    return () => window.removeEventListener('auth-expired', handler);
  }, []);

  const handleLogout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Best-effort logout; local session is still cleared.
    } finally {
      localStorage.removeItem('print_audit_auth');
      setUser(null);
      setActiveTab('dashboard');
      setMobileMenuOpen(false);
    }
  };

  if (!user) {
    return <LoginPage onLogin={(u) => { setUser(u); setActiveTab('dashboard'); }} />;
  }

  const allowedNav = NAV_ITEMS.filter((item) => item.roles.includes(user.role));
  const safeActiveTab = allowedNav.some((item) => item.id === activeTab) ? activeTab : 'dashboard';

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 transition-colors duration-200">
      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-40 w-64 bg-slate-950 dark:bg-slate-900 border-r border-slate-800 text-slate-200 flex flex-col transition-transform lg:static lg:translate-x-0 ${
        mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
      }`}>
        <div className="p-5 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-cyan-600 text-white flex items-center justify-center shadow-lg shadow-indigo-600/30">
              <Printer className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-sm text-white leading-tight">{t('appName')}</div>
              <div className="text-[11px] text-slate-400">{t('appSubtitle')}</div>
            </div>
          </div>
          <button onClick={() => setMobileMenuOpen(false)} className="lg:hidden text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {allowedNav.map((item) => {
            const Icon = item.icon;
            const active = safeActiveTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => { setActiveTab(item.id); setMobileMenuOpen(false); }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${
                  active
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
                    : 'text-slate-300 hover:bg-slate-900 dark:hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{t(item.labelKey)}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800 space-y-3">
          <div className="px-3 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-800/80 border border-slate-800 dark:border-slate-700">
            <div className="text-xs font-bold text-white truncate">{user.fullName}</div>
            <div className="text-[11px] text-slate-400 truncate">{user.departmentName || 'PrintAudit Enterprise'}</div>
            <span className="inline-block mt-1.5 px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 font-mono text-[10px] font-semibold">
              ROLE: {user.role}
            </span>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-rose-600/20 hover:text-rose-300 text-slate-300 text-xs font-semibold transition border border-slate-800 dark:border-slate-700"
          >
            <LogOut className="w-3.5 h-3.5" /> {t('signOut')}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 lg:px-8 flex items-center justify-between sticky top-0 z-30 transition-colors">
          <button onClick={() => setMobileMenuOpen(true)} className="lg:hidden p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
            <Menu className="w-5 h-5" />
          </button>
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400 hidden sm:block">
            PrintAudit Enterprise • Print Tracking, Cost Control &amp; Compliance Platform
          </div>
          <div className="flex items-center gap-3">
            <NotificationBell onNavigate={setActiveTab} />
            <PreferencesBar />
            <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-semibold text-xs border border-emerald-200 dark:border-emerald-800">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              {t('securedBadge')}
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8 max-w-7xl w-full mx-auto">
          {safeActiveTab === 'dashboard' && <DashboardPage user={user} onNavigate={setActiveTab} />}
          {safeActiveTab === 'queue' && <PrintQueuePage user={user} />}
          {safeActiveTab === 'virtual-printer' && <VirtualPrinterPage user={user} />}
          {safeActiveTab === 'printers' && <PrintersPage user={user} />}
          {safeActiveTab === 'audits' && <AiAuditPage user={user} />}
          {safeActiveTab === 'costs' && <CostOptimizationPage />}
          {safeActiveTab === 'reports' && <ReportsPage user={user} />}
          {safeActiveTab === 'org' && <OrgManagementPage user={user} />}
          {safeActiveTab === 'security' && <SecurityControlPage />}
        </main>
      </div>
    </div>
  );
}

export default App;
