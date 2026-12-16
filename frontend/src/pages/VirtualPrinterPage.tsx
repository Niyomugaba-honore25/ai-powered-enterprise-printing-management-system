import React, { useEffect, useState } from 'react';
import {
  Printer as PrinterIcon, Play, AlertTriangle, RefreshCw, Zap, FileText,
  Wifi, CheckCircle2, ShieldAlert, Cpu
} from 'lucide-react';
import api, { formatRwf } from '../api';
import { AuthUser, Printer, PrinterAlert } from '../types';
import { StatusBadge } from '../components/Badge';
import { usePreferences } from '../context/PreferencesContext';

interface VirtualOutputItem {
  id: number;
  documentName: string;
  userName: string;
  departmentName: string;
  pages: number;
  copies: number;
  colorMode: 'BW' | 'COLOR';
  duplex: boolean;
  paperSize: string;
  priority: string;
  status: string;
  estimatedCost: number;
  submittedAt: string;
  completedAt?: string;
  renderedText: string;
}

export const VirtualPrinterPage: React.FC<{ user: AuthUser }> = ({ user }) => {
  const { t } = usePreferences();
  const [printer, setPrinter] = useState<Printer | null>(null);
  const [outputTray, setOutputTray] = useState<VirtualOutputItem[]>([]);
  const [alerts, setAlerts] = useState<PrinterAlert[]>([]);
  const [selectedDoc, setSelectedDoc] = useState<VirtualOutputItem | null>(null);

  const [customDocName, setCustomDocName] = useState('Sample_Test_Receipt.pdf');
  const [customPages, setCustomPages] = useState(5);
  const [customColor, setCustomColor] = useState<'BW' | 'COLOR'>('BW');
  const [customContent, setCustomContent] = useState(
    'PrintAudit Enterprise\nVirtual Printer Test Print\nVerifying Queue -> Spool -> Cost -> Audit Pipeline.'
  );
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [snmpInfo, setSnmpInfo] = useState<Record<string, unknown> | null>(null);

  const canControlHardware = user.role === 'IT_ADMIN' || user.role === 'ADMIN';

  const loadState = async () => {
    try {
      const { data } = await api.get('/virtual-printer/state');
      setPrinter(data.printer);
      setOutputTray(data.outputTray || []);
      setAlerts(data.openAlerts || []);
      if (!selectedDoc && data.outputTray?.length > 0) {
        setSelectedDoc(data.outputTray[0]);
      }
    } catch {
      // handled
    }
  };

  useEffect(() => {
    loadState();
    const timer = setInterval(loadState, 3000);
    return () => clearInterval(timer);
  }, []);

  const sendPresetPrint = async (preset: 'NORMAL' | 'COLOR_BROCHURE' | 'AI_ANOMALY_BURST' | 'CUSTOM') => {
    setFeedback(null);
    try {
      let payload: Record<string, unknown>;
      if (preset === 'NORMAL') {
        payload = {
          documentName: 'Virtual_Invoice_Test.pdf',
          pages: 5,
          copies: 1,
          colorMode: 'BW',
          duplex: true,
          content: 'Normal 5-page B&W Duplex invoice test sent to Virtual Printer 9100.',
        };
      } else if (preset === 'COLOR_BROCHURE') {
        payload = {
          documentName: 'Kigali_Client_Brochure.pdf',
          pages: 12,
          copies: 2,
          colorMode: 'COLOR',
          duplex: true,
          content: 'Color duplex brochure proof for client review.',
        };
      } else if (preset === 'AI_ANOMALY_BURST') {
        payload = {
          documentName: 'Confidential_Mass_Export_Test.pdf',
          pages: 260,
          copies: 1,
          colorMode: 'COLOR',
          duplex: false,
          content: 'High-volume 260-page color test job to trigger Automated Anomaly Detection!',
        };
      } else {
        payload = {
          documentName: customDocName,
          pages: customPages,
          copies: 1,
          colorMode: customColor,
          duplex: true,
          content: customContent,
        };
      }

      const { data } = await api.post('/virtual-printer/test-print', payload);
      setFeedback({
        ok: true,
        msg: `Sent Job #${data.id} (${data.documentName}) to Virtual Printer! Watch LCD & Output Tray update in ~5s.`,
      });
      await loadState();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Failed to send test print';
      setFeedback({ ok: false, msg });
    }
  };

  const controlHardware = async (action: string) => {
    setFeedback(null);
    await api.post('/virtual-printer/control', { action });
    setFeedback({ ok: true, msg: `Virtual Printer state updated: ${action}` });
    await loadState();
  };

  const pollVirtualSnmp = async () => {
    if (!printer) return;
    const { data } = await api.post(`/printers/${printer.id}/poll-snmp`);
    setSnmpInfo(data);
    await loadState();
  };

  const isPrintingNow = outputTray.some((j) => j.status === 'PRINTING');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Cpu className="w-6 h-6 text-cyan-600" /> {t('vpTitle')}
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">{t('vpSub')}</p>
      </div>

      {feedback && (
        <div className={`p-3.5 rounded-xl border text-sm font-medium ${
          feedback.ok
            ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
            : 'bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
        }`}>
          {feedback.msg}
        </div>
      )}

      {printer && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Virtual Printer Hardware Console */}
          <div className="card p-6 lg:col-span-5 space-y-5">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-white shadow-lg ${
                  printer.status === 'ONLINE'
                    ? 'bg-gradient-to-br from-cyan-500 to-indigo-600'
                    : printer.status === 'LOW_SUPPLIES'
                      ? 'bg-amber-500'
                      : 'bg-rose-600'
                }`}>
                  <PrinterIcon className={`w-6 h-6 ${isPrintingNow ? 'animate-bounce' : ''}`} />
                </div>
                <div>
                  <h2 className="font-bold text-slate-900 dark:text-white">{printer.name}</h2>
                  <p className="text-xs font-mono text-indigo-600 dark:text-indigo-400 flex items-center gap-1">
                    <Wifi className="w-3 h-3" /> tcp://{printer.ipAddress}:9100 • snmp://{printer.ipAddress}:1161
                  </p>
                </div>
              </div>
              <div className="flex flex-col items-end gap-1.5">
                <StatusBadge value={printer.status} />
                <button
                  type="button"
                  onClick={pollVirtualSnmp}
                  className="px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 text-[11px] font-semibold hover:bg-indigo-100"
                >
                  Poll SNMPv2c Now
                </button>
              </div>
            </div>

            {snmpInfo && (
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-[11px] font-mono space-y-1">
                <div className="flex justify-between font-bold text-emerald-800 dark:text-emerald-300">
                  <span>{String(snmpInfo.mode)}</span>
                  <span>{String(snmpInfo.latencyMs)} ms</span>
                </div>
                <div className="text-slate-700 dark:text-slate-300 truncate">{String(snmpInfo.sysDescr || '')}</div>
                <div className="text-slate-600 dark:text-slate-400">
                  OID Counter: {String(snmpInfo.pageCounter)} | Toner: {String(snmpInfo.tonerLevelPct)}% | Paper: {String(snmpInfo.paperLevelPct)}%
                </div>
              </div>
            )}

            {/* Printer LCD Display */}
            <div className={`rounded-2xl p-4 font-mono text-xs border-2 ${
              printer.status === 'ERROR' || printer.status === 'OFFLINE'
                ? 'bg-rose-950 text-rose-200 border-rose-700'
                : isPrintingNow
                  ? 'bg-indigo-950 text-cyan-300 border-cyan-500 animate-pulse'
                  : 'bg-slate-900 text-emerald-300 border-slate-700'
            }`}>
              <div className="flex justify-between text-[10px] opacity-75 mb-1">
                <span>LCD PANEL • {printer.model}</span>
                <span>COUNTER: {printer.totalPageCounter} PGS</span>
              </div>
              <div className="text-sm font-bold">
                {isPrintingNow
                  ? '>>> PRINTING JOB TO OUTPUT TRAY...'
                  : printer.status === 'ONLINE'
                    ? 'READY — WAITING FOR SPOOL JOBS'
                    : `FAULT: ${printer.lastErrorCode || printer.status}`}
              </div>
            </div>

            {/* Supply Gauges */}
            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">{t('tonerLevel')}</span>
                  <span className="font-bold">{printer.tonerLevelPct}%</span>
                </div>
                <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div className={`h-full rounded-full ${printer.tonerLevelPct <= 15 ? 'bg-rose-500' : 'bg-cyan-500'}`} style={{ width: `${printer.tonerLevelPct}%` }} />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">{t('paperLevel')}</span>
                  <span className="font-bold">{printer.paperLevelPct}%</span>
                </div>
                <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div className={`h-full rounded-full ${printer.paperLevelPct <= 15 ? 'bg-amber-500' : 'bg-emerald-500'}`} style={{ width: `${printer.paperLevelPct}%` }} />
                </div>
              </div>
            </div>

            {/* 1-Click Test Print Scenarios */}
            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500">{t('vpTestScenarios')}</div>
              <div className="grid grid-cols-1 gap-2">
                <button
                  onClick={() => sendPresetPrint('NORMAL')}
                  className="px-3.5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center justify-between"
                >
                  <span className="flex items-center gap-2"><Play className="w-3.5 h-3.5" /> Normal Test Print (5 Pages, B&amp;W Duplex)</span>
                  <span className="font-mono opacity-80">90 RWF</span>
                </button>
                <button
                  onClick={() => sendPresetPrint('COLOR_BROCHURE')}
                  className="px-3.5 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold flex items-center justify-between"
                >
                  <span className="flex items-center gap-2"><Zap className="w-3.5 h-3.5" /> Color Brochure Test (24 Pages, Color)</span>
                  <span className="font-mono opacity-80">1,728 RWF</span>
                </button>
                <button
                  onClick={() => sendPresetPrint('AI_ANOMALY_BURST')}
                  className="px-3.5 py-2.5 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-700 text-white text-xs font-semibold flex items-center justify-between"
                >
                  <span className="flex items-center gap-2"><ShieldAlert className="w-3.5 h-3.5" /> Anomaly Burst Test (260 Pages — Triggers Audit Alert)</span>
                  <span className="font-mono opacity-80">AUDIT TEST</span>
                </button>
              </div>
            </div>

            {/* Hardware Fault Simulation */}
            {canControlHardware && (
              <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500">{t('vpHardwareControls')}</div>
                <div className="grid grid-cols-2 gap-2">
                  <button onClick={() => controlHardware('PAPER_JAM')} className="px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-xs font-semibold hover:bg-rose-100">
                    Paper Jam
                  </button>
                  <button onClick={() => controlHardware('OFFLINE')} className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-200">
                    Power Offline
                  </button>
                  <button onClick={() => controlHardware('EMPTY_PAPER')} className="px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 text-xs font-semibold hover:bg-amber-100">
                    Empty Paper Tray
                  </button>
                  <button onClick={() => controlHardware('REFILL_AND_RESTORE')} className="px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 flex items-center justify-center gap-1">
                    <RefreshCw className="w-3.5 h-3.5" /> Refill &amp; Online
                  </button>
                </div>
              </div>
            )}

            {alerts.length > 0 && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 space-y-1">
                <div className="text-xs font-bold text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5" /> Open Device Alerts ({alerts.length})
                </div>
                {alerts.map((a) => (
                  <div key={a.id} className="text-[11px] text-rose-700 dark:text-rose-200">• {a.message}</div>
                ))}
              </div>
            )}
          </div>

          {/* Custom Test Print + Virtual Output Tray */}
          <div className="lg:col-span-7 space-y-6">
            {/* Custom Test Print Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendPresetPrint('CUSTOM');
              }}
              className="card p-5 space-y-3"
            >
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">{t('vpCustomPrint')}</h3>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <input
                  value={customDocName}
                  onChange={(e) => setCustomDocName(e.target.value)}
                  className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-200 text-xs"
                  placeholder={t('docName')}
                  required
                />
                <input
                  type="number"
                  min={1}
                  max={1000}
                  value={customPages}
                  onChange={(e) => setCustomPages(Number(e.target.value))}
                  className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
                <select
                  value={customColor}
                  onChange={(e) => setCustomColor(e.target.value as 'BW' | 'COLOR')}
                  className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
                >
                  <option value="BW">B&amp;W</option>
                  <option value="COLOR">Color</option>
                </select>
              </div>
              <textarea
                rows={2}
                value={customContent}
                onChange={(e) => setCustomContent(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
              <div className="flex justify-end">
                <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-indigo-600 text-white text-xs font-semibold">
                  Send to Virtual Printer
                </button>
              </div>
            </form>

            {/* Virtual Printed Output Tray */}
            <div className="card p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <FileText className="w-4 h-4 text-indigo-600" /> {t('vpOutputTray')} ({outputTray.length})
                </h3>
                <span className="text-xs text-slate-500">Auto-refreshes every 3s</span>
              </div>

              {outputTray.length === 0 ? (
                <p className="text-xs text-slate-500 py-4">
                  Output tray is empty. Click any Test Print button on the left to print virtually!
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                    {outputTray.map((item) => (
                      <div
                        key={item.id}
                        onClick={() => setSelectedDoc(item)}
                        className={`p-3 rounded-xl border cursor-pointer transition text-xs ${
                          selectedDoc?.id === item.id
                            ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/40'
                            : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-900 dark:text-white truncate">#{item.id} {item.documentName}</span>
                          <StatusBadge value={item.status} />
                        </div>
                        <div className="text-slate-500 mt-1">
                          {item.userName} • {item.pages * item.copies} pgs • {item.colorMode} • {formatRwf(item.estimatedCost)}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Rendered Virtual Sheet Preview */}
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 p-4 shadow-inner flex flex-col justify-between min-h-[260px]">
                    {selectedDoc ? (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
                          <div>
                            <div className="text-xs font-bold text-slate-900 dark:text-white">{selectedDoc.documentName}</div>
                            <div className="text-[11px] text-slate-500">
                              {selectedDoc.pages} pgs × {selectedDoc.copies} • {selectedDoc.paperSize} • {selectedDoc.duplex ? 'Duplex' : 'Simplex'}
                            </div>
                          </div>
                          {selectedDoc.status === 'COMPLETED' && (
                            <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
                          )}
                        </div>
                        <pre className="text-[11px] font-mono text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed max-h-48 overflow-y-auto">
                          {selectedDoc.renderedText}
                        </pre>
                        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex justify-between text-[10px] text-slate-400">
                          <span>Cost: {formatRwf(selectedDoc.estimatedCost)}</span>
                          <span>{selectedDoc.completedAt ? new Date(selectedDoc.completedAt).toLocaleTimeString() : selectedDoc.status}</span>
                        </div>
                      </div>
                    ) : (
                      <div className="text-xs text-slate-400 m-auto">Select a spooled job to preview printed output.</div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
