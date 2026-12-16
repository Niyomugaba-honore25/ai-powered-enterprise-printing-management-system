import React, { useEffect, useState } from 'react';
import {
  ShieldCheck, Printer, Lock, UserCheck, KeyRound, AlertCircle,
  Layers, Activity, ShieldAlert, Coins, ChevronLeft, ChevronRight,
  Eye, EyeOff, CheckCircle2, Info
} from 'lucide-react';
import api from '../api';
import { AuthUser } from '../types';
import { usePreferences } from '../context/PreferencesContext';
import { PreferencesBar } from '../components/PreferencesBar';

interface Props {
  onLogin: (user: AuthUser) => void;
}

const PROJECT_SLIDES = [
  {
    id: 'queue',
    badgeKey: 'slide1Badge',
    titleKey: 'slide1Title',
    descKey: 'slide1Desc',
    highlights: ['Priority Scheduling', 'AES-256 Encrypted Previews', 'Full Job Status Log'],
    gradient: 'from-cyan-600 via-blue-700 to-indigo-950',
    accentRing: 'bg-cyan-400/20 text-cyan-100 border-cyan-300/30',
    swatchColor: 'bg-cyan-400',
    cmykLabel: 'C — CYAN QUEUE',
    image: '/images/slide-printer-2.jpg',
    imageAlt: 'Smart Network Printer & Queue Workflow',
    icon: Layers,
  },
  {
    id: 'monitoring',
    badgeKey: 'slide2Badge',
    titleKey: 'slide2Title',
    descKey: 'slide2Desc',
    highlights: ['Live Toner & Paper Gauges', 'Offline & Jam Detection', 'SNMPv2c Telemetry Logs'],
    gradient: 'from-emerald-600 via-teal-700 to-slate-950',
    accentRing: 'bg-emerald-400/20 text-emerald-100 border-emerald-300/30',
    swatchColor: 'bg-emerald-400',
    cmykLabel: 'G — FLEET TELEMETRY',
    image: '/images/slide-printer-1.jpg',
    imageAlt: 'Enterprise Printer Fleet & Scanning Station',
    icon: Activity,
  },
  {
    id: 'audit',
    badgeKey: 'slide3Badge',
    titleKey: 'slide3Title',
    descKey: 'slide3Desc',
    highlights: ['0–100 Risk Scoring', 'Policy Rule Alerts', 'Auditor Case Workflow'],
    gradient: 'from-fuchsia-600 via-rose-700 to-slate-950',
    accentRing: 'bg-rose-400/20 text-rose-100 border-rose-300/30',
    swatchColor: 'bg-fuchsia-400',
    cmykLabel: 'M — MAGENTA AUDIT',
    image: '/images/dashboard-hero.jpg',
    imageAlt: 'PrintAudit Analytics & Compliance Console',
    icon: ShieldAlert,
  },
  {
    id: 'cost',
    badgeKey: 'slide4Badge',
    titleKey: 'slide4Title',
    descKey: 'slide4Desc',
    highlights: ['Budget vs. Actual Alerts', 'Duplex & B&W Savings Tips', '1-Click PDF & Excel'],
    gradient: 'from-amber-500 via-orange-600 to-slate-950',
    accentRing: 'bg-amber-300/20 text-amber-100 border-amber-300/30',
    swatchColor: 'bg-amber-400',
    cmykLabel: 'Y — YELLOW COST BI',
    image: '/images/slide-printer-2.jpg',
    imageAlt: 'Department Cost Control & Reporting',
    icon: Coins,
  },
  {
    id: 'security',
    badgeKey: 'slide5Badge',
    titleKey: 'slide5Title',
    descKey: 'slide5Desc',
    highlights: ['Admin-Provisioned Users', '5-Role RBAC Matrix', 'Session & Audit Trail'],
    gradient: 'from-indigo-600 via-violet-800 to-slate-950',
    accentRing: 'bg-violet-300/20 text-violet-100 border-violet-300/30',
    swatchColor: 'bg-violet-400',
    cmykLabel: 'K — KEY SECURITY',
    image: '/images/slide-printer-1.jpg',
    imageAlt: 'Enterprise Access Governance & Security',
    icon: ShieldCheck,
  },
];

export const LoginPage: React.FC<Props> = ({ onLogin }) => {
  const { t } = usePreferences();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpRequired, setOtpRequired] = useState(false);
  const [otpHint, setOtpHint] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);

  const [slideIdx, setSlideIdx] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    api.get('/health', { timeout: 3000 })
      .then(() => setApiOnline(true))
      .catch(() => setApiOnline(false));
  }, []);

  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % PROJECT_SLIDES.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [paused]);

  const activeSlide = PROJECT_SLIDES[slideIdx];
  const SlideIcon = activeSlide.icon;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post('/auth/login', {
        username: username.trim(),
        password,
        otpCode: otpRequired ? otpCode.trim() : undefined,
      });
      if (data.otpRequired) {
        setOtpRequired(true);
        setOtpHint(data.tempOtpHint || '');
        setLoading(false);
        return;
      }
      localStorage.setItem('print_audit_auth', JSON.stringify(data));
      onLogin(data);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error
        || 'Unable to connect to backend server';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-indigo-50/40 to-cyan-50/50 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 relative overflow-hidden flex flex-col items-center justify-center p-4 lg:p-8 transition-colors duration-200">
      {/* Animated CMYK Printer Ink Ambient Glows */}
      <div className="pointer-events-none absolute -top-32 -left-32 w-96 h-96 rounded-full bg-cyan-500/20 blur-3xl animate-pulse" />
      <div className="pointer-events-none absolute top-1/3 -right-24 w-96 h-96 rounded-full bg-fuchsia-500/20 blur-3xl animate-pulse" />
      <div className="pointer-events-none absolute -bottom-32 left-1/3 w-96 h-96 rounded-full bg-amber-500/15 blur-3xl animate-pulse" />

      {/* Top Header Row: Brand + Language & Theme Controls */}
      <div className="relative z-10 max-w-6xl w-full flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-500 via-indigo-600 to-fuchsia-600 text-white flex items-center justify-center shadow-lg shadow-indigo-600/25">
            <Printer className="w-5 h-5" />
          </div>
          <div>
            <div className="font-bold text-sm text-slate-900 dark:text-white leading-tight">{t('appName')}</div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">{t('appSubtitle')}</div>
          </div>
        </div>
        <PreferencesBar />
      </div>

      <div className="relative z-10 max-w-6xl w-full grid lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Interactive CMYK Printer-Color Sliding Showcase */}
        <div
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          className={`lg:col-span-7 rounded-3xl p-8 text-white bg-gradient-to-br ${activeSlide.gradient} transition-all duration-700 shadow-2xl border border-white/15 flex flex-col justify-between relative overflow-hidden`}
        >
          {/* Decorative CMYK Color Bar */}
          <div className="absolute top-0 left-0 right-0 h-1.5 flex">
            <div className="flex-1 bg-cyan-400" />
            <div className="flex-1 bg-fuchsia-500" />
            <div className="flex-1 bg-amber-400" />
            <div className="flex-1 bg-slate-900" />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-black/25 backdrop-blur-md border border-white/15 text-xs font-semibold">
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-cyan-400" />
                <span className="w-2 h-2 rounded-full bg-fuchsia-400" />
                <span className="w-2 h-2 rounded-full bg-amber-400" />
                <span className="w-2 h-2 rounded-full bg-white" />
              </span>
              Enterprise Print Tracking &amp; Auditing
            </div>

            <div className="flex items-center gap-1.5 bg-black/25 px-3 py-1.5 rounded-full border border-white/15">
              {PROJECT_SLIDES.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSlideIdx(idx)}
                  title={t(s.titleKey)}
                  className={`h-2.5 rounded-full transition-all duration-300 ${
                    idx === slideIdx ? `w-8 ${s.swatchColor}` : 'w-2.5 bg-white/40 hover:bg-white/75'
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="my-5 space-y-4">
            {/* Sliding Feature Image Carousel */}
            <div className="relative h-48 sm:h-56 w-full rounded-2xl overflow-hidden border border-white/25 shadow-2xl bg-slate-900">
              {PROJECT_SLIDES.map((s, idx) => (
                <img
                  key={s.id}
                  src={s.image}
                  alt={s.imageAlt}
                  className={`absolute inset-0 w-full h-full object-cover transition-all duration-700 ${
                    idx === slideIdx ? 'opacity-100 scale-100' : 'opacity-0 scale-105 pointer-events-none'
                  }`}
                />
              ))}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/20 to-transparent" />
              <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center shrink-0">
                    <SlideIcon className="w-5 h-5 text-white" />
                  </div>
                  <div className="min-w-0">
                    <div className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${activeSlide.accentRing}`}>
                      {t(activeSlide.badgeKey)}
                    </div>
                    <div className="text-[10px] font-mono tracking-wider text-white/80 truncate mt-0.5">
                      {activeSlide.cmykLabel}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {PROJECT_SLIDES.map((s, idx) => (
                    <button
                      key={`thumb-${s.id}`}
                      type="button"
                      onClick={() => setSlideIdx(idx)}
                      className={`w-8 h-8 rounded-lg overflow-hidden border-2 transition ${
                        idx === slideIdx ? 'border-white scale-105 shadow-lg' : 'border-white/30 opacity-70 hover:opacity-100'
                      }`}
                      title={t(s.titleKey)}
                    >
                      <img src={s.image} alt={s.imageAlt} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight">
              {t(activeSlide.titleKey)}
            </h1>

            <p className="text-white/90 text-sm leading-relaxed max-w-2xl">
              {t(activeSlide.descKey)}
            </p>

            <div className="flex flex-wrap gap-2 pt-1">
              {activeSlide.highlights.map((item) => (
                <span
                  key={item}
                  className="px-3 py-1.5 rounded-xl bg-white/15 backdrop-blur-sm border border-white/20 text-xs font-semibold"
                >
                  ✓ {item}
                </span>
              ))}
            </div>

            {/* Interactive Visual CMYK Printer Telemetry & 4-Step Pipeline Strip */}
            <div className="mt-4 p-4 rounded-2xl bg-black/25 backdrop-blur-md border border-white/15 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                <span className="text-white/85 font-semibold">SYSTEM WORKFLOW PIPELINE</span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded bg-cyan-400/20 text-cyan-200 border border-cyan-300/30">SNMPv2c</span>
                  <span className="px-2 py-0.5 rounded bg-fuchsia-400/20 text-fuchsia-200 border border-fuchsia-300/30">Anomaly Engine</span>
                  <span className="px-2 py-0.5 rounded bg-amber-400/20 text-amber-200 border border-amber-300/30">TCP 9100</span>
                  <span className="px-2 py-0.5 rounded bg-emerald-400/20 text-emerald-200 border border-emerald-300/30">AES-256</span>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                {[
                  { step: '01', label: 'Submit & Encrypt', color: 'border-cyan-400/40 bg-cyan-500/10' },
                  { step: '02', label: 'SNMP Health Poll', color: 'border-emerald-400/40 bg-emerald-500/10' },
                  { step: '03', label: 'Audit Scoring', color: 'border-fuchsia-400/40 bg-fuchsia-500/10' },
                  { step: '04', label: 'RWF Cost & BI', color: 'border-amber-400/40 bg-amber-500/10' },
                ].map((s) => (
                  <div key={s.step} className={`p-2.5 rounded-xl border ${s.color}`}>
                    <div className="font-mono text-[10px] text-white/70">STEP {s.step}</div>
                    <div className="font-bold text-white truncate">{s.label}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-white/15 pt-4">
            <div className="text-xs text-white/80">
              {t('slideLabel')} {slideIdx + 1} / {PROJECT_SLIDES.length} • {t('hoverPause')}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSlideIdx((prev) => (prev - 1 + PROJECT_SLIDES.length) % PROJECT_SLIDES.length)}
                className="p-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 transition"
                aria-label="Previous slide"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setSlideIdx((prev) => (prev + 1) % PROJECT_SLIDES.length)}
                className="p-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 transition"
                aria-label="Next slide"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Right Sign-In Card */}
        <div className="lg:col-span-5 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-slate-200 dark:border-slate-800 rounded-3xl p-8 shadow-2xl flex flex-col justify-between transition-colors relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-cyan-500 via-indigo-600 to-fuchsia-500" />

          <div>
            <div className="flex items-center justify-between gap-3 mb-6">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-600 to-cyan-600 text-white flex items-center justify-center shadow-lg shadow-indigo-600/30">
                  <Printer className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white">{t('signInTitle')}</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{t('signInSub')}</p>
                </div>
              </div>
            </div>

            {error && (
              <div className="mb-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-sm flex items-start gap-2">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">{t('username')}</label>
                <div className="relative">
                  <UserCheck className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    autoComplete="username"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm transition"
                    placeholder={t('username')}
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">{t('password')}</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm transition"
                    placeholder={t('password')}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {otpRequired && (
                <div className="p-4 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800 space-y-2">
                  <div className="flex items-center gap-2 text-indigo-800 dark:text-indigo-200 text-xs font-semibold">
                    <KeyRound className="w-4 h-4" />
                    {otpHint
                      ? <>2FA OTP (Code: <span className="font-mono">{otpHint}</span>)</>
                      : <>A 6-digit OTP was sent to your email. Enter it to continue.</>}
                  </div>
                  <input
                    type="text"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-indigo-200 dark:border-indigo-700 bg-white dark:bg-slate-900 text-sm font-mono"
                    placeholder="Enter 6-digit OTP"
                    required
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-600 hover:from-indigo-700 hover:via-blue-700 hover:to-cyan-700 text-white font-semibold text-sm shadow-lg shadow-indigo-600/25 transition disabled:opacity-60"
              >
                {loading ? t('authenticating') : otpRequired ? t('verifyOtpBtn') : t('signInBtn')}
              </button>
            </form>

            {/* Admin-Managed Accounts Notice */}
            <div className="mt-5 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex items-start gap-2.5">
              <Info className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {t('adminManagedHint')}
              </p>
            </div>
          </div>

          <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Backend API Connection</span>
              {apiOnline === true ? (
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Connected
                </span>
              ) : apiOnline === false ? (
                <span className="font-semibold text-amber-600 dark:text-amber-400">Reconnecting...</span>
              ) : (
                <span className="font-medium text-slate-400">Checking...</span>
              )}
            </div>
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>{t('jwtActive')}</span>
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">Active</span>
            </div>
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Document Encryption</span>
              <span className="font-semibold text-indigo-600 dark:text-indigo-400">{t('aesActive')}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
