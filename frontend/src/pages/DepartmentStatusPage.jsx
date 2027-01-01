import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Grid3X3, ShieldAlert } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/client';
import { SkeletonTable } from '../components/SkeletonBlock';

function getCellStyle(cell) {
  if (!cell || !cell.applicable) {
    return {
      bg: 'bg-slate-50 text-slate-300',
      label: '—',
      title: 'Not applicable to this programme/unit',
    };
  }
  if (cell.verified > 0) {
    return {
      bg: 'bg-emerald-50 text-emerald-800 border-emerald-200 font-semibold',
      label: cell.total > cell.verified ? `${cell.verified}/${cell.total}` : `${cell.verified}`,
      title: `${cell.verified} verified out of ${cell.total} total activities`,
    };
  }
  if (cell.total > 0) {
    return {
      bg: 'bg-amber-50 text-amber-800 border-amber-200 font-medium',
      label: `0/${cell.total}`,
      title: `0 verified (${cell.pending} pending, ${cell.missing} missing docs, ${cell.returned} returned)`,
    };
  }
  return {
    bg: 'bg-rose-50 text-rose-700 border-rose-200 font-medium',
    label: '0',
    title: 'Zero evidence submitted or verified',
  };
}

export default function DepartmentStatusPage() {
  const [data, setData] = useState(null);
  const [framework, setFramework] = useState('ALL');
  const [academicYear, setAcademicYear] = useState('ALL');
  const [onlyGaps, setOnlyGaps] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams({ framework, academicYear });
    api
      .get(`/reports/readiness-heatmap?${params.toString()}`)
      .then((res) => setData(res.data))
      .catch(() => toast.error('Failed to load readiness heatmap'))
      .finally(() => setLoading(false));
  }, [framework, academicYear]);

  const visibleCriteria = useMemo(() => {
    if (!data?.criteriaRows) return [];
    return onlyGaps
      ? data.criteriaRows.filter((r) => r.isZeroEvidenceGap)
      : data.criteriaRows;
  }, [data, onlyGaps]);

  const summary = data?.summary || {
    totalCriteria: 0,
    coveredCriteria: 0,
    zeroGapCount: 0,
    criteriaCoveragePct: 0,
    totalActivities: 0,
    totalVerified: 0,
    overallReadinessPct: 0,
  };

  return (
    <div className="space-y-6">
      {/* Header & Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            Criterion Gap & Department Readiness Heatmap
          </h1>
          <p className="text-sm text-slate-500">
            Live audit readiness across NAAC / NBA criteria and academic departments before accreditation review.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs font-medium">
            {['ALL', 'NAAC', 'NBA'].map((fw) => (
              <button
                key={fw}
                type="button"
                onClick={() => setFramework(fw)}
                className={`rounded-md px-3 py-1.5 transition ${
                  framework === fw
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {fw}
              </button>
            ))}
          </div>

          <select
            value={academicYear}
            onChange={(e) => setAcademicYear(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-brand-500 focus:outline-none"
          >
            <option value="ALL">All Academic Years</option>
            {(data?.academicYears || []).map((yr) => (
              <option key={yr} value={yr}>
                AY {yr}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setOnlyGaps((v) => !v)}
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
              onlyGaps
                ? 'border-rose-300 bg-rose-50 text-rose-700'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {onlyGaps ? 'Showing Zero-Evidence Gaps' : 'Zero-Evidence Gaps Only'}
          </button>
        </div>
      </div>

      {loading ? (
        <SkeletonTable rows={8} />
      ) : (
        <>
          {/* KPI Summary Row */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Criteria Covered</span>
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              </div>
              <p className="mt-2 text-2xl font-semibold text-slate-900">
                {summary.coveredCriteria}
                <span className="text-sm font-normal text-slate-400">
                  {' '}
                  / {summary.totalCriteria}
                </span>
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {summary.criteriaCoveragePct}% with verified proof
              </p>
            </div>

            <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-4">
              <div className="flex items-center justify-between text-xs font-medium text-rose-700">
                <span>Zero-Evidence Gaps</span>
                <ShieldAlert className="h-4 w-4 text-rose-600" />
              </div>
              <p className="mt-2 text-2xl font-semibold text-rose-700">
                {summary.zeroGapCount}
              </p>
              <p className="mt-1 text-xs text-rose-600/80">
                Criteria with 0 verified items
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Verified Activities</span>
                <Grid3X3 className="h-4 w-4 text-slate-400" />
              </div>
              <p className="mt-2 text-2xl font-semibold text-slate-900">
                {summary.totalVerified}
                <span className="text-sm font-normal text-slate-400">
                  {' '}
                  / {summary.totalActivities}
                </span>
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Across {data?.departments?.length || 0} departments/units
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Overall Readiness</span>
                <AlertTriangle className="h-4 w-4 text-brand-500" />
              </div>
              <p className="mt-2 text-2xl font-semibold text-slate-900">
                {summary.overallReadinessPct}%
              </p>
              <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-brand-500"
                  style={{ width: `${summary.overallReadinessPct}%` }}
                />
              </div>
            </div>
          </div>

          {/* Zero-Evidence Gap Alert Banner */}
          {data?.zeroGapCriteria?.length > 0 && (
            <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-rose-800">
                <ShieldAlert className="h-4 w-4 shrink-0" />
                <span>
                  {data.zeroGapCriteria.length} Criteria Currently Have Zero Verified Evidence
                </span>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {data.zeroGapCriteria.map((g) => (
                  <span
                    key={g.key}
                    title={`Mapped activities: ${g.activityTypes.join(', ')}`}
                    className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-white px-2.5 py-1 text-xs font-medium text-rose-700"
                  >
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-rose-500">
                      {g.framework}
                    </span>
                    <span>{g.code}</span>
                    {g.totalActivities > 0 && (
                      <span className="text-[11px] text-amber-600">
                        ({g.totalActivities} unverified)
                      </span>
                    )}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Criterion × Department Heatmap */}
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="flex flex-col gap-2 border-b border-slate-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Criterion × Department Evidence Matrix
                </h2>
                <p className="text-xs text-slate-500">
                  Cell numbers show verified count (or verified / total). Hover any cell for status breakdown.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-emerald-100 border border-emerald-300" />
                  Verified
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-amber-100 border border-amber-300" />
                  Submitted (Unverified)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-rose-100 border border-rose-300" />
                  Zero Evidence Gap
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500">
                  <tr>
                    <th className="sticky left-0 z-10 bg-slate-50 px-4 py-2.5 font-medium min-w-[210px]">
                      Criterion
                    </th>
                    {(data?.departments || []).map((dept) => (
                      <th
                        key={dept}
                        className="px-2.5 py-2.5 text-center font-medium whitespace-nowrap"
                      >
                        {dept}
                      </th>
                    ))}
                    <th className="px-3 py-2.5 text-right font-medium whitespace-nowrap">
                      Verified
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleCriteria.length === 0 ? (
                    <tr>
                      <td
                        colSpan={(data?.departments?.length || 0) + 2}
                        className="px-4 py-8 text-center text-sm text-slate-500"
                      >
                        {onlyGaps
                          ? 'No zero-evidence gaps found for the selected filter.'
                          : 'No criteria configured yet. Add NAAC/NBA criteria under Checklists.'}
                      </td>
                    </tr>
                  ) : (
                    visibleCriteria.map((row) => (
                      <tr key={row.key} className="hover:bg-slate-50/60">
                        <td className="sticky left-0 z-10 bg-white px-4 py-2.5 align-middle border-r border-slate-100">
                          <div className="flex items-center gap-2">
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                                row.framework === 'NAAC'
                                  ? 'bg-slate-900 text-white'
                                  : 'bg-brand-50 text-brand-700 border border-brand-200'
                              }`}
                            >
                              {row.framework}
                            </span>
                            <span className="font-semibold text-slate-900">
                              {row.code}
                            </span>
                            {row.isZeroEvidenceGap && (
                              <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700">
                                GAP
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 truncate max-w-[200px] text-[11px] text-slate-500">
                            {row.label || row.activityTypes.join(', ')}
                          </p>
                        </td>

                        {(data?.departments || []).map((dept) => {
                          const style = getCellStyle(row.byDepartment[dept]);
                          return (
                            <td key={dept} className="px-1.5 py-2 text-center">
                              <div
                                title={style.title}
                                className={`mx-auto flex h-7 min-w-[38px] items-center justify-center rounded-md border px-1.5 text-[11px] ${style.bg}`}
                              >
                                {style.label}
                              </div>
                            </td>
                          );
                        })}

                        <td className="px-3 py-2.5 text-right font-semibold text-slate-800 whitespace-nowrap">
                          {row.totalVerified}
                          <span className="font-normal text-slate-400">
                            /{row.totalActivities}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Department & Unit Readiness Table */}
          <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
            <div className="border-b border-slate-200 px-4 py-3">
              <h2 className="text-sm font-semibold text-slate-900">
                Department & Unit Readiness Breakdown
              </h2>
            </div>
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Department / Unit</th>
                  <th className="px-4 py-3 font-medium text-right">Total</th>
                  <th className="px-4 py-3 font-medium text-right">Verified</th>
                  <th className="px-4 py-3 font-medium text-right">Pending Review</th>
                  <th className="px-4 py-3 font-medium text-right">Missing Docs</th>
                  <th className="px-4 py-3 font-medium text-right">Returned</th>
                  <th className="px-4 py-3 font-medium">Readiness</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data?.departmentSummary || []).map((d) => (
                  <tr key={d.department} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {d.department}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-700">{d.total}</td>
                    <td className="px-4 py-3 text-right font-medium text-emerald-700">
                      {d.verified}
                    </td>
                    <td className="px-4 py-3 text-right text-blue-700">
                      {d.pendingReview}
                    </td>
                    <td className="px-4 py-3 text-right text-amber-700">
                      {d.missingDocs}
                    </td>
                    <td className="px-4 py-3 text-right text-rose-700">
                      {d.returned}
                    </td>
                    <td className="px-4 py-3 w-44">
                      <div className="flex items-center gap-2">
                        <div className="h-2 flex-1 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-brand-500"
                            style={{ width: `${d.readinessPct}%` }}
                          />
                        </div>
                        <span className="text-xs font-medium text-slate-700 w-9 text-right">
                          {d.readinessPct}%
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
