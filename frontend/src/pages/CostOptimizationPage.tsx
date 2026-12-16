import React, { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from 'recharts';
import { Lightbulb, TrendingDown, AlertCircle } from 'lucide-react';
import api, { formatRwf } from '../api';
import { usePreferences } from '../context/PreferencesContext';

interface DeptCost {
  departmentId: number;
  departmentName: string;
  departmentCode: string;
  monthlyBudget: number;
  actualSpent: number;
  remainingBudget: number;
  utilizationPct: number;
  alertThresholdPct: number;
  overThreshold: boolean;
  paperSheetsUsed: number;
  tonerMlUsed: number;
  jobCount: number;
}

interface Recommendation {
  id: string;
  category: string;
  priority: string;
  title: string;
  description: string;
  estimatedMonthlySavingsRwf: number;
}

export const CostOptimizationPage: React.FC = () => {
  const { t } = usePreferences();
  const [departments, setDepartments] = useState<DeptCost[]>([]);
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);

  useEffect(() => {
    Promise.all([api.get('/costs/departments'), api.get('/costs/recommendations')])
      .then(([dRes, rRes]) => {
        setDepartments(dRes.data);
        setRecommendations(rRes.data);
      });
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{t('m4Title')}</h1>
        <p className="text-sm text-slate-500">{t('m4Sub')}</p>
      </div>

      {/* Budget vs Actual Chart */}
      <div className="card p-6">
        <h2 className="text-base font-bold text-slate-900 mb-4">{t('deptBudgetTitle')}</h2>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={departments}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="departmentName" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend />
              <Bar dataKey="monthlyBudget" name="Monthly Budget" fill="#cbd5e1" radius={[6, 6, 0, 0]} />
              <Bar dataKey="actualSpent" name="Actual Spent" fill="#10b981" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Department Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {departments.map((d) => (
          <div key={d.departmentId} className="card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-900">{d.departmentName}</h3>
                <p className="text-xs text-slate-500">{d.jobCount} jobs • {d.paperSheetsUsed} sheets • {d.tonerMlUsed} mL toner</p>
              </div>
              {d.overThreshold && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 text-xs font-semibold">
                  <AlertCircle className="w-3 h-3" /> Alert
                </span>
              )}
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-600">Spent: <strong>{formatRwf(d.actualSpent)}</strong></span>
                <span className="text-slate-600">Budget: {formatRwf(d.monthlyBudget)}</span>
              </div>
              <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className={`h-full rounded-full ${d.overThreshold ? 'bg-rose-500' : 'bg-emerald-500'}`}
                  style={{ width: `${Math.min(100, d.utilizationPct)}%` }}
                />
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                {d.utilizationPct}% utilized (Threshold: {d.alertThresholdPct}%)
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Smart Recommendations */}
      <div className="card p-6 space-y-4">
        <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <Lightbulb className="w-5 h-5 text-amber-500" /> {t('smartRecs')}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {recommendations.map((rec) => (
            <div key={rec.id} className="p-4 rounded-xl border border-emerald-200/80 bg-emerald-50/40 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-bold text-slate-900 text-sm">{rec.title}</h3>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold shrink-0">
                  <TrendingDown className="w-3 h-3" /> Save ~{formatRwf(rec.estimatedMonthlySavingsRwf)}/mo
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">{rec.description}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
