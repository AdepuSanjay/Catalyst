import React, { useState } from 'react';
import { FileSpreadsheet, FileText, Download } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/client';

const DEPTS = [
  'ALL',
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

export default function ReportsPage() {
  const [department, setDepartment] = useState('ALL');
  const [framework, setFramework] = useState('ALL');
  const [status, setStatus] = useState('ALL');
  const [academicYear, setAcademicYear] = useState('2026-27');
  const [downloading, setDownloading] = useState(null);

  const downloadReport = async (format) => {
    setDownloading(format);
    try {
      const res = await api.get('/reports', {
        params: { format, department, framework, status, academicYear },
        responseType: 'blob',
      });
      const blob = new Blob([res.data], {
        type:
          format === 'pdf'
            ? 'application/pdf'
            : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `accreditation_report_${framework}_${academicYear}.${
        format === 'pdf' ? 'pdf' : 'xlsx'
      }`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success(`${format.toUpperCase()} report downloaded`);
    } catch {
      toast.error('Failed to generate report');
    } finally {
      setDownloading(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">
          Accreditation Reports (Excel & PDF)
        </h1>
        <p className="text-sm text-slate-500">
          Export audit-ready evidence summaries filtered by framework (NAAC, NBA, NIRF), department, and verification status.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-5 max-w-3xl">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Framework
            </label>
            <select
              value={framework}
              onChange={(e) => setFramework(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="ALL">All Frameworks (NAAC + NBA + NIRF)</option>
              <option value="NAAC">NAAC Only</option>
              <option value="NBA">NBA Only (Programme-Specific)</option>
              <option value="NIRF">NIRF Only</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Department / Unit
            </label>
            <select
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {DEPTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Verification Status
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="ALL">All Statuses</option>
              <option value="Verified">Verified Only (Audit-Ready)</option>
              <option value="Pending Review">Pending Review</option>
              <option value="Missing Documents">Missing Documents</option>
              <option value="Returned for Correction">Returned for Correction</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Academic Year
            </label>
            <input
              type="text"
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              placeholder="2026-27 or ALL"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-3 pt-2">
          <button
            disabled={downloading === 'excel'}
            onClick={() => downloadReport('excel')}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-400" />
            {downloading === 'excel' ? 'Generating Excel...' : 'Download Excel (.xlsx)'}
            <Download className="h-3.5 w-3.5" />
          </button>

          <button
            disabled={downloading === 'pdf'}
            onClick={() => downloadReport('pdf')}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
          >
            <FileText className="h-4 w-4 text-brand-500" />
            {downloading === 'pdf' ? 'Generating PDF...' : 'Download PDF (.pdf)'}
            <Download className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
