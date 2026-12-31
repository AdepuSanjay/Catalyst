import React from 'react';

const STYLES = {
  Verified: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Pending Review': 'bg-blue-50 text-blue-700 border-blue-200',
  'Missing Documents': 'bg-amber-50 text-amber-800 border-amber-200',
  'Returned for Correction': 'bg-rose-50 text-rose-700 border-rose-200',
  Draft: 'bg-slate-100 text-slate-700 border-slate-200',
};

export default function StatusBadge({ status }) {
  const cls = STYLES[status] || STYLES.Draft;
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${cls}`}
    >
      {status}
    </span>
  );
}
