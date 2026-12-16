import React, { useEffect, useState } from 'react';
import {
  Send, Pause, Play, X, ArrowUp, ArrowDown, Eye, History, Upload, Clock, DollarSign
} from 'lucide-react';
import api, { formatRwf } from '../api';
import { AuthUser, PrintJob, Printer } from '../types';
import { StatusBadge } from '../components/Badge';
import { usePreferences } from '../context/PreferencesContext';

export const PrintQueuePage: React.FC<{ user: AuthUser }> = ({ user }) => {
  const { t } = usePreferences();
  const [printers, setPrinters] = useState<Printer[]>([]);
  const [jobs, setJobs] = useState<PrintJob[]>([]);
  const [selectedPrinterId, setSelectedPrinterId] = useState<number>(1);
  const [documentName, setDocumentName] = useState('');
  const [pages, setPages] = useState(10);
  const [copies, setCopies] = useState(1);
  const [colorMode, setColorMode] = useState<'BW' | 'COLOR'>('BW');
  const [duplex, setDuplex] = useState(true);
  const [paperSize, setPaperSize] = useState('A4');
  const [priority, setPriority] = useState<'LOW' | 'NORMAL' | 'HIGH' | 'URGENT'>('NORMAL');
  const [previewText, setPreviewText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  const [modalTitle, setModalTitle] = useState('');
  const [modalBody, setModalBody] = useState<string | null>(null);
  const [historyItems, setHistoryItems] = useState<Array<{ id: number; oldStatus?: string; newStatus: string; changedByUsername: string; note: string; changedAt: string }> | null>(null);

  const loadData = async () => {
    try {
      const [pRes, jRes] = await Promise.all([api.get('/printers'), api.get('/jobs')]);
      setPrinters(pRes.data);
      setJobs(jRes.data);
      if (pRes.data.length > 0 && !pRes.data.some((p: Printer) => p.id === selectedPrinterId)) {
        setSelectedPrinterId(pRes.data[0].id);
      }
    } catch {
      // handled
    }
  };

  useEffect(() => {
    loadData();
    const timer = setInterval(loadData, 4000);
    return () => clearInterval(timer);
  }, []);

  const selectedPrinter = printers.find((p) => p.id === selectedPrinterId);
  const rate = selectedPrinter
    ? (colorMode === 'COLOR' ? selectedPrinter.costPerColorPage : selectedPrinter.costPerBwPage)
    : 25;
  const estCost = pages * copies * rate * (duplex ? 0.9 : 1.0);
  const estSeconds = Math.max(4, Math.ceil(pages * copies * 0.4));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSubmitting(true);
    try {
      const payload = {
        printerId: selectedPrinterId,
        documentName: documentName || (file ? file.name : 'Untitled_Document.pdf'),
        documentType: file?.name.split('.').pop()?.toUpperCase() || 'PDF',
        pages,
        copies,
        colorMode,
        duplex,
        paperSize,
        priority,
        previewText,
      };
      if (file) {
        const fd = new FormData();
        fd.append('job', new Blob([JSON.stringify(payload)], { type: 'application/json' }));
        fd.append('file', file);
        await api.post('/jobs/upload', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      } else {
        await api.post('/jobs', payload);
      }
      setFeedback({ type: 'ok', msg: 'Print job submitted to queue! Watch live status updates below.' });
      setDocumentName('');
      setPreviewText('');
      setFile(null);
      await loadData();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Failed to submit job';
      setFeedback({ type: 'err', msg });
    } finally {
      setSubmitting(false);
    }
  };

  const jobAction = async (id: number, action: 'pause' | 'resume' | 'cancel') => {
    try {
      await api.post(`/jobs/${id}/${action}`);
      await loadData();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Action failed';
      setFeedback({ type: 'err', msg });
    }
  };

  const changePriority = async (id: number, nextPriority: string) => {
    await api.patch(`/jobs/${id}/priority`, { priority: nextPriority });
    await loadData();
  };

  const moveQueueItem = async (jobId: number, direction: -1 | 1) => {
    const active = jobs.filter((j) => j.status === 'QUEUED' || j.status === 'PAUSED');
    const idx = active.findIndex((j) => j.id === jobId);
    if (idx < 0 || idx + direction < 0 || idx + direction >= active.length) return;
    const reordered = [...active];
    const [item] = reordered.splice(idx, 1);
    reordered.splice(idx + direction, 0, item);
    await api.post('/jobs/reorder', reordered.map((j) => j.id));
    await loadData();
  };

  const openPreview = async (job: PrintJob) => {
    const { data } = await api.get(`/jobs/${job.id}/preview`);
    setModalTitle(`Encrypted Preview — ${job.documentName}`);
    setHistoryItems(null);
    setModalBody(data.content);
  };

  const openHistory = async (job: PrintJob) => {
    const { data } = await api.get(`/jobs/${job.id}/history`);
    setModalTitle(`Status History — Job #${job.id} (${job.documentName})`);
    setModalBody(null);
    setHistoryItems(data);
  };

  const canReorder = user.role === 'IT_ADMIN' || user.role === 'ADMIN';
  const activeQueue = jobs.filter((j) => ['QUEUED', 'PRINTING', 'PAUSED'].includes(j.status));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{t('m1Title')}</h1>
        <p className="text-sm text-slate-500">{t('m1Sub')}</p>
      </div>

      {feedback && (
        <div className={`p-3.5 rounded-xl border text-sm font-medium ${
          feedback.type === 'ok' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-rose-50 border-rose-200 text-rose-800'
        }`}>
          {feedback.msg}
        </div>
      )}

      {/* Submission Form */}
      <form onSubmit={handleSubmit} className="card p-6 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">{t('newPrintJob')}</h2>
          <div className="flex items-center gap-4 text-xs font-semibold">
            <span className="inline-flex items-center gap-1.5 text-slate-600 bg-slate-100 px-3 py-1.5 rounded-lg">
              <Clock className="w-3.5 h-3.5 text-indigo-600" /> {t('estTime')}: {estSeconds}s
            </span>
            <span className="inline-flex items-center gap-1.5 text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-lg">
              <DollarSign className="w-3.5 h-3.5" /> {t('estCost')}: {formatRwf(estCost)}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">{t('docName')}</label>
            <input
              type="text"
              value={documentName}
              onChange={(e) => setDocumentName(e.target.value)}
              placeholder="e.g. Client_Contract_2026.pdf"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
              required={!file}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">{t('targetPrinter')}</label>
            <select
              value={selectedPrinterId}
              onChange={(e) => setSelectedPrinterId(Number(e.target.value))}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              {printers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.status}) — {p.supportsColor ? 'Color/B&W' : 'B&W Only'}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">{t('attachFile')}</label>
            <label className="flex items-center gap-2 px-3.5 py-2 rounded-xl border border-dashed border-slate-300 text-sm text-slate-600 cursor-pointer hover:bg-slate-50">
              <Upload className="w-4 h-4 text-indigo-600" />
              <span className="truncate">{file ? file.name : 'Choose PDF / DOCX / TXT...'}</span>
              <input
                type="file"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0] || null;
                  setFile(f);
                  if (f && !documentName) setDocumentName(f.name);
                }}
              />
            </label>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-6 gap-4 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Pages</label>
            <input type="number" min={1} max={2000} value={pages} onChange={(e) => setPages(Number(e.target.value))}
                   className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Copies</label>
            <input type="number" min={1} max={200} value={copies} onChange={(e) => setCopies(Number(e.target.value))}
                   className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Color Mode</label>
            <select value={colorMode} onChange={(e) => setColorMode(e.target.value as 'BW' | 'COLOR')}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
              <option value="BW">Black &amp; White</option>
              <option value="COLOR" disabled={selectedPrinter && !selectedPrinter.supportsColor}>Color</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Paper Size</label>
            <select value={paperSize} onChange={(e) => setPaperSize(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
              <option value="A4">A4</option>
              <option value="A3">A3</option>
              <option value="LETTER">Letter</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Priority</label>
            <select value={priority} onChange={(e) => setPriority(e.target.value as 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT')}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
              <option value="LOW">LOW</option>
              <option value="NORMAL">NORMAL</option>
              <option value="HIGH">HIGH</option>
              <option value="URGENT">URGENT</option>
            </select>
          </div>
          <label className="flex items-center gap-2 py-2.5 px-3 rounded-xl border border-slate-200 text-sm cursor-pointer">
            <input type="checkbox" checked={duplex} onChange={(e) => setDuplex(e.target.checked)} className="rounded text-indigo-600" />
            <span className="font-medium text-slate-700">Duplex (2-sided)</span>
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <input
            type="text"
            value={previewText}
            onChange={(e) => setPreviewText(e.target.value)}
            placeholder="Optional document notes/content (encrypted with AES-256 at rest)..."
            className="flex-1 min-w-[260px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
          />
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold flex items-center gap-2 shadow-sm disabled:opacity-60"
          >
            <Send className="w-4 h-4" /> {submitting ? 'Submitting...' : 'Submit Print Job'}
          </button>
        </div>
      </form>

      {/* Active Print Queue */}
      <div className="card p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-slate-900">{t('activeQueueTitle')} ({activeQueue.length})</h2>
          <span className="text-xs text-slate-500">Auto-refreshes every 4 seconds</span>
        </div>

        {activeQueue.length === 0 ? (
          <p className="text-sm text-slate-500 py-4">No jobs currently waiting in queue. Submit a job above to watch the live queue lifecycle!</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 pr-4">Document</th>
                  <th className="py-2.5 pr-4">User</th>
                  <th className="py-2.5 pr-4">Printer</th>
                  <th className="py-2.5 pr-4">Pages</th>
                  <th className="py-2.5 pr-4">Priority</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5">Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeQueue.map((job) => (
                  <tr key={job.id}>
                    <td className="py-3 pr-4 font-medium text-slate-900">{job.documentName}</td>
                    <td className="py-3 pr-4 text-slate-600">{job.user.fullName}</td>
                    <td className="py-3 pr-4 text-slate-600">{job.printer.name}</td>
                    <td className="py-3 pr-4">{job.pages * job.copies}</td>
                    <td className="py-3 pr-4">
                      <select
                        value={job.priority}
                        onChange={(e) => changePriority(job.id, e.target.value)}
                        className="text-xs border border-slate-200 rounded-lg px-2 py-1 bg-white"
                      >
                        <option value="LOW">LOW</option>
                        <option value="NORMAL">NORMAL</option>
                        <option value="HIGH">HIGH</option>
                        <option value="URGENT">URGENT</option>
                      </select>
                    </td>
                    <td className="py-3 pr-4"><StatusBadge value={job.status} /></td>
                    <td className="py-3 flex items-center gap-1.5">
                      {job.status === 'QUEUED' && (
                        <button onClick={() => jobAction(job.id, 'pause')} title="Pause" className="p-1.5 rounded-lg bg-amber-50 text-amber-700 hover:bg-amber-100">
                          <Pause className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {job.status === 'PAUSED' && (
                        <button onClick={() => jobAction(job.id, 'resume')} title="Resume" className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100">
                          <Play className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button onClick={() => jobAction(job.id, 'cancel')} title="Cancel" className="p-1.5 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100">
                        <X className="w-3.5 h-3.5" />
                      </button>
                      {canReorder && (
                        <>
                          <button onClick={() => moveQueueItem(job.id, -1)} title="Move Up" className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200">
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button onClick={() => moveQueueItem(job.id, 1)} title="Move Down" className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200">
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Job History Log */}
      <div className="card p-6">
        <h2 className="text-base font-bold text-slate-900 mb-4">{t('jobHistoryTitle')} ({jobs.length})</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-2.5 pr-4">#</th>
                <th className="py-2.5 pr-4">Document</th>
                <th className="py-2.5 pr-4">User / Dept</th>
                <th className="py-2.5 pr-4">Printer</th>
                <th className="py-2.5 pr-4">Pages</th>
                <th className="py-2.5 pr-4">Settings</th>
                <th className="py-2.5 pr-4">Cost</th>
                <th className="py-2.5 pr-4">Status</th>
                <th className="py-2.5">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {jobs.slice(0, 30).map((job) => (
                <tr key={job.id} className="hover:bg-slate-50/70">
                  <td className="py-3 pr-4 font-mono text-xs text-slate-500">#{job.id}</td>
                  <td className="py-3 pr-4 font-medium text-slate-900">{job.documentName}</td>
                  <td className="py-3 pr-4 text-xs text-slate-600">
                    <div className="font-semibold text-slate-800">{job.user.fullName}</div>
                    <div>{job.department?.name || '-'}</div>
                  </td>
                  <td className="py-3 pr-4 text-slate-600">{job.printer.name}</td>
                  <td className="py-3 pr-4">{job.pages * job.copies}</td>
                  <td className="py-3 pr-4 text-xs text-slate-600">
                    {job.colorMode} • {job.duplex ? 'Duplex' : 'Simplex'} • {job.paperSize}
                  </td>
                  <td className="py-3 pr-4 font-medium">{formatRwf(job.estimatedCost)}</td>
                  <td className="py-3 pr-4"><StatusBadge value={job.status} /></td>
                  <td className="py-3 flex gap-1.5">
                    <button onClick={() => openPreview(job)} title="Decrypt & Preview" className="p-1.5 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100">
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => openHistory(job)} title="Status Timeline" className="p-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200">
                      <History className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Preview / History Modal */}
      {(modalBody !== null || historyItems !== null) && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-xl w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">{modalTitle}</h3>
              <button onClick={() => { setModalBody(null); setHistoryItems(null); }} className="p-1 rounded-lg hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            {modalBody !== null && (
              <pre className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 whitespace-pre-wrap max-h-80 overflow-auto">
                {modalBody}
              </pre>
            )}
            {historyItems !== null && (
              <div className="space-y-3 max-h-80 overflow-auto">
                {historyItems.map((h) => (
                  <div key={h.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                    <div className="flex items-center justify-between font-semibold text-slate-800">
                      <span>{h.oldStatus ? `${h.oldStatus} → ${h.newStatus}` : h.newStatus}</span>
                      <span className="text-slate-500">{new Date(h.changedAt).toLocaleString()}</span>
                    </div>
                    <div className="text-slate-600 mt-1">{h.note} ({h.changedByUsername})</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
