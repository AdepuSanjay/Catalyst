import React, { useEffect, useState } from 'react';
import { Plus, Trash2, UserCheck, X } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/client';
import { SkeletonTable } from '../components/SkeletonBlock';
import { useAuth } from '../context/AuthContext';

const DEPTS = [
  'CSE',
  'CSD',
  'AIML',
  'ECE',
  'EEE',
  'Mechanical',
  'Civil',
  'Physical Education',
  'Training & Placement',
  'Library',
  'Exam Cell',
  'R&D',
  'NSS',
  'Administration',
  'IQAC',
];

export default function FacultyPage() {
  const { isAdmin } = useAuth();
  const [faculty, setFaculty] = useState([]);
  const [unknowns, setUnknowns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    name: '',
    employeeId: '',
    department: 'CSD',
    role: 'Assistant Professor',
    whatsappNumber: '',
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [facRes, unkRes] = await Promise.all([
        api.get('/faculty'),
        isAdmin ? api.get('/faculty/unknown') : Promise.resolve({ data: { unknownNumbers: [] } }),
      ]);
      setFaculty(facRes.data.faculty || []);
      setUnknowns(unkRes.data.unknownNumbers || []);
    } catch {
      toast.error('Failed to load faculty directory');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [isAdmin]);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await api.post('/faculty', form);
      toast.success('Faculty member registered for Zero-Login WhatsApp');
      setShowForm(false);
      setForm({
        name: '',
        employeeId: '',
        department: 'CSD',
        role: 'Assistant Professor',
        whatsappNumber: '',
      });
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to add faculty');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Remove this faculty member from the WhatsApp master list?')) return;
    try {
      await api.delete(`/faculty/${id}`);
      toast.success('Faculty member removed');
      loadData();
    } catch {
      toast.error('Failed to delete faculty member');
    }
  };

  const prefillFromUnknown = (unk) => {
    setForm({
      name: unk.profileName || '',
      employeeId: '',
      department: 'CSD',
      role: 'Assistant Professor',
      whatsappNumber: unk.whatsappNumber,
    });
    setShowForm(true);
  };

  const dismissUnknown = async (id) => {
    try {
      await api.patch(`/faculty/unknown/${id}/dismiss`);
      toast.success('Unknown number dismissed');
      loadData();
    } catch {
      toast.error('Failed to dismiss');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            Faculty WhatsApp Master List
          </h1>
          <p className="text-sm text-slate-500">
            Registered numbers are automatically recognized by the WhatsApp bot — no login required.
          </p>
        </div>
        {isAdmin && (
          <button
            onClick={() => setShowForm(!showForm)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 self-start"
          >
            <Plus className="h-4 w-4" /> Register Faculty
          </button>
        )}
      </div>

      {/* Add Faculty Form */}
      {showForm && isAdmin && (
        <form
          onSubmit={handleCreate}
          className="rounded-xl border border-slate-200 bg-white p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Add Faculty to WhatsApp Master List
            </h2>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-slate-400 hover:text-slate-600"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <input
              required
              placeholder="Full Name (e.g. Prof. Anitha Sharma)"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              required
              placeholder="Employee ID (e.g. TKR-CSD-105)"
              value={form.employeeId}
              onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <select
              value={form.department}
              onChange={(e) => setForm({ ...form, department: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              {DEPTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <input
              placeholder="Designation (e.g. Assistant Professor)"
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              required
              placeholder="WhatsApp Number (e.g. 919848011101)"
              value={form.whatsappNumber}
              onChange={(e) =>
                setForm({ ...form, whatsappNumber: e.target.value })
              }
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-brand-500 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-600"
          >
            Save Faculty Member
          </button>
        </form>
      )}

      {/* Unknown Numbers Queue (Section 11) */}
      {isAdmin && unknowns.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-5 space-y-3">
          <h2 className="text-sm font-semibold text-amber-900">
            Unregistered WhatsApp Numbers Awaiting Identity Verification ({unknowns.length})
          </h2>
          <div className="space-y-2">
            {unknowns.map((u) => (
              <div
                key={u._id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-amber-200 bg-white px-4 py-3 text-xs"
              >
                <div>
                  <p className="font-semibold text-slate-900">
                    +{u.whatsappNumber} {u.profileName ? `(${u.profileName})` : ''}
                  </p>
                  <p className="text-slate-500">
                    Last message: &ldquo;{u.lastMessagePreview}&rdquo; • {u.messageCount} msg(s)
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => prefillFromUnknown(u)}
                    className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1.5 font-semibold text-white hover:bg-emerald-700"
                  >
                    <UserCheck className="h-3.5 w-3.5" /> Verify & Register
                  </button>
                  <button
                    onClick={() => dismissUnknown(u._id)}
                    className="rounded-md border border-slate-200 px-2.5 py-1.5 font-medium text-slate-600 hover:bg-slate-50"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Registered Faculty Table */}
      {loading ? (
        <SkeletonTable rows={6} />
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Employee ID</th>
                <th className="px-4 py-3 font-medium">Department</th>
                <th className="px-4 py-3 font-medium">WhatsApp Number</th>
                <th className="px-4 py-3 font-medium">Status</th>
                {isAdmin && <th className="px-4 py-3 font-medium text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {faculty.map((f) => (
                <tr key={f._id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{f.name}</p>
                    <p className="text-xs text-slate-500">{f.role}</p>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{f.employeeId}</td>
                  <td className="px-4 py-3 text-slate-700">{f.department}</td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-700">
                    +{f.whatsappNumber}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                        f.active
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {f.active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  {isAdmin && (
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => handleDelete(f._id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
