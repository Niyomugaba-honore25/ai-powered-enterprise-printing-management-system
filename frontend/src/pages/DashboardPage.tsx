import React, { useEffect, useState } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
  AreaChart, Area, PieChart, Pie, Cell, Legend
} from 'recharts';
import {
  FileText, Coins, AlertTriangle, Printer as PrinterIcon, Layers,
  RefreshCw, ArrowRight, ShieldAlert, Wifi, CheckCircle2, UserPlus, X
} from 'lucide-react';
import api, { formatRwf } from '../api';
import { AuthUser, Department, PrintJob, Printer, AuditAlert, Role } from '../types';
import { StatusBadge } from '../components/Badge';
import { usePreferences } from '../context/PreferencesContext';

const PIE_COLORS = ['#4f46e5', '#06b6d4'];

export const DashboardPage: React.FC<{ user: AuthUser; onNavigate: (tab: string) => void }> = ({ user, onNavigate }) => {
  const { t, theme } = usePreferences();
  const [summary, setSummary] = useState<Record<string, unknown> | null>(null);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [printers, setPrinters] = useState<Printer[]>([]);
  const [recentJobs, setRecentJobs] = useState<PrintJob[]>([]);
  const [openAlerts, setOpenAlerts] = useState<AuditAlert[]>([]);

  const [daysRange, setDaysRange] = useState<number>(30);
  const [departmentId, setDepartmentId] = useState<string>('');
  const [trendMetric, setTrendMetric] = useState<'pages' | 'cost' | 'jobs'>('pages');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Admin Quick Create Account Modal
  const [showCreateUser, setShowCreateUser] = useState(false);
  const [newFullName, setNewFullName] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('Print@2026');
  const [newRole, setNewRole] = useState<Role>('USER');
  const [newDeptId, setNewDeptId] = useState<number>(1);
  const [newQuota, setNewQuota] = useState<number>(1000);
  const [accountMsg, setAccountMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const loadAll = async (manual = false) => {
    if (manual) setRefreshing(true);
    try {
      const end = new Date();
      const start = new Date();
      start.setDate(end.getDate() - daysRange);

      const params: Record<string, string> = {
        startDate: start.toISOString().slice(0, 10),
        endDate: end.toISOString().slice(0, 10),
      };
      if (departmentId) params.departmentId = departmentId;

      const requests: Promise<unknown>[] = [
        api.get('/reports/bi-summary', { params }),
        api.get('/org/departments'),
        api.get('/printers'),
        api.get('/jobs'),
      ];
      if (user.role === 'AUDITOR' || user.role === 'ADMIN' || user.role === 'MANAGEMENT') {
        requests.push(api.get('/audits'));
      }

      const [sumRes, deptRes, prtRes, jobRes, audRes] = await Promise.all(requests) as Array<{ data: unknown }>;
      setSummary(sumRes.data as Record<string, unknown>);
      const depts = deptRes.data as Department[];
      setDepartments(depts);
      if (depts.length > 0 && newDeptId === 1) {
        setNewDeptId(depts[0].id);
      }
      setPrinters(prtRes.data as Printer[]);
      setRecentJobs((jobRes.data as PrintJob[]).slice(0, 5));
      if (audRes) {
        setOpenAlerts((audRes.data as AuditAlert[]).slice(0, 4));
      }
    } catch {
      // handled gracefully
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadAll();
    const timer = setInterval(() => loadAll(false), 10000);
    return () => clearInterval(timer);
  }, [daysRange, departmentId]);

  const handleQuickCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setAccountMsg(null);
    try {
      await api.post('/org/users', {
        fullName: newFullName,
        username: newUsername,
        email: newEmail,
        password: newPassword,
        role: newRole,
        departmentId: newDeptId,
        monthlyPageQuota: newQuota,
      });
      setAccountMsg({ ok: true, text: `Account '${newUsername}' (${newRole}) created!` });
      setNewFullName('');
      setNewUsername('');
      setNewEmail('');
      setShowCreateUser(false);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Failed to create account';
      setAccountMsg({ ok: false, text: msg });
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-slate-500">Loading real-time dashboard analytics...</div>;
  }
  if (!summary) {
    return (
      <div className="card p-8 text-center space-y-3">
        <p className="text-sm text-slate-600 dark:text-slate-300">Unable to load dashboard analytics right now.</p>
        <button
          onClick={() => loadAll(true)}
          className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
        >
          {t('refresh')}
        </button>
      </div>
    );
  }

  const dailyTrend = (summary.dailyTrend as Array<{ date: string; pages: number; cost: number; jobs: number }>) || [];
  const deptCosts = (summary.departmentCosts as Array<{ departmentName: string; actualSpent: number; monthlyBudget: number }>) || [];
  const colorVsBw = [
    { name: 'B&W', value: Number(summary.bwPages || 0) },
    { name: 'Color', value: Number(summary.colorPages || 0) },
  ];

  const onlinePrinters = printers.filter((p) => p.status === 'ONLINE').length;
  const gridStroke = theme === 'dark' ? '#1e293b' : '#e2e8f0';
  const tickColor = theme === 'dark' ? '#94a3b8' : '#64748b';

  const kpis = [
    {
      label: t('kpiTotalPages'),
      value: Number(summary.totalPages || 0).toLocaleString(),
      sub: `${summary.completedJobs || 0} completed`,
      icon: FileText,
      accent: 'from-indigo-500 to-blue-600',
      iconBg: 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400',
      target: 'queue',
    },
    {
      label: t('kpiTotalSpend'),
      value: formatRwf(summary.totalCost as number),
      sub: 'Budget tracking',
      icon: Coins,
      accent: 'from-emerald-500 to-teal-600',
      iconBg: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400',
      target: user.role === 'USER' || user.role === 'IT_ADMIN' ? 'queue' : 'costs',
    },
    {
      label: t('kpiActiveQueue'),
      value: String(summary.activeQueueJobs || 0),
      sub: `${summary.failedJobs || 0} failed`,
      icon: Layers,
      accent: 'from-cyan-500 to-sky-600',
      iconBg: 'bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400',
      target: 'queue',
    },
    {
      label: t('kpiFleetOnline'),
      value: `${onlinePrinters} / ${printers.length}`,
      sub: 'SNMP telemetry',
      icon: PrinterIcon,
      accent: 'from-violet-500 to-purple-600',
      iconBg: 'bg-violet-50 dark:bg-violet-950/60 text-violet-600 dark:text-violet-400',
      target: 'printers',
    },
    {
      label: t('kpiAnomalies'),
      value: `${summary.anomaliesDetected || 0}`,
      sub: `${summary.openAnomalies || 0} open`,
      icon: AlertTriangle,
      accent: 'from-rose-500 to-amber-500',
      iconBg: 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400',
      target: user.role === 'USER' || user.role === 'IT_ADMIN' ? 'printers' : 'audits',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Attractive Gradient Hero Banner with Latest Dashboard Showcase Image */}
      <div className="relative overflow-hidden rounded-3xl p-6 sm:p-7 text-white bg-slate-900 shadow-xl border border-indigo-500/25">
        <img
          src="/images/dashboard-hero.jpg"
          alt="Enterprise Print Operations Overview"
          className="absolute inset-0 w-full h-full object-cover opacity-30"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/95 via-indigo-950/85 to-cyan-950/75" />
        <div className="absolute top-0 left-0 right-0 h-1 flex z-10">
          <div className="flex-1 bg-cyan-400" />
          <div className="flex-1 bg-fuchsia-500" />
          <div className="flex-1 bg-amber-400" />
          <div className="flex-1 bg-emerald-400" />
        </div>
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-400/20 text-emerald-200 border border-emerald-400/30">
                ● SNMPv2c Active
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-fuchsia-400/20 text-fuchsia-200 border border-fuchsia-400/30">
                Anomaly &amp; Policy Audit
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-cyan-400/20 text-cyan-200 border border-cyan-400/30">
                Virtual Printer :9100
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {t('welcomeBack')}, {user.fullName}
            </h1>
            <p className="text-xs sm:text-sm text-indigo-100/90 max-w-2xl">{t('dashboardSub')}</p>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              {user.role === 'ADMIN' && (
                <button
                  onClick={() => setShowCreateUser(true)}
                  className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold shadow-lg shadow-emerald-600/25 flex items-center gap-1.5 transition"
                >
                  <UserPlus className="w-4 h-4" /> {t('createAccountBtn')}
                </button>
              )}
              <button
                onClick={() => onNavigate('virtual-printer')}
                className="px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white text-xs font-bold flex items-center gap-1.5 transition"
              >
                <PrinterIcon className="w-4 h-4 text-cyan-300" /> {t('navVirtualPrinter')}
              </button>
              <button
                onClick={() => onNavigate('queue')}
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-500 hover:from-cyan-600 hover:to-indigo-600 text-white text-xs font-bold shadow-lg flex items-center gap-1.5 transition"
              >
                <Layers className="w-4 h-4" /> {t('submitPrintJob')}
              </button>
            </div>
          </div>

          <div className="hidden md:block w-64 lg:w-72 shrink-0">
            <div className="rounded-2xl overflow-hidden border border-white/20 shadow-2xl bg-slate-950/60">
              <img
                src="/images/dashboard-hero.jpg"
                alt="PrintAudit Command Workstation"
                className="w-full h-36 object-cover"
              />
              <div className="px-3 py-2 bg-slate-950/80 backdrop-blur-sm flex items-center justify-between text-[11px]">
                <span className="font-semibold text-white">Fleet Operations Hub</span>
                <span className="font-mono text-emerald-400">{onlinePrinters}/{printers.length} ONLINE</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Filter Controls Bar */}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <select
          value={daysRange}
          onChange={(e) => setDaysRange(Number(e.target.value))}
          className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200"
        >
          <option value={7}>{t('last7Days')}</option>
          <option value={14}>{t('last14Days')}</option>
          <option value={30}>{t('last30Days')}</option>
        </select>

        <select
          value={departmentId}
          onChange={(e) => setDepartmentId(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200"
        >
          <option value="">{t('allDepartments')}</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>{d.name}</option>
          ))}
        </select>

        <button
          onClick={() => loadAll(true)}
          className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-indigo-500' : ''}`} />
          {t('refresh')}
        </button>
      </div>

      {accountMsg && (
        <div className={`p-3 rounded-xl border text-sm font-medium ${
          accountMsg.ok
            ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
            : 'bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
        }`}>
          {accountMsg.text}
        </div>
      )}

      {/* Interactive Click-to-Drill-Down KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <button
              key={k.label}
              type="button"
              onClick={() => onNavigate(k.target)}
              className="card text-left overflow-hidden hover:shadow-md hover:-translate-y-0.5 hover:border-indigo-400 dark:hover:border-indigo-500 transition-all group"
            >
              <div className={`h-1.5 w-full bg-gradient-to-r ${k.accent}`} />
              <div className="p-5 flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">{k.label}</p>
                  <p className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">{k.value}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 flex items-center gap-1 group-hover:text-indigo-500 transition-colors">
                    {k.sub} <ArrowRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                  </p>
                </div>
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${k.iconBg}`}>
                  <Icon className="w-5 h-5" />
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="card p-6 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">{t('dailyTrend')}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">{t('dailyTrendSub')}</p>
            </div>
            <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 text-xs font-semibold">
              {([
                { id: 'pages', label: t('pages') },
                { id: 'cost', label: `${t('estCost')} (RWF)` },
                { id: 'jobs', label: 'Jobs' },
              ] as const).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setTrendMetric(m.id)}
                  className={`px-3 py-1 rounded-lg transition ${
                    trendMetric === m.id
                      ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
          <div className="h-72">
            {dailyTrend.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center text-xs text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl p-6">
                <Layers className="w-7 h-7 text-indigo-400 mb-2" />
                <p className="font-semibold text-slate-700 dark:text-slate-300">No print volume recorded in this period yet</p>
                <p className="mt-1">Submit a print job or run a Virtual Printer test to populate live trends.</p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={dailyTrend}>
                  <defs>
                    <linearGradient id="pagesGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366f1" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: tickColor }} />
                  <YAxis tick={{ fontSize: 11, fill: tickColor }} />
                  <Tooltip />
                  <Area type="monotone" dataKey={trendMetric} stroke="#6366f1" strokeWidth={2.5} fill="url(#pagesGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="card p-6">
          <h3 className="text-base font-bold text-slate-900 dark:text-white mb-1">{t('colorVsBw')}</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">{t('colorVsBwSub')}</p>
          <div className="h-72">
            {colorVsBw[0].value === 0 && colorVsBw[1].value === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center text-xs text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl p-6">
                <PrinterIcon className="w-7 h-7 text-cyan-400 mb-2" />
                <p className="font-semibold text-slate-700 dark:text-slate-300">No page split data yet</p>
                <p className="mt-1">B&amp;W vs. Color distribution will appear once jobs are printed.</p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={colorVsBw} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={4}>
                    {colorVsBw.map((_, idx) => (
                      <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend verticalAlign="bottom" height={36} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Live Printer Fleet Cards + Recent Activity Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="card p-6 lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">{t('liveFleet')}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">{t('liveFleetSub')}</p>
            </div>
            <button onClick={() => onNavigate('printers')} className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline">
              {t('openFleet')}
            </button>
          </div>
          <div className="space-y-3">
            {printers.map((p) => (
              <div
                key={p.id}
                onClick={() => onNavigate('printers')}
                className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-indigo-400 hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer transition space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-slate-900 dark:text-white truncate">{p.name}</div>
                    <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 flex items-center gap-1">
                      <Wifi className="w-3 h-3 text-indigo-500" /> {p.ipAddress} • {p.location}
                    </div>
                  </div>
                  <StatusBadge value={p.status} />
                </div>
                <div className="grid grid-cols-2 gap-3 text-[11px]">
                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="text-slate-500 dark:text-slate-400">Toner</span>
                      <span className="font-bold">{p.tonerLevelPct}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div className={`h-full rounded-full ${p.tonerLevelPct <= 15 ? 'bg-rose-500' : 'bg-indigo-600'}`} style={{ width: `${p.tonerLevelPct}%` }} />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="text-slate-500 dark:text-slate-400">Paper</span>
                      <span className="font-bold">{p.paperLevelPct}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div className={`h-full rounded-full ${p.paperLevelPct <= 15 ? 'bg-amber-500' : 'bg-emerald-500'}`} style={{ width: `${p.paperLevelPct}%` }} />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 space-y-6">
          <div className="card p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">{t('recentJobs')}</h3>
              <button onClick={() => onNavigate('queue')} className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline">
                {t('viewFullQueue')}
              </button>
            </div>
            {recentJobs.length === 0 ? (
              <div className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                No print jobs yet. Click &ldquo;{t('submitPrintJob')}&rdquo; above to get started.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {recentJobs.map((j) => (
                  <div key={j.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 dark:text-white truncate">{j.documentName}</div>
                      <div className="text-slate-500 dark:text-slate-400 truncate">
                        {j.user.fullName} • {j.printer.name} • {j.pages * j.copies} pgs ({formatRwf(j.estimatedCost)})
                      </div>
                    </div>
                    <StatusBadge value={j.status} />
                  </div>
                ))}
              </div>
            )}
          </div>

          {(user.role === 'AUDITOR' || user.role === 'ADMIN' || user.role === 'MANAGEMENT') && (
            <div className="card p-6 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-rose-500" /> {t('aiFeed')}
                </h3>
                <button onClick={() => onNavigate('audits')} className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline">
                  {t('investigateCases')}
                </button>
              </div>
              {openAlerts.length === 0 ? (
                <div className="text-xs text-slate-500 flex items-center gap-2 py-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" /> No anomalies flagged yet.
                </div>
              ) : (
                <div className="space-y-2">
                  {openAlerts.map((a) => (
                    <div
                      key={a.id}
                      onClick={() => onNavigate('audits')}
                      className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-rose-400 cursor-pointer transition flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 dark:text-white truncate">{a.printJob.documentName}</div>
                        <div className="text-slate-500 dark:text-slate-400 truncate">
                          {a.user.fullName} • {a.triggeredRules?.split('|')[0]?.trim()}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className={`px-2 py-0.5 rounded font-bold ${
                          a.riskScore >= 70 ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800'
                        }`}>
                          {a.riskScore}/100
                        </span>
                        <StatusBadge value={a.status} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Department Budget vs Actual Bar Chart */}
      <div className="card p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">{t('deptBudgetTitle')}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">{t('deptBudgetSub')}</p>
          </div>
        </div>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={deptCosts}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
              <XAxis dataKey="departmentName" tick={{ fontSize: 11, fill: tickColor }} />
              <YAxis tick={{ fontSize: 11, fill: tickColor }} />
              <Tooltip />
              <Legend />
              <Bar dataKey="monthlyBudget" name="Monthly Budget" fill="#94a3b8" radius={[6, 6, 0, 0]} />
              <Bar dataKey="actualSpent" name="Actual Spent" fill="#6366f1" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Admin Quick Create User Account Modal */}
      {showCreateUser && user.role === 'ADMIN' && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleQuickCreateUser} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-emerald-600" /> {t('registerUser')}
              </h3>
              <button type="button" onClick={() => setShowCreateUser(false)} className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input value={newFullName} onChange={(e) => setNewFullName(e.target.value)} placeholder={t('fullName')} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm" required />
              <input value={newUsername} onChange={(e) => setNewUsername(e.target.value)} placeholder={t('username')} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm" required />
              <input type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} placeholder={t('email')} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm" required />
              <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder={t('password')} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm" required />
              <select value={newRole} onChange={(e) => setNewRole(e.target.value as Role)} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm">
                <option value="USER">USER</option>
                <option value="IT_ADMIN">IT_ADMIN</option>
                <option value="AUDITOR">AUDITOR</option>
                <option value="MANAGEMENT">MANAGEMENT</option>
                <option value="ADMIN">ADMIN</option>
              </select>
              <select value={newDeptId} onChange={(e) => setNewDeptId(Number(e.target.value))} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm">
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
              <input type="number" value={newQuota} onChange={(e) => setNewQuota(Number(e.target.value))} placeholder={t('quotaLabel')} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm sm:col-span-2" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowCreateUser(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold">
                {t('cancel')}
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">
                {t('addUserBtn')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
