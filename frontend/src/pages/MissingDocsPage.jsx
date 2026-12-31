import React, { useEffect, useState } from 'react';
import { BellRing, Eye, AlertTriangle } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/client';
import StatusBadge from '../components/StatusBadge';
import { SkeletonTable } from '../components/SkeletonBlock';
import ActivityDetailDrawer from '../components/ActivityDetailDrawer';
import { useAuth } from '../context/AuthContext';

export default function MissingDocsPage() {
  const { canReview } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [remindingId, setRemindingId] = useState(null);
  const [selectedId, setSelectedId] = useState(null);

  const loadMissing = async () => {
    setLoading(true);
    try {
      const [missingRes, returnedRes] = await Promise.all([
        api.get('/activities', { params: { status: 'Missing Documents' } }),
        api.get('/activities', { params: { status: 'Returned for Correction' } }),
      ]);
      setItems([
        ...(missingRes.data.activities || []),
        ...(returnedRes.data.activities || []),
      ]);
    } catch {
      toast.error('Failed to load missing document records');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMissing();
  }, []);

  const triggerReminder = async (activityId = null) => {
    setRemindingId(activityId || 'ALL');
    try {
      const res = await api.post('/reports/reminders/trigger', {
        activityId,
        force: Boolean(activityId),
      });
      toast.success(
        `Reminder run complete: ${res.data.sent} sent, ${res.data.skipped} skipped`
      );
      loadMissing();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Reminder trigger failed');
    } finally {
      setRemindingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            Missing Documents & Returned Items
          </h1>
          <p className="text-sm text-slate-500">
            Incomplete submissions flagged by deterministic checklists. Reminders respect Meta&apos;s 24-hour window.
          </p>
        </div>
        {canReview && (
          <button
            disabled={remindingId === 'ALL'}
            onClick={() => triggerReminder(null)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-600 disabled:opacity-50 self-start"
          >
            <BellRing className="h-3.5 w-3.5" />
            {remindingId === 'ALL' ? 'Sending...' : 'Run Scheduled Reminders Now'}
          </button>
        )}
      </div>

      {loading ? (
        <SkeletonTable rows={5} />
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No activities are missing required documents right now.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((act) => (
            <div
              key={act._id}
              className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <StatusBadge status={act.status} />
                  <span className="text-xs font-medium text-slate-600">
                    {act.department} • {act.type}
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-slate-900">
                  {act.title}
                </h3>
                <p className="text-xs text-slate-500">
                  Faculty: {act.submittedBy?.name} (+{act.submittedBy?.whatsappNumber})
                </p>
                {act.missingDocs?.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {act.missingDocs.map((doc) => (
                      <span
                        key={doc}
                        className="inline-flex items-center gap-1 rounded-md bg-amber-50 border border-amber-200 px-2 py-0.5 text-[11px] font-medium text-amber-800"
                      >
                        <AlertTriangle className="h-3 w-3" /> Missing: {doc}
                      </span>
                    ))}
                  </div>
                )}
                {act.latestReviewComment && (
                  <p className="text-xs text-rose-700 pt-1">
                    Reviewer note: {act.latestReviewComment}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => setSelectedId(act._id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Eye className="h-3.5 w-3.5" /> Inspect
                </button>
                {canReview && (
                  <button
                    disabled={remindingId === act._id}
                    onClick={() => triggerReminder(act._id)}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    <BellRing className="h-3.5 w-3.5" />
                    {remindingId === act._id ? 'Sending...' : 'Remind'}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {selectedId && (
        <ActivityDetailDrawer
          activityId={selectedId}
          onClose={() => setSelectedId(null)}
          onUpdated={loadMissing}
        />
      )}
    </div>
  );
}
