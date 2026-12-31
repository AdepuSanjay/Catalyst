import React from 'react';

export function SkeletonCard() {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
      <div className="h-3.5 w-24 rounded skeleton-shimmer" />
      <div className="h-7 w-16 rounded skeleton-shimmer" />
      <div className="h-3 w-32 rounded skeleton-shimmer" />
    </div>
  );
}

export function SkeletonTable({ rows = 5 }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
      <div className="h-11 border-b border-slate-200 bg-slate-50 px-4 flex items-center gap-4">
        <div className="h-3 w-32 rounded skeleton-shimmer" />
        <div className="h-3 w-24 rounded skeleton-shimmer" />
        <div className="h-3 w-20 rounded skeleton-shimmer" />
      </div>
      <div className="divide-y divide-slate-100">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="px-4 py-3.5 flex items-center justify-between gap-4">
            <div className="h-4 w-52 rounded skeleton-shimmer" />
            <div className="h-4 w-24 rounded skeleton-shimmer" />
            <div className="h-5 w-28 rounded-full skeleton-shimmer" />
          </div>
        ))}
      </div>
    </div>
  );
}
