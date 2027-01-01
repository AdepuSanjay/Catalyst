const express = require('express');
const Activity = require('../models/Activity');
const ActivityType = require('../models/ActivityType');
const { authenticate, authorize } = require('../middleware/auth');
const {
  ROLES,
  REVIEWER_ROLES,
  ACTIVITY_STATUSES,
  DEPARTMENTS,
} = require('../config/constants');
const { getApplicableCriteria } = require('../utils/checklist');
const { streamExcelReport, streamPdfReport } = require('../services/reportService');
const { runReminderJob } = require('../jobs/reminderJob');

const router = express.Router();

/**
 * GET /api/reports/readiness-heatmap?framework=ALL|NAAC|NBA&academicYear=ALL|<year>
 * Live Criterion Gap & Department Readiness Heatmap for Principal, IQAC, NBA Coordinator & HODs
 */
router.get('/readiness-heatmap', authenticate, async (req, res) => {
  try {
    const framework = String(req.query.framework || 'ALL').toUpperCase();
    const academicYear = String(req.query.academicYear || 'ALL');

    const activityQuery = {};
    const scopedDept =
      (req.user.role === ROLES.HOD || req.user.role === ROLES.NBA_COORDINATOR) &&
      req.user.department &&
      req.user.department !== 'ALL'
        ? req.user.department
        : null;

    if (scopedDept) {
      activityQuery.department = scopedDept;
    }
    if (academicYear && academicYear !== 'ALL') {
      activityQuery.academicYear = academicYear;
    }

    const [activityTypes, activities, allAcademicYears] = await Promise.all([
      ActivityType.find({ active: true }).sort({ name: 1 }).lean(),
      Activity.find(activityQuery).populate('activityTypeId').lean(),
      Activity.distinct('academicYear'),
    ]);

    // Determine departments to display as columns
    const deptSet = new Set(scopedDept ? [scopedDept] : DEPARTMENTS);
    for (const act of activities) {
      if (act.department) deptSet.add(act.department);
    }
    const departments = Array.from(deptSet);

    // 1. Department readiness summary
    const deptStatsMap = new Map();
    for (const dept of departments) {
      deptStatsMap.set(dept, {
        department: dept,
        total: 0,
        verified: 0,
        pendingReview: 0,
        missingDocs: 0,
        returned: 0,
        readinessPct: 0,
      });
    }

    for (const act of activities) {
      const stats = deptStatsMap.get(act.department);
      if (!stats) continue;
      stats.total += 1;
      if (act.status === ACTIVITY_STATUSES.VERIFIED) stats.verified += 1;
      else if (act.status === ACTIVITY_STATUSES.PENDING_REVIEW) stats.pendingReview += 1;
      else if (act.status === ACTIVITY_STATUSES.MISSING_DOCUMENTS) stats.missingDocs += 1;
      else if (act.status === ACTIVITY_STATUSES.RETURNED) stats.returned += 1;
    }

    const departmentSummary = Array.from(deptStatsMap.values()).map((d) => ({
      ...d,
      readinessPct: d.total > 0 ? Math.round((d.verified / d.total) * 100) : 0,
    }));

    // 2. Collect all configured NAAC & NBA criteria rows from active ActivityTypes
    const criteriaMap = new Map();
    for (const at of activityTypes) {
      if (framework === 'ALL' || framework === 'NAAC') {
        for (const rawCode of at.criteria?.naac || []) {
          const code = String(rawCode || '').trim();
          if (!code) continue;
          const key = `NAAC::${code}`;
          if (!criteriaMap.has(key)) {
            criteriaMap.set(key, {
              key,
              framework: 'NAAC',
              code,
              label: '',
              activityTypes: new Set(),
              applicableProgrammes: null, // null => applies to all departments
              byDepartment: {},
            });
          }
          criteriaMap.get(key).activityTypes.add(at.name);
        }
      }

      if (framework === 'ALL' || framework === 'NBA') {
        for (const item of at.criteria?.nba || []) {
          const code = String(item?.code || '').trim();
          if (!code) continue;
          const key = `NBA::${code}`;
          if (!criteriaMap.has(key)) {
            criteriaMap.set(key, {
              key,
              framework: 'NBA',
              code,
              label: item.label || '',
              activityTypes: new Set(),
              applicableProgrammes: new Set(),
              byDepartment: {},
            });
          }
          const entry = criteriaMap.get(key);
          if (!entry.label && item.label) entry.label = item.label;
          entry.activityTypes.add(at.name);
          const prog = String(item.programme || 'ALL').toUpperCase();
          if (prog === 'ALL') {
            entry.applicableProgrammes = null;
          } else if (entry.applicableProgrammes !== null) {
            entry.applicableProgrammes.add(prog);
          }
        }
      }
    }

    // Initialize every department cell for every criterion
    for (const row of criteriaMap.values()) {
      for (const dept of departments) {
        const applicable =
          row.applicableProgrammes === null ||
          row.applicableProgrammes.has(String(dept).toUpperCase());
        row.byDepartment[dept] = {
          applicable,
          total: 0,
          verified: 0,
          pending: 0,
          missing: 0,
          returned: 0,
        };
      }
    }

    // Tally activities into matching criterion × department cells
    for (const act of activities) {
      const applicable = getApplicableCriteria(act.activityTypeId, act.department);
      const matchedKeys = [];
      if (framework === 'ALL' || framework === 'NAAC') {
        for (const c of applicable.naac || []) {
          matchedKeys.push(`NAAC::${String(c).trim()}`);
        }
      }
      if (framework === 'ALL' || framework === 'NBA') {
        for (const item of applicable.nba || []) {
          matchedKeys.push(`NBA::${String(item.code).trim()}`);
        }
      }

      for (const key of new Set(matchedKeys)) {
        const row = criteriaMap.get(key);
        if (!row) continue;
        const cell = row.byDepartment[act.department];
        if (!cell) continue;
        cell.applicable = true;
        cell.total += 1;
        if (act.status === ACTIVITY_STATUSES.VERIFIED) cell.verified += 1;
        else if (act.status === ACTIVITY_STATUSES.PENDING_REVIEW) cell.pending += 1;
        else if (act.status === ACTIVITY_STATUSES.MISSING_DOCUMENTS) cell.missing += 1;
        else if (act.status === ACTIVITY_STATUSES.RETURNED) cell.returned += 1;
      }
    }

    // Format rows and compute zero-evidence gap metrics
    const criteriaRows = Array.from(criteriaMap.values())
      .map((row) => {
        let totalVerified = 0;
        let totalActivities = 0;
        let applicableDeptCount = 0;
        let coveredDeptCount = 0;

        for (const dept of departments) {
          const cell = row.byDepartment[dept];
          if (!cell.applicable) continue;
          applicableDeptCount += 1;
          totalVerified += cell.verified;
          totalActivities += cell.total;
          if (cell.verified > 0) coveredDeptCount += 1;
        }

        return {
          key: row.key,
          framework: row.framework,
          code: row.code,
          label: row.label,
          activityTypes: Array.from(row.activityTypes),
          totalVerified,
          totalActivities,
          applicableDeptCount,
          coveredDeptCount,
          isZeroEvidenceGap: totalVerified === 0,
          byDepartment: row.byDepartment,
        };
      })
      .sort((a, b) => {
        if (a.framework !== b.framework) return a.framework.localeCompare(b.framework);
        return a.code.localeCompare(b.code, undefined, { numeric: true });
      });

    const totalCriteria = criteriaRows.length;
    const zeroGapCriteria = criteriaRows.filter((r) => r.isZeroEvidenceGap);
    const coveredCriteria = totalCriteria - zeroGapCriteria.length;
    const totalActivities = activities.length;
    const totalVerified = activities.filter(
      (a) => a.status === ACTIVITY_STATUSES.VERIFIED
    ).length;

    return res.json({
      framework,
      academicYear,
      academicYears: allAcademicYears.filter(Boolean).sort().reverse(),
      departments,
      departmentSummary,
      criteriaRows,
      zeroGapCriteria: zeroGapCriteria.map((r) => ({
        key: r.key,
        framework: r.framework,
        code: r.code,
        label: r.label,
        totalActivities: r.totalActivities,
        activityTypes: r.activityTypes,
      })),
      summary: {
        totalCriteria,
        coveredCriteria,
        zeroGapCount: zeroGapCriteria.length,
        criteriaCoveragePct:
          totalCriteria > 0 ? Math.round((coveredCriteria / totalCriteria) * 100) : 0,
        totalActivities,
        totalVerified,
        overallReadinessPct:
          totalActivities > 0 ? Math.round((totalVerified / totalActivities) * 100) : 0,
      },
    });
  } catch (err) {
    console.error('[Reports] Readiness heatmap error:', err);
    return res.status(500).json({ error: 'Failed to load readiness heatmap.' });
  }
});

/**
 * GET /api/reports?format=excel|pdf&department=...&academicYear=...&status=...&framework=ALL|NAAC|NBA|NIRF
 */
router.get('/', authenticate, async (req, res) => {
  try {
    const format = String(req.query.format || 'excel').toLowerCase();
    const filters = {
      department:
        req.user.role === ROLES.HOD && req.user.department !== 'ALL'
          ? req.user.department
          : req.query.department || 'ALL',
      academicYear: req.query.academicYear || 'ALL',
      status: req.query.status || 'ALL',
      framework: String(req.query.framework || 'ALL').toUpperCase(),
    };

    if (format === 'pdf') {
      return await streamPdfReport(res, filters);
    }
    return await streamExcelReport(res, filters);
  } catch (err) {
    console.error('[Reports] Export error:', err);
    return res.status(500).json({ error: 'Failed to generate report.' });
  }
});

/**
 * POST /api/reports/reminders/trigger — Manually trigger missing-document WhatsApp reminders
 */
router.post(
  '/reminders/trigger',
  authenticate,
  authorize(...REVIEWER_ROLES),
  async (req, res) => {
    try {
      const { activityId = null, force = false } = req.body || {};
      const result = await runReminderJob({ force: Boolean(force), activityId });
      return res.json(result);
    } catch (err) {
      console.error('[Reminders] Trigger error:', err);
      return res.status(500).json({ error: 'Failed to trigger reminders.' });
    }
  }
);

module.exports = router;
