import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import api from '../api/client';
import { SkeletonTable } from '../components/SkeletonBlock';

export default function DepartmentStatusPage() {
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/activities/overview/stats')
      .then((res) => setDepartments(res.data.departmentBreakdown || []))
      .catch(() => toast.error('Failed to load department status'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">
          Department & Unit Readiness Status
        </h1>
        <p className="text-sm text-slate-500">
          Live breakdown across academic programmes (CSE, CSD, AIML, ECE, EEE, Mechanical, Civil) and institutional common units.
        </p>
      </div>

      {loading ? (
        <SkeletonTable rows={8} />
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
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
              {departments.map((d) => (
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
      )}
    </div>
  );
}
