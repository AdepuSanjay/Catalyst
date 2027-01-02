import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  LayoutDashboard,
  FolderCheck,
  ClipboardCheck,
  AlertTriangle,
  Building2,
  Users,
  ListChecks,
  FileSpreadsheet,
  MessageSquare,
  ShieldCheck,
  CheckCircle2,
  Award,
} from 'lucide-react';

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Faculty Submit on WhatsApp (Zero Login)',
    description:
      'Registered faculty text "Hi" to the college WhatsApp bot, pick an activity type, enter event details, and send photos or PDFs. No web login or password required.',
    icon: MessageSquare,
  },
  {
    step: '02',
    title: 'Coordinators Verify on Dashboard',
    description:
      'IQAC, NBA Coordinators, and HODs inspect signed evidence files in the Review Queue and click Approve or Return for Correction—instantly notifying the faculty on WhatsApp.',
    icon: ShieldCheck,
  },
  {
    step: '03',
    title: 'Close Gaps & Export Audit Dossiers',
    description:
      'The Principal and IQAC monitor missing evidence in Department Status and export audit-ready Excel or PDF reports in one click.',
    icon: CheckCircle2,
  },
];

const FRAMEWORK_GUIDE = [
  {
    badge: 'NAAC',
    badgeClass: 'bg-slate-900 text-white',
    scope: 'Whole College',
    meaning:
      'Measures overall college quality across all departments and common units.',
    examples: [
      'NAAC 1.3 → Industrial Visits & Field Trips',
      'NAAC 3.2 → Technical Workshops & Seminars',
      'NAAC 3.3 → Research Publications',
      'NAAC 3.5 → MoUs & Collaborations',
      'NAAC 5.1 / 5.2 → Skill Programs & Placements',
    ],
  },
  {
    badge: 'NBA',
    badgeClass: 'bg-brand-50 text-brand-700 border border-brand-200',
    scope: 'Per Department (CSE, CSD, ECE...)',
    meaning:
      'Measures each individual engineering programme separately for technical quality.',
    examples: [
      'NBA C2.2 → Beyond-Syllabus Workshops',
      'NBA C2.2.4 → Industrial Exposure / Visits',
      'NBA C2.2.5 → Industry Linkages & MoUs',
      'NBA C4.5 → Student Placements & Higher Studies',
      'NBA C5.8 → Faculty Research & Publications',
    ],
  },
  {
    badge: 'NIRF',
    badgeClass: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
    scope: 'National Ranking',
    meaning:
      'Annual national ranking metrics automatically tagged from the same activities—no extra work for faculty.',
    examples: [
      'Automatically collects Placements, Publications, Workshops, and Outreach counts',
      'Exportable anytime from the Reports page',
    ],
  },
];

const PAGE_GUIDES = [
  {
    to: '/',
    title: 'Overview',
    icon: LayoutDashboard,
    who: 'All Roles',
    summary: 'College-wide snapshot of total submissions, verified count, pending reviews, and recent activity.',
    actions: [
      'Check overall accreditation progress at a glance',
      'Spot pending reviews and missing-document counts immediately',
    ],
  },
  {
    to: '/evidence',
    title: 'Evidence List',
    icon: FolderCheck,
    who: 'All Roles',
    summary: 'Complete searchable repository of every faculty WhatsApp submission and its mapped NAAC / NBA / NIRF criteria.',
    actions: [
      'Filter by status, department, academic year, or framework',
      'Click any activity to inspect signed photos/PDFs and review history',
    ],
  },
  {
    to: '/review',
    title: 'Review Queue',
    icon: ClipboardCheck,
    who: 'IQAC, NBA Coord, Admin',
    summary: 'Focused queue of complete submissions waiting for official coordinator verification.',
    actions: [
      'Approve valid evidence to mark it Verified (notifies faculty on WhatsApp)',
      'Return incomplete records with a remark and one-tap Re-upload button',
    ],
  },
  {
    to: '/missing',
    title: 'Missing Docs',
    icon: AlertTriangle,
    who: 'IQAC, NBA Coord, HOD',
    summary: 'Tracks activities missing required checklist documents (such as Circular, Attendance, or Report).',
    actions: [
      'See exact missing files per activity before audit deadlines',
      'Trigger WhatsApp reminders to faculty with one click',
    ],
  },
  {
    to: '/departments',
    title: 'Department Status',
    icon: Building2,
    who: 'Principal, IQAC, HOD',
    summary: 'Simple readiness matrix showing which topics and departments still need verified evidence.',
    actions: [
      'Switch cleanly between NAAC (college-wide) and NBA (branch-wise) tabs',
      'Tap "Only Gaps" to focus only on items with zero approved proof',
    ],
  },
  {
    to: '/faculty',
    title: 'Faculty',
    icon: Users,
    who: 'Admin, IQAC',
    summary: 'Master registry of authorized faculty WhatsApp numbers and unknown-number access requests.',
    actions: [
      'Add, edit, or deactivate faculty WhatsApp numbers by department',
      'Review unregistered numbers that tried messaging the bot',
    ],
  },
  {
    to: '/checklists',
    title: 'Checklists',
    icon: ListChecks,
    who: 'Admin, IQAC',
    summary: 'Configure activity types, required/optional documents, and separate NAAC, NBA, and NIRF criterion mappings.',
    actions: [
      'Add new activity types without changing any code',
      'Customize required documents (e.g., Circular, Attendance, Photos, Report)',
    ],
  },
  {
    to: '/reports',
    title: 'Reports',
    icon: FileSpreadsheet,
    who: 'Principal, IQAC, HOD',
    summary: 'Generate structured Excel (.xlsx) and PDF accreditation reports for internal reviews or peer-team audits.',
    actions: [
      'Filter exports by department, academic year, status, and framework',
      'Download formatted summaries ready for NAAC / NBA documentation',
    ],
  },
];

const WHATSAPP_COMMANDS = [
  {
    command: 'Hi / Menu',
    behavior: 'Opens the main menu with New Activity, My Pending List, and Help buttons.',
  },
  {
    command: 'Status / History',
    behavior: 'Shows your recent submissions, verification status, missing files, and coordinator remarks.',
  },
  {
    command: 'Pending / Missing',
    behavior: 'Lists only activities that still need documents or corrections, with a quick upload button.',
  },
  {
    command: 'Re-upload File (Button)',
    behavior: 'Appears on Return-for-Correction alerts; jumps directly into uploading corrected files for that activity.',
  },
  {
    command: 'Reset / Cancel',
    behavior: 'Safely exits the current step and returns to the main menu anytime.',
  },
];

export default function HowToUsePage() {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 px-2.5 py-0.5 text-[11px] font-semibold text-brand-700">
            <BookOpen className="h-3.5 w-3.5" />
            Quick Guide
          </div>
          <h1 className="mt-2 text-xl font-semibold text-slate-900">
            How to Use AccredAgent
          </h1>
          <p className="text-sm text-slate-500">
            Simple guide to NAAC / NBA / NIRF criteria, every dashboard page, and faculty WhatsApp commands.
          </p>
        </div>
      </div>

      {/* 3-Step End-to-End Flow */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {WORKFLOW_STEPS.map(({ step, title, description, icon: Icon }) => (
          <div
            key={step}
            className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold tracking-wider text-brand-600">
                  STEP {step}
                </span>
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <h2 className="mt-3 text-sm font-semibold text-slate-900">
                {title}
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                {description}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Simple NAAC / NBA / NIRF Criteria Explainer */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Award className="h-4 w-4 text-brand-500" />
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              NAAC, NBA & NIRF — In Simple Terms
            </h2>
            <p className="text-xs text-slate-500">
              Faculty only submit an activity once; AccredAgent maps it to the right criteria automatically.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {FRAMEWORK_GUIDE.map((fw) => (
            <div
              key={fw.badge}
              className="rounded-xl border border-slate-200 bg-white p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`rounded-md px-2 py-0.5 text-xs font-semibold ${fw.badgeClass}`}
                >
                  {fw.badge}
                </span>
                <span className="text-[11px] font-medium text-slate-500">
                  {fw.scope}
                </span>
              </div>
              <p className="mt-2.5 text-xs text-slate-600 leading-relaxed">
                {fw.meaning}
              </p>
              <ul className="mt-2.5 space-y-1 border-t border-slate-100 pt-2.5">
                {fw.examples.map((ex) => (
                  <li key={ex} className="text-[11px] text-slate-700">
                    {ex}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      {/* Page-by-Page Guide */}
      <div className="space-y-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            What Each Page Does
          </h2>
          <p className="text-xs text-slate-500">
            Click any card to jump directly to that section of the dashboard.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {PAGE_GUIDES.map(({ to, title, icon: Icon, who, summary, actions }) => (
            <div
              key={to}
              className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col justify-between hover:border-slate-300 transition-colors"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white">
                      <Icon className="h-4 w-4 text-brand-500" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">
                        {title}
                      </h3>
                      <span className="text-[11px] text-slate-500">{who}</span>
                    </div>
                  </div>
                  <Link
                    to={to}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Open
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                <p className="mt-3 text-xs text-slate-600 leading-relaxed">
                  {summary}
                </p>

                <ul className="mt-2.5 space-y-1">
                  {actions.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2 text-xs text-slate-700"
                    >
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Faculty WhatsApp Quick Commands */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-4 py-3 flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-brand-500" />
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Faculty WhatsApp Quick Commands
            </h2>
            <p className="text-xs text-slate-500">
              Share these commands with faculty—they work directly in WhatsApp with zero login.
            </p>
          </div>
        </div>
        <div className="divide-y divide-slate-100">
          {WHATSAPP_COMMANDS.map((row) => (
            <div
              key={row.command}
              className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:gap-4"
            >
              <span className="inline-flex w-fit shrink-0 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs font-semibold text-slate-800 sm:w-48">
                {row.command}
              </span>
              <span className="text-xs text-slate-600">{row.behavior}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
