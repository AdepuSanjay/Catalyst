const express = require('express');
const { authenticate, authorize } = require('../middleware/auth');
const { ROLES, REVIEWER_ROLES } = require('../config/constants');
const { streamExcelReport, streamPdfReport } = require('../services/reportService');
const { runReminderJob } = require('../jobs/reminderJob');

const router = express.Router();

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
