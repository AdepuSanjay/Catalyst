import React, { useEffect, useState } from 'react';
import { ClipboardCheck, Eye } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/client';
import StatusBadge from '../components/StatusBadge';
import { SkeletonTable } from '../components/SkeletonBlock';
import ActivityDetailDrawer from '../components/ActivityDetailDrawer';
import { useAuth } from '../context/AuthContext';

export default function ReviewQueuePage() {
  const { canReview } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState(null);

  const loadQueue = async () => {
    setLoading(true);
    try {
      const res = await api.get('/activities', {
        params: { status: 'Pending Review' },
      });
      setItems(res.data.activities || []);
    } catch {
      toast.error('Failed to load review queue');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadQueue();
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">
          Coordinator Review Queue
        </h1>
        <p className="text-sm text-slate-500">
          Only authorised IQAC / NBA Coordinators and Admins can approve evidence as Verified.
        </p>
      </div>

      {!canReview && (
        <div className="rounded-xl border border-slate-200 bg-slate-100 p-4 text-xs text-slate-700">
          You are viewing the review queue in read-only mode. Only IQAC Coordinators, NBA Coordinators, or Admins can mark records Verified.
        </div>
      )}

      {loading ? (
        <SkeletonTable rows={5} />
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center space-y-2">
          <ClipboardCheck className="h-8 w-8 text-emerald-600 mx-auto" />
          <p className="text-sm font-medium text-slate-900">
            Review queue is clear
          </p>
          <p className="text-xs text-slate-500">
            All complete submissions have been reviewed.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((act) => (
            <div
              key={act._id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-semibold text-brand-600">
                    {act.department}
                  </span>
                  <span className="text-xs text-slate-400">•</span>
                  <span className="text-xs text-slate-500">{act.type}</span>
                  <StatusBadge status={act.status} />
                </div>
                <h3 className="text-sm font-semibold text-slate-900">
                  {act.title}
                </h3>
                <p className="text-xs text-slate-500">
                  Submitted by {act.submittedBy?.name} on {act.date} •{' '}
                  {act.evidenceCount} files attached
                </p>
              </div>
              <button
                onClick={() => setSelectedId(act._id)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 self-start sm:self-center shrink-0"
              >
                <Eye className="h-3.5 w-3.5" /> Inspect & Verify
              </button>
            </div>
          ))}
        </div>
      )}

      {selectedId && (
        <ActivityDetailDrawer
          activityId={selectedId}
          onClose={() => setSelectedId(null)}
          onUpdated={loadQueue}
        />
      )}
    </div>
  );
}
