import React, { useEffect, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/client';
import { SkeletonTable } from '../components/SkeletonBlock';
import { useAuth } from '../context/AuthContext';

export default function ChecklistsPage() {
  const { canEditChecklists, isAdmin } = useAuth();
  const [types, setTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    name: '',
    description: '',
    requiredDocsText: '',
    optionalDocsText: '',
    naacText: '',
    nbaText: '',
    nirfText: '',
  });

  const loadTypes = async () => {
    setLoading(true);
    try {
      const res = await api.get('/activity-types');
      setTypes(res.data.activityTypes || []);
    } catch {
      toast.error('Failed to load checklists');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTypes();
  }, []);

  const parseCsv = (val) =>
    val
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

  // Format for NBA input: "CSE:C2.2, ECE:C2.2, ALL:C4.5"
  const parseNba = (val) =>
    val
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((entry) => {
        const [programme, code] = entry.split(':').map((p) => p.trim());
        return { programme: programme || 'ALL', code: code || entry, label: '' };
      });

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await api.post('/activity-types', {
        name: form.name,
        description: form.description,
        requiredDocs: parseCsv(form.requiredDocsText),
        optionalDocs: parseCsv(form.optionalDocsText),
        criteria: {
          naac: parseCsv(form.naacText),
          nba: parseNba(form.nbaText),
          nirf: parseCsv(form.nirfText),
        },
      });
      toast.success('Activity checklist saved');
      setShowForm(false);
      setForm({
        name: '',
        description: '',
        requiredDocsText: '',
        optionalDocsText: '',
        naacText: '',
        nbaText: '',
        nirfText: '',
      });
      loadTypes();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to save checklist');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this activity checklist?')) return;
    try {
      await api.delete(`/activity-types/${id}`);
      toast.success('Checklist removed');
      loadTypes();
    } catch {
      toast.error('Failed to delete checklist');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            Activity Checklists & Criteria Rules
          </h1>
          <p className="text-sm text-slate-500">
            Admin-configurable checklists and separate NAAC, programme-specific NBA, and NIRF mappings (never hardcoded).
          </p>
        </div>
        {canEditChecklists && (
          <button
            onClick={() => setShowForm(!showForm)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 self-start"
          >
            <Plus className="h-4 w-4" /> New Checklist
          </button>
        )}
      </div>

      {showForm && canEditChecklists && (
        <form
          onSubmit={handleCreate}
          className="rounded-xl border border-slate-200 bg-white p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Create Activity Checklist
            </h2>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-slate-400 hover:text-slate-600"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              required
              placeholder="Activity Name (e.g. Hackathon)"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              placeholder="Short Description"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              required
              placeholder="Required Docs (comma-separated: Circular, Report, Photos, Attendance)"
              value={form.requiredDocsText}
              onChange={(e) =>
                setForm({ ...form, requiredDocsText: e.target.value })
              }
              className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              placeholder="Optional Docs (comma-separated: Feedback, Certificates)"
              value={form.optionalDocsText}
              onChange={(e) =>
                setForm({ ...form, optionalDocsText: e.target.value })
              }
              className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              placeholder="NAAC Criteria (comma-separated: Criterion 3.2, Criterion 5.1)"
              value={form.naacText}
              onChange={(e) => setForm({ ...form, naacText: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              placeholder="NBA Programme Criteria (e.g. CSE:C2.2, CSD:C2.2)"
              value={form.nbaText}
              onChange={(e) => setForm({ ...form, nbaText: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              placeholder="NIRF Tags (comma-separated: TLR, RP, GO, OI)"
              value={form.nirfText}
              onChange={(e) => setForm({ ...form, nirfText: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-brand-500 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-600"
          >
            Save Checklist
          </button>
        </form>
      )}

      {loading ? (
        <SkeletonTable rows={5} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {types.map((t) => (
            <div
              key={t._id}
              className="rounded-xl border border-slate-200 bg-white p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    {t.name}
                  </h3>
                  {t.description && (
                    <p className="text-xs text-slate-500 mt-0.5">{t.description}</p>
                  )}
                </div>
                {isAdmin && (
                  <button
                    onClick={() => handleDelete(t._id)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>

              <div className="text-xs space-y-1.5">
                <p className="font-medium text-slate-700">
                  Required:{' '}
                  <span className="font-normal text-slate-600">
                    {t.requiredDocs.join(', ')}
                  </span>
                </p>
                {t.optionalDocs?.length > 0 && (
                  <p className="font-medium text-slate-700">
                    Optional:{' '}
                    <span className="font-normal text-slate-600">
                      {t.optionalDocs.join(', ')}
                    </span>
                  </p>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5 pt-1">
                {t.criteria?.naac?.map((c) => (
                  <span
                    key={`naac-${c}`}
                    className="rounded bg-slate-900 px-2 py-0.5 text-[11px] font-medium text-white"
                  >
                    NAAC: {c}
                  </span>
                ))}
                {t.criteria?.nba?.map((c, idx) => (
                  <span
                    key={`nba-${idx}`}
                    className="rounded bg-brand-50 border border-brand-200 px-2 py-0.5 text-[11px] font-medium text-brand-700"
                  >
                    NBA ({c.programme}): {c.code}
                  </span>
                ))}
                {t.criteria?.nirf?.map((c) => (
                  <span
                    key={`nirf-${c}`}
                    className="rounded bg-slate-100 border border-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                  >
                    NIRF: {c}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
