import React, { useEffect, useState } from 'react';
import { Plus, Wrench, CheckCircle2, AlertTriangle, RefreshCw, Wifi } from 'lucide-react';
import api, { formatRwf } from '../api';
import { AuthUser, Department, Printer, PrinterAlert } from '../types';
import { StatusBadge } from '../components/Badge';
import { usePreferences } from '../context/PreferencesContext';

export const PrintersPage: React.FC<{ user: AuthUser }> = ({ user }) => {
  const { t } = usePreferences();
  const [printers, setPrinters] = useState<Printer[]>([]);
  const [alerts, setAlerts] = useState<PrinterAlert[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [showAdd, setShowAdd] = useState(false);

  const [name, setName] = useState('');
  const [model, setModel] = useState('');
  const [ipAddress, setIpAddress] = useState('10.20.1.');
  const [location, setLocation] = useState('');
  const [departmentId, setDepartmentId] = useState<number>(1);
  const [supportsColor, setSupportsColor] = useState(true);
  const [costPerBwPage, setCostPerBwPage] = useState(25);
  const [costPerColorPage, setCostPerColorPage] = useState(95);
  const [snmpResult, setSnmpResult] = useState<Record<string, unknown> | null>(null);
  const [pollingId, setPollingId] = useState<number | null>(null);

  const canManage = user.role === 'IT_ADMIN' || user.role === 'ADMIN';

  const load = async () => {
    const [pRes, dRes] = await Promise.all([api.get('/printers'), api.get('/org/departments')]);
    setPrinters(pRes.data);
    setDepartments(dRes.data);
    if (user.role !== 'USER') {
      const aRes = await api.get('/printers/alerts');
      setAlerts(aRes.data);
    }
  };

  useEffect(() => {
    load();
    const timer = setInterval(load, 8000);
    return () => clearInterval(timer);
  }, []);

  const handleAddPrinter = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.post('/printers', {
      name, model, ipAddress, location, departmentId, supportsColor,
      supportsDuplex: true, costPerBwPage, costPerColorPage,
    });
    setShowAdd(false);
    setName(''); setModel(''); setLocation('');
    await load();
  };

  const simulate = async (printerId: number, action: string) => {
    await api.post(`/printers/${printerId}/simulate`, { action });
    await load();
  };

  const resolveAlert = async (alertId: number) => {
    await api.post(`/printers/alerts/${alertId}/resolve`);
    await load();
  };

  const pollSnmp = async (printerId: number) => {
    setPollingId(printerId);
    try {
      const { data } = await api.post(`/printers/${printerId}/poll-snmp`);
      setSnmpResult(data);
      await load();
    } finally {
      setPollingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t('m2Title')}</h1>
          <p className="text-sm text-slate-500">{t('m2Sub')}</p>
        </div>
        {canManage && (
          <button
            onClick={() => setShowAdd(!showAdd)}
            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold flex items-center gap-2"
          >
            <Plus className="w-4 h-4" /> {t('registerPrinter')}
          </button>
        )}
      </div>

      {showAdd && canManage && (
        <form onSubmit={handleAddPrinter} className="card p-6 grid grid-cols-1 md:grid-cols-4 gap-4">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Printer Name" className="px-3 py-2 rounded-xl border border-slate-200 text-sm" required />
          <input value={model} onChange={(e) => setModel(e.target.value)} placeholder="Model (e.g. HP M611)" className="px-3 py-2 rounded-xl border border-slate-200 text-sm" required />
          <input value={ipAddress} onChange={(e) => setIpAddress(e.target.value)} placeholder="IP Address" className="px-3 py-2 rounded-xl border border-slate-200 text-sm" required />
          <input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Location" className="px-3 py-2 rounded-xl border border-slate-200 text-sm" required />
          <select value={departmentId} onChange={(e) => setDepartmentId(Number(e.target.value))} className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
            {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
          <input type="number" value={costPerBwPage} onChange={(e) => setCostPerBwPage(Number(e.target.value))} placeholder="B&W Cost (RWF)" className="px-3 py-2 rounded-xl border border-slate-200 text-sm" />
          <input type="number" value={costPerColorPage} onChange={(e) => setCostPerColorPage(Number(e.target.value))} placeholder="Color Cost (RWF)" className="px-3 py-2 rounded-xl border border-slate-200 text-sm" />
          <div className="flex items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-xs font-medium">
              <input type="checkbox" checked={supportsColor} onChange={(e) => setSupportsColor(e.target.checked)} /> Color
            </label>
            <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold">Save</button>
          </div>
        </form>
      )}

      {/* Printer Fleet Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {printers.map((p) => (
          <div key={p.id} className="card p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-bold text-slate-900">{p.name}</h3>
                <p className="text-xs text-slate-500">{p.model} • {p.location}</p>
                <p className="text-xs font-mono text-indigo-600 mt-0.5 flex items-center gap-1">
                  <Wifi className="w-3 h-3" /> {p.ipAddress}
                </p>
              </div>
              <StatusBadge value={p.status} />
            </div>

            <div className="space-y-2.5">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-600 font-medium">{t('tonerLevel')}</span>
                  <span className={`font-bold ${p.tonerLevelPct <= 15 ? 'text-rose-600' : 'text-slate-800'}`}>{p.tonerLevelPct}%</span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div className={`h-full rounded-full ${p.tonerLevelPct <= 15 ? 'bg-rose-500' : 'bg-indigo-600'}`} style={{ width: `${p.tonerLevelPct}%` }} />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-600 font-medium">{t('paperLevel')}</span>
                  <span className={`font-bold ${p.paperLevelPct <= 15 ? 'text-amber-600' : 'text-slate-800'}`}>{p.paperLevelPct}%</span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div className={`h-full rounded-full ${p.paperLevelPct <= 15 ? 'bg-amber-500' : 'bg-emerald-500'}`} style={{ width: `${p.paperLevelPct}%` }} />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-100">
              <span>Counter: <strong className="text-slate-800">{p.totalPageCounter.toLocaleString()}</strong> pgs</span>
              <button
                type="button"
                onClick={() => pollSnmp(p.id)}
                disabled={pollingId === p.id}
                className="px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-semibold hover:bg-indigo-100 transition"
              >
                {pollingId === p.id ? 'Polling SNMP...' : 'Poll SNMPv2c'}
              </button>
            </div>

            {canManage && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                <button onClick={() => simulate(p.id, 'PAPER_JAM')} className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 text-xs font-medium hover:bg-rose-100">
                  Simulate Jam
                </button>
                <button onClick={() => simulate(p.id, 'OFFLINE')} className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-medium hover:bg-slate-200">
                  Set Offline
                </button>
                <button onClick={() => simulate(p.id, 'LOW_TONER')} className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 text-xs font-medium hover:bg-amber-100">
                  Low Toner
                </button>
                <button onClick={() => simulate(p.id, 'REFILL_AND_RESTORE')} className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-semibold hover:bg-emerald-100 flex items-center gap-1">
                  <RefreshCw className="w-3 h-3" /> Refill &amp; Restore
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Live SNMPv2c OID Response Card */}
      {snmpResult && (
        <div className="card p-5 border-indigo-300 dark:border-indigo-700 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Wifi className="w-4 h-4 text-indigo-600" />
              SNMPv2c Poll Result — {String(snmpResult.printerName)} ({String(snmpResult.ipAddress)}:{String(snmpResult.port)})
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className={`px-2.5 py-0.5 rounded-full font-bold ${
                snmpResult.snmpReachable ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
              }`}>
                {String(snmpResult.mode)}
              </span>
              <span className="font-mono text-slate-500">{String(snmpResult.latencyMs)} ms</span>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs font-mono">
            {Object.entries((snmpResult.oids as Record<string, string>) || {}).map(([oid, val]) => (
              <div key={oid} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <div className="text-[10px] text-indigo-600 dark:text-indigo-400">{oid}</div>
                <div className="font-bold text-slate-900 dark:text-white truncate">{String(val)}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Device Alerts Feed */}
      {user.role !== 'USER' && (
        <div className="card p-6">
          <h2 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-500" /> {t('printerAlerts')}
          </h2>
          <div className="space-y-2.5">
            {alerts.map((a) => (
              <div key={a.id} className="p-3.5 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <Wrench className={`w-4 h-4 ${a.resolved ? 'text-slate-400' : 'text-rose-500'}`} />
                  <div>
                    <div className="text-sm font-semibold text-slate-900">{a.message}</div>
                    <div className="text-xs text-slate-500">
                      {a.printer.name} • {new Date(a.createdAt).toLocaleString()} {a.resolvedBy ? `• Resolved by ${a.resolvedBy}` : ''}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge value={a.severity} />
                  {!a.resolved && canManage ? (
                    <button onClick={() => resolveAlert(a.id)} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Resolve
                    </button>
                  ) : (
                    <span className="text-xs text-emerald-600 font-semibold">{a.resolved ? 'Resolved' : 'Open'}</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
