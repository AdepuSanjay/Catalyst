import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  Users,
  ArrowUpRight,
  UserPlus,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/client';
import { SkeletonCard, SkeletonTable } from '../components/SkeletonBlock';

export default function OverviewPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/activities/overview/stats')
      .then((res) => setStats(res.data))
      .catch(() => toast.error('Failed to load overview metrics'))
      .finally(() => setLoading(false));
  }, []);

  if (loading || !stats) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
        <SkeletonTable rows={6} />
      </div>
    );
  }

  const { summary, departmentBreakdown } = stats;
  const activeDepts = departmentBreakdown.filter((d) => d.total > 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            Accreditation Readiness Overview
          </h1>
          <p className="text-sm text-slate-500">
            Live year-round evidence tracking across NAAC, NBA, and NIRF checklists.
          </p>
        </div>
        <Link
          to="/reports"
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 self-start"
        >
          Export Reports <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Verified Readiness</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-slate-900">
            {summary.readinessPct}%
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {summary.verified} of {summary.totalActivities} activities verified
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Pending Coordinator Review</span>
            <Clock className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-slate-900">
            {summary.pendingReview}
          </p>
          <Link
            to="/review"
            className="mt-1 inline-block text-xs font-medium text-brand-600 hover:underline"
          >
            Open review queue →
          </Link>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Missing / Returned</span>
            <AlertTriangle className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-slate-900">
            {summary.missingDocuments + summary.returned}
          </p>
          <Link
            to="/missing"
            className="mt-1 inline-block text-xs font-medium text-amber-700 hover:underline"
          >
            {summary.missingDocuments} missing • {summary.returned} returned →
          </Link>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Registered WhatsApp Faculty</span>
            <Users className="h-4 w-4 text-slate-600" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-slate-900">
            {summary.activeFacultyCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Active zero-login submitters
          </p>
        </div>
      </div>

      {/* Unknown Numbers Alert */}
      {summary.unknownPendingCount > 0 && (
        <div className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <UserPlus className="h-5 w-5 text-amber-700 shrink-0" />
            <p className="text-sm text-amber-900">
              <span className="font-semibold">
                {summary.unknownPendingCount} unregistered WhatsApp number(s)
              </span>{' '}
              messaged the college bot and need Admin identity verification.
            </p>
          </div>
          <Link
            to="/faculty"
            className="rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-800 shrink-0"
          >
            Verify Now
          </Link>
        </div>
      )}

      {/* Department Readiness Bars */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-slate-900">
            Department Readiness Progress
          </h2>
          <Link
            to="/departments"
            className="text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            View full matrix →
          </Link>
        </div>

        {activeDepts.length === 0 ? (
          <p className="text-sm text-slate-500">
            No department submissions recorded yet.
          </p>
        ) : (
          <div className="space-y-4">
            {activeDepts.map((dept) => (
              <div key={dept.department}>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-medium text-slate-900">
                    {dept.department}
                  </span>
                  <span className="text-slate-500">
                    {dept.verified}/{dept.total} verified ({dept.readinessPct}%)
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-brand-500 transition-all"
                    style={{ width: `${dept.readinessPct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
