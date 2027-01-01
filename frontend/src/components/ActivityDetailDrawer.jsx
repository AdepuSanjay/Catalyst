import React, { useEffect, useState } from 'react';
import {
  X,
  FileText,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Clock,
  RotateCcw,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/client';
import StatusBadge from './StatusBadge';
import { useAuth } from '../context/AuthContext';

export default function ActivityDetailDrawer({ activityId, onClose, onUpdated }) {
  const { canReview } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadDetail = async () => {
    setLoading(true);
    try {
      const res = await api.get(`/activities/${activityId}`);
      setData(res.data);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to load evidence details');
      onClose();
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activityId) loadDetail();
  }, [activityId]);

  const handleReview = async (action) => {
    if ((action === 'RETURN' || action === 'REJECT') && !comment.trim()) {
      toast.error('Please enter a review comment before returning or rejecting.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.patch(`/activities/${activityId}/review`, {
        action,
        comment: comment.trim(),
      });
      const notified = Boolean(res.data?.whatsappNotified);
      toast.success(
        action === 'APPROVE'
          ? notified
            ? 'Verified & faculty notified on WhatsApp'
            : 'Activity marked as Verified'
          : notified
          ? 'Returned for correction & faculty notified on WhatsApp'
          : 'Activity returned to faculty for correction'
      );
      setComment('');
      await loadDetail();
      if (onUpdated) onUpdated();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Review action failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-slate-900/40" onClick={onClose} />
      <div className="relative z-10 flex h-full w-full max-w-2xl flex-col bg-white border-l border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">
            Evidence Record
          </h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {loading || !data ? (
            <div className="space-y-4">
              <div className="h-6 w-2/3 rounded skeleton-shimmer" />
              <div className="h-24 w-full rounded-xl skeleton-shimmer" />
              <div className="h-32 w-full rounded-xl skeleton-shimmer" />
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
                    {data.activity.type} • {data.activity.department} •{' '}
                    {data.activity.academicYear}
                  </span>
                  <h3 className="mt-1 text-lg font-semibold text-slate-900">
                    {data.activity.title || '(Untitled Activity)'}
                  </h3>
                </div>
                <StatusBadge status={data.activity.status} />
              </div>

              {/* Metadata Grid */}
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
                <div>
                  <p className="text-xs text-slate-500">Date</p>
                  <p className="font-medium text-slate-900">
                    {data.activity.date || '-'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Participants</p>
                  <p className="font-medium text-slate-900">
                    {data.activity.participants ?? '-'}
                  </p>
                </div>
                <div className="col-span-2">
                  <p className="text-xs text-slate-500">Resource Person / Org</p>
                  <p className="font-medium text-slate-900">
                    {data.activity.resourcePerson || '-'}
                  </p>
                </div>
                <div className="col-span-2">
                  <p className="text-xs text-slate-500">Submitted By (WhatsApp)</p>
                  <p className="font-medium text-slate-900">
                    {data.activity.submittedBy?.name} (
                    {data.activity.submittedBy?.employeeId}) • +
                    {data.activity.submittedBy?.whatsappNumber}
                  </p>
                </div>
              </div>

              {/* Criteria Mapping */}
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                  Mapped Criteria (Separate Frameworks)
                </h4>
                <div className="flex flex-wrap gap-2">
                  {data.criteria.naac.map((c) => (
                    <span
                      key={`naac-${c}`}
                      className="rounded-md bg-slate-900 px-2.5 py-1 text-xs font-medium text-white"
                    >
                      NAAC: {c}
                    </span>
                  ))}
                  {data.criteria.nba.map((c, i) => (
                    <span
                      key={`nba-${i}`}
                      className="rounded-md bg-brand-50 border border-brand-200 px-2.5 py-1 text-xs font-medium text-brand-700"
                    >
                      NBA ({c.programme}): {c.code}
                    </span>
                  ))}
                  {data.criteria.nirf.map((c) => (
                    <span
                      key={`nirf-${c}`}
                      className="rounded-md bg-slate-100 border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700"
                    >
                      NIRF: {c}
                    </span>
                  ))}
                </div>
              </div>

              {/* Checklist Completeness */}
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                  Required Document Checklist
                </h4>
                {data.completeness.photoOnlyWarning && (
                  <div className="mb-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                    {data.completeness.photoOnlyWarning}
                  </div>
                )}
                <div className="space-y-1.5">
                  {data.completeness.satisfiedDocs.map((item) => (
                    <div
                      key={item.docType}
                      className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs"
                    >
                      <span className="flex items-center gap-2 font-medium text-slate-800">
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        {item.docType}
                      </span>
                      <span className="text-slate-500">
                        {item.status === 'NOT_APPLICABLE'
                          ? `N/A: ${item.reason}`
                          : 'Uploaded'}
                      </span>
                    </div>
                  ))}
                  {data.completeness.missingDocs.map((doc) => (
                    <div
                      key={doc}
                      className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs"
                    >
                      <span className="flex items-center gap-2 font-medium text-amber-900">
                        <AlertCircle className="h-4 w-4 text-amber-600" />
                        {doc}
                      </span>
                      <span className="font-medium text-amber-700">Missing</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Uploaded Files (Private Cloudinary Signed Links) */}
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                  Uploaded Evidence Files ({data.evidence.length})
                </h4>
                {data.evidence.length === 0 ? (
                  <p className="text-sm text-slate-500">No files uploaded yet.</p>
                ) : (
                  <div className="divide-y divide-slate-200 rounded-xl border border-slate-200">
                    {data.evidence.map((ev) => (
                      <div
                        key={ev._id}
                        className="flex items-center justify-between px-4 py-3 text-sm"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <FileText className="h-4 w-4 text-slate-400 shrink-0" />
                          <div className="min-w-0">
                            <p className="font-medium text-slate-900 truncate">
                              {ev.docType}
                            </p>
                            <p className="text-xs text-slate-500 truncate">
                              {ev.fileName} •{' '}
                              {new Date(ev.uploadedAt).toLocaleString('en-IN')}
                            </p>
                          </div>
                        </div>
                        {ev.signedUrl ? (
                          <a
                            href={ev.signedUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 shrink-0"
                          >
                            View <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : (
                          <span className="text-[11px] text-slate-400 shrink-0">
                            Seed sample
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Coordinator Verification Panel */}
              {canReview && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                    Coordinator Verification Action
                  </h4>
                  <textarea
                    rows={2}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Add verification note or correction instructions for faculty..."
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      disabled={submitting}
                      onClick={() => handleReview('APPROVE')}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-4 w-4" /> Approve & Mark Verified
                    </button>
                    <button
                      disabled={submitting}
                      onClick={() => handleReview('RETURN')}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50"
                    >
                      <RotateCcw className="h-4 w-4" /> Return for Correction
                    </button>
                  </div>
                </div>
              )}

              {/* Audit Trail */}
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                  Review Audit History
                </h4>
                {data.reviews.length === 0 ? (
                  <p className="text-xs text-slate-500">No review actions recorded yet.</p>
                ) : (
                  <div className="space-y-2">
                    {data.reviews.map((rev) => (
                      <div
                        key={rev._id}
                        className="rounded-lg border border-slate-200 p-3 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-slate-900">
                            {rev.action} — {rev.reviewerId?.name} (
                            {rev.reviewerId?.role?.replace(/_/g, ' ')})
                          </span>
                          <span className="flex items-center gap-1 text-slate-400">
                            <Clock className="h-3 w-3" />
                            {new Date(rev.time).toLocaleString('en-IN')}
                          </span>
                        </div>
                        {rev.comment && (
                          <p className="mt-1 text-slate-600">{rev.comment}</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
