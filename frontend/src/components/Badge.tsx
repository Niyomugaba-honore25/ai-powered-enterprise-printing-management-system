import React from 'react';

const STATUS_STYLES: Record<string, string> = {
  ONLINE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  SUCCESS: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  DISMISSED: 'bg-slate-100 text-slate-700 border-slate-200',
  LOW: 'bg-emerald-50 text-emerald-700 border-emerald-200',

  QUEUED: 'bg-sky-50 text-sky-700 border-sky-200',
  PRINTING: 'bg-indigo-50 text-indigo-700 border-indigo-200 animate-pulse',
  NORMAL: 'bg-slate-100 text-slate-700 border-slate-200',
  INVESTIGATING: 'bg-indigo-50 text-indigo-700 border-indigo-200',

  LOW_SUPPLIES: 'bg-amber-50 text-amber-700 border-amber-200',
  PAUSED: 'bg-amber-50 text-amber-700 border-amber-200',
  MEDIUM: 'bg-amber-50 text-amber-700 border-amber-200',
  WARNING: 'bg-amber-50 text-amber-700 border-amber-200',
  HIGH: 'bg-orange-50 text-orange-700 border-orange-200',
  OPEN: 'bg-amber-50 text-amber-700 border-amber-200',

  OFFLINE: 'bg-rose-50 text-rose-700 border-rose-200',
  ERROR: 'bg-rose-50 text-rose-700 border-rose-200',
  FAILED: 'bg-rose-50 text-rose-700 border-rose-200',
  CANCELLED: 'bg-slate-100 text-slate-500 border-slate-200',
  SUSPENDED: 'bg-rose-50 text-rose-700 border-rose-200',
  CONFIRMED_MISUSE: 'bg-rose-50 text-rose-700 border-rose-200',
  ESCALATED: 'bg-purple-50 text-purple-700 border-purple-200',
  CRITICAL: 'bg-rose-50 text-rose-700 border-rose-200',
  FAILURE: 'bg-rose-50 text-rose-700 border-rose-200',
  DENIED: 'bg-rose-50 text-rose-700 border-rose-200',
  URGENT: 'bg-rose-50 text-rose-700 border-rose-200',
};

export const StatusBadge: React.FC<{ value: string }> = ({ value }) => {
  const cls = STATUS_STYLES[value] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${cls}`}>
      {value.replace(/_/g, ' ')}
    </span>
  );
};
