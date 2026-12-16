import React, { useEffect, useState } from 'react';
import { FileDown, FileSpreadsheet, Filter } from 'lucide-react';
import api from '../api';
import { AuthUser, Department } from '../types';
import { usePreferences } from '../context/PreferencesContext';

export const ReportsPage: React.FC<{ user: AuthUser }> = ({ user }) => {
  const { t } = usePreferences();
  const [departments, setDepartments] = useState<Department[]>([]);
  const [reportType, setReportType] = useState('OPERATIONAL');
  const [departmentId, setDepartmentId] = useState<string>('');
  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return d.toISOString().slice(0, 10);
  });
  const [endDate, setEndDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [rows, setRows] = useState<string[][]>([]);

  useEffect(() => {
    api.get('/org/departments').then((r) => setDepartments(r.data));
  }, []);

  const loadPreview = async () => {
    const params: Record<string, string> = { reportType, startDate, endDate };
    if (departmentId) params.departmentId = departmentId;
    const { data } = await api.get('/reports/preview', { params });
    setRows(data);
  };

  useEffect(() => {
    loadPreview();
  }, [reportType, departmentId, startDate, endDate]);

  const downloadFile = (format: 'pdf' | 'excel') => {
    const query = new URLSearchParams({
      reportType,
      startDate,
      endDate,
      token: user.token,
    });
    if (departmentId) query.set('departmentId', departmentId);
    window.open(`/api/reports/export/${format}?${query.toString()}`, '_blank');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t('m6Title')}</h1>
          <p className="text-sm text-slate-500">{t('m6Sub')}</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => downloadFile('pdf')} className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold flex items-center gap-2">
            <FileDown className="w-4 h-4" /> {t('exportPdf')}
          </button>
          <button onClick={() => downloadFile('excel')} className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4" /> {t('exportExcel')}
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="card p-5 grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">{t('reportType')}</label>
          <select value={reportType} onChange={(e) => setReportType(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
            <option value="OPERATIONAL">Operational (Print Jobs)</option>
            <option value="FINANCIAL">Financial (Department Budgets)</option>
            <option value="AUDIT">Audit (Anomaly Risk &amp; Cases)</option>
            <option value="DEVICES">Devices (Printer Fleet Health)</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">{t('department')}</label>
          <select value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
            <option value="">{t('allDepartments')}</option>
            {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">{t('fromDate')}</label>
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">{t('toDate')}</label>
          <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
        </div>
      </div>

      {/* Preview Table */}
      <div className="card p-6">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900 mb-4">
          <Filter className="w-4 h-4 text-indigo-600" />
          {t('reportPreview')} ({Math.max(0, rows.length - 1)})
        </div>
        {rows.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  {rows[0].map((col, idx) => <th key={idx} className="py-2.5 pr-4">{col}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.slice(1).map((row, rIdx) => (
                  <tr key={rIdx} className="hover:bg-slate-50">
                    {row.map((val, cIdx) => <td key={cIdx} className="py-2.5 pr-4 text-xs text-slate-700">{val}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
