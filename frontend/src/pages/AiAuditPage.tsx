import React, { useEffect, useState } from 'react';
import { ShieldAlert, CheckCircle, XCircle, ArrowUpRight, FileSearch } from 'lucide-react';
import api from '../api';
import { AuditAlert, AuditTimelineEntry, AuthUser } from '../types';
import { StatusBadge } from '../components/Badge';
import { usePreferences } from '../context/PreferencesContext';

export const AiAuditPage: React.FC<{ user: AuthUser }> = ({ user }) => {
  const { t } = usePreferences();
  const [alerts, setAlerts] = useState<AuditAlert[]>([]);
  const [selected, setSelected] = useState<AuditAlert | null>(null);
  const [timeline, setTimeline] = useState<AuditTimelineEntry[]>([]);
  const [note, setNote] = useState('');

  const canInvestigate = user.role === 'AUDITOR' || user.role === 'ADMIN';

  const loadAlerts = async () => {
    const { data } = await api.get('/audits');
    setAlerts(data);
  };

  useEffect(() => {
    loadAlerts();
  }, []);

  const openCase = async (alert: AuditAlert) => {
    setSelected(alert);
    setNote(alert.resolutionNote || '');
    const { data } = await api.get(`/audits/${alert.id}/timeline`);
    setTimeline(data);
  };

  const updateCase = async (status: string) => {
    if (!selected) return;
    const { data } = await api.post(`/audits/${selected.id}/investigate`, { status, note });
    setSelected(data);
    await openCase(data);
    await loadAlerts();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{t('m3Title')}</h1>
        <p className="text-sm text-slate-500">{t('m3Sub')}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Anomaly List */}
        <div className="card p-6 lg:col-span-7 space-y-4">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-600" /> {t('flaggedAnomalies')} ({alerts.length})
          </h2>
          <div className="space-y-3">
            {alerts.map((a) => (
              <div
                key={a.id}
                onClick={() => openCase(a)}
                className={`p-4 rounded-xl border cursor-pointer transition ${
                  selected?.id === a.id ? 'border-indigo-500 bg-indigo-50/40' : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-slate-900 text-sm">{a.printJob.documentName}</div>
                    <div className="text-xs text-slate-500">
                      {a.user.fullName} ({a.department?.name || '-'}) • {a.printJob.pages * a.printJob.copies} pages • {a.modelSource}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                      a.riskScore >= 70 ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800'
                    }`}>
                      Risk: {a.riskScore}/100
                    </span>
                    <StatusBadge value={a.status} />
                  </div>
                </div>
                {a.triggeredRules && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {a.triggeredRules.split('|').map((rule, i) => (
                      <span key={i} className="text-[11px] px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200">
                        {rule.trim()}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Investigation Drawer */}
        <div className="card p-6 lg:col-span-5">
          {!selected ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12 text-slate-400">
              <FileSearch className="w-10 h-10 mb-2" />
              <p className="text-sm font-medium">{t('selectCaseHint')}</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-xs font-mono text-slate-400">CASE #{selected.id}</span>
                  <h3 className="text-lg font-bold text-slate-900">{selected.printJob.documentName}</h3>
                </div>
                <StatusBadge value={selected.riskLevel} />
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                <div><strong>Employee:</strong> {selected.user.fullName} ({selected.user.username})</div>
                <div><strong>Printer:</strong> {selected.printJob.printer.name}</div>
                <div><strong>Volume:</strong> {selected.printJob.pages} pages × {selected.printJob.copies} copies ({selected.printJob.colorMode})</div>
                <div><strong>Risk Score:</strong> {selected.riskScore}/100 ({selected.modelSource?.replace(/AI|Isolation\s*Forest/gi, 'Policy & Statistical Engine') || 'Audit Engine'})</div>
              </div>

              {canInvestigate && (
                <div className="space-y-3">
                  <label className="block text-xs font-semibold text-slate-600">{t('auditorNotes')}</label>
                  <textarea
                    rows={3}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Record evidence, manager confirmation, or findings..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <button onClick={() => updateCase('INVESTIGATING')} className="px-3 py-2 rounded-xl bg-indigo-50 text-indigo-700 text-xs font-semibold hover:bg-indigo-100">
                      Mark Investigating
                    </button>
                    <button onClick={() => updateCase('DISMISSED')} className="px-3 py-2 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-semibold hover:bg-emerald-100 flex items-center justify-center gap-1">
                      <CheckCircle className="w-3.5 h-3.5" /> Dismiss (Legitimate)
                    </button>
                    <button onClick={() => updateCase('CONFIRMED_MISUSE')} className="px-3 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 flex items-center justify-center gap-1">
                      <XCircle className="w-3.5 h-3.5" /> Confirm Misuse
                    </button>
                    <button onClick={() => updateCase('ESCALATED')} className="px-3 py-2 rounded-xl bg-purple-600 text-white text-xs font-semibold hover:bg-purple-700 flex items-center justify-center gap-1">
                      <ArrowUpRight className="w-3.5 h-3.5" /> Escalate
                    </button>
                  </div>
                </div>
              )}

              <div>
                <h4 className="text-xs font-bold uppercase text-slate-500 mb-2">{t('auditTimeline')}</h4>
                <div className="space-y-2 max-h-60 overflow-auto">
                  {timeline.map((t) => (
                    <div key={t.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                      <div className="flex justify-between font-semibold text-slate-800">
                        <span>{t.action}</span>
                        <span className="text-slate-400">{new Date(t.createdAt).toLocaleString()}</span>
                      </div>
                      <div className="text-slate-600 mt-0.5">{t.note} — <em>{t.actorUsername}</em></div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
