import React, { useEffect, useRef, useState } from 'react';
import { Bell, CheckCheck, AlertTriangle, CheckCircle2, Info, ShieldAlert, X } from 'lucide-react';
import api from '../api';
import { usePreferences } from '../context/PreferencesContext';

interface NotificationItem {
  id: number;
  category: string;
  severity: 'INFO' | 'SUCCESS' | 'WARNING' | 'CRITICAL';
  title: string;
  message: string;
  linkTab: string;
  read: boolean;
  createdAt: string;
}

export const NotificationBell: React.FC<{ onNavigate: (tab: string) => void }> = ({ onNavigate }) => {
  const { t } = usePreferences();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState<NotificationItem | null>(null);
  const lastSeenTopId = useRef<number | null>(null);

  const fetchNotifications = async () => {
    try {
      const { data } = await api.get('/notifications');
      const list: NotificationItem[] = data.items || [];
      setItems(list);
      setUnreadCount(data.unreadCount || 0);

      if (list.length > 0) {
        const newest = list[0];
        if (lastSeenTopId.current !== null && newest.id > lastSeenTopId.current && !newest.read) {
          setToast(newest);
          setTimeout(() => setToast((curr) => (curr?.id === newest.id ? null : curr)), 5000);
        }
        lastSeenTopId.current = newest.id;
      } else if (lastSeenTopId.current === null) {
        lastSeenTopId.current = 0;
      }
    } catch {
      // ignore polling failures
    }
  };

  useEffect(() => {
    fetchNotifications();
    const timer = setInterval(fetchNotifications, 5000);
    return () => clearInterval(timer);
  }, []);

  const markReadAndGo = async (n: NotificationItem) => {
    if (!n.read) {
      await api.post(`/notifications/${n.id}/read`);
    }
    setOpen(false);
    setToast(null);
    onNavigate(n.linkTab || 'dashboard');
    await fetchNotifications();
  };

  const markAllRead = async () => {
    await api.post('/notifications/read-all');
    await fetchNotifications();
  };

  const iconFor = (sev: string) => {
    switch (sev) {
      case 'CRITICAL':
        return <ShieldAlert className="w-4 h-4 text-rose-500 shrink-0" />;
      case 'WARNING':
        return <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />;
      case 'SUCCESS':
        return <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />;
      default:
        return <Info className="w-4 h-4 text-indigo-500 shrink-0" />;
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Notifications"
        className="relative p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center shadow">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown Panel */}
      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl z-50 overflow-hidden">
          <div className="p-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <div className="text-xs font-bold text-slate-900 dark:text-white">
              {t('notifTitle')} ({unreadCount} {t('notifUnread')})
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
              >
                <CheckCheck className="w-3.5 h-3.5" /> {t('notifMarkAll')}
              </button>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {items.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">{t('notifEmpty')}</div>
            ) : (
              items.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => markReadAndGo(n)}
                  className={`w-full text-left p-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition flex items-start gap-3 ${
                    !n.read ? 'bg-indigo-50/40 dark:bg-indigo-950/30' : ''
                  }`}
                >
                  <div className="mt-0.5">{iconFor(n.severity)}</div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-white truncate">{n.title}</span>
                      {!n.read && <span className="w-2 h-2 rounded-full bg-indigo-600 shrink-0" />}
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 leading-snug">{n.message}</p>
                    <div className="text-[10px] text-slate-400 mt-1">
                      {new Date(n.createdAt).toLocaleString()}
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      )}

      {/* Live Toast Popup */}
      {toast && (
        <div className="fixed top-16 right-5 z-50 w-80 bg-white dark:bg-slate-900 border border-indigo-300 dark:border-indigo-700 rounded-2xl shadow-2xl p-4 flex items-start gap-3 animate-bounce">
          <div className="mt-0.5">{iconFor(toast.severity)}</div>
          <div className="flex-1 min-w-0 cursor-pointer" onClick={() => markReadAndGo(toast)}>
            <div className="text-xs font-bold text-slate-900 dark:text-white">{toast.title}</div>
            <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">{toast.message}</div>
          </div>
          <button onClick={() => setToast(null)} className="text-slate-400 hover:text-slate-600">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
