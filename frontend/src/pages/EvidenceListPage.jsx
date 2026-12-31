import React, { useEffect, useState } from 'react';
import { Search, Eye } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/client';
import StatusBadge from '../components/StatusBadge';
import { SkeletonTable } from '../components/SkeletonBlock';
import ActivityDetailDrawer from '../components/ActivityDetailDrawer';

const STATUS_OPTIONS = [
  'ALL',
  'Verified',
  'Pending Review',
  'Missing Documents',
  'Returned for Correction',
  'Draft',
];

const FRAMEWORK_OPTIONS = ['ALL', 'NAAC', 'NBA', 'NIRF'];

export default function EvidenceListPage() {
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('ALL');
  const [framework, setFramework] = useState('ALL');
  const [selectedId, setSelectedId] = useState(null);

  const loadActivities = async () => {
    setLoading(true);
    try {
      const res = await api.get('/activities', {
        params: {
          status,
          framework,
          search: search.trim() || undefined,
        },
      });
      setActivities(res.data.activities || []);
    } catch {
      toast.error('Failed to load evidence records');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadActivities();
  }, [status, framework]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Evidence List</h1>
        <p className="text-sm text-slate-500">
          Browse, filter, and inspect all faculty WhatsApp submissions and mapped NAAC / NBA / NIRF criteria.
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadActivities()}
            placeholder="Search by title, resource person, or type (press Enter)..."
            className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
          />
        </div>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
        >
          {STATUS_OPTIONS.map((opt) => (
            <option key={opt} value={opt}>
              Status: {opt}
            </option>
          ))}
        </select>
        <select
          value={framework}
          onChange={(e) => setFramework(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
        >
          {FRAMEWORK_OPTIONS.map((opt) => (
            <option key={opt} value={opt}>
              Framework: {opt}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <SkeletonTable rows={6} />
      ) : activities.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No evidence records match your current filters.
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">Activity</th>
                <th className="px-4 py-3 font-medium">Dept</th>
                <th className="px-4 py-3 font-medium">Faculty</th>
                <th className="px-4 py-3 font-medium">Criteria</th>
                <th className="px-4 py-3 font-medium">Files</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {activities.map((act) => (
                <tr key={act._id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">
                      {act.title || '(Untitled)'}
                    </p>
                    <p className="text-xs text-slate-500">
                      {act.type} • {act.date || 'No date'}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                    {act.department}
                  </td>
                  <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                    {act.submittedBy?.name || '-'}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {act.criteria?.naac?.slice(0, 2).map((c) => (
                        <span
                          key={c}
                          className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-700"
                        >
                          NAAC {c}
                        </span>
                      ))}
                      {act.criteria?.nba?.slice(0, 1).map((c, i) => (
                        <span
                          key={i}
                          className="rounded bg-brand-50 px-1.5 py-0.5 text-[11px] font-medium text-brand-700"
                        >
                          NBA {c.code}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                    {act.evidenceCount}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={act.status} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => setSelectedId(act._id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                    >
                      <Eye className="h-3.5 w-3.5" /> View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selectedId && (
        <ActivityDetailDrawer
          activityId={selectedId}
          onClose={() => setSelectedId(null)}
          onUpdated={loadActivities}
        />
      )}
    </div>
  );
}
