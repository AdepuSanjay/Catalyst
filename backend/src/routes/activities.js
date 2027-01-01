const express = require('express');
const Activity = require('../models/Activity');
const Evidence = require('../models/Evidence');
const Review = require('../models/Review');
const Faculty = require('../models/Faculty');
const UnknownNumber = require('../models/UnknownNumber');
const { authenticate, authorize } = require('../middleware/auth');
const {
  ROLES,
  REVIEWER_ROLES,
  ACTIVITY_STATUSES,
  DEPARTMENTS,
} = require('../config/constants');
const { getSignedEvidenceUrl } = require('../config/cloudinary');
const {
  evaluateActivityCompleteness,
  getApplicableCriteria,
} = require('../utils/checklist');
const wa = require('../services/whatsappApi');

const router = express.Router();

function applyDepartmentScope(query, user) {
  // HOD sees only their own department; NBA Coordinator can be department-scoped or ALL
  if (
    (user.role === ROLES.HOD || user.role === ROLES.NBA_COORDINATOR) &&
    user.department &&
    user.department !== 'ALL'
  ) {
    query.department = user.department;
  }
  return query;
}

/**
 * GET /api/activities/overview/stats — Live institutional & department readiness metrics
 */
router.get('/overview/stats', authenticate, async (req, res) => {
  try {
    const query = applyDepartmentScope({}, req.user);
    if (req.query.academicYear && req.query.academicYear !== 'ALL') {
      query.academicYear = req.query.academicYear;
    }

    const [activities, activeFacultyCount, unknownPendingCount] = await Promise.all([
      Activity.find(query).populate('activityTypeId').lean(),
      Faculty.countDocuments({
        active: true,
        ...(query.department ? { department: query.department } : {}),
      }),
      UnknownNumber.countDocuments({ status: 'PENDING' }),
    ]);

    const statusCounts = {
      [ACTIVITY_STATUSES.VERIFIED]: 0,
      [ACTIVITY_STATUSES.PENDING_REVIEW]: 0,
      [ACTIVITY_STATUSES.MISSING_DOCUMENTS]: 0,
      [ACTIVITY_STATUSES.RETURNED]: 0,
      [ACTIVITY_STATUSES.DRAFT]: 0,
    };

    const deptMap = new Map();
    DEPARTMENTS.forEach((d) => {
      deptMap.set(d, {
        department: d,
        total: 0,
        verified: 0,
        pendingReview: 0,
        missingDocs: 0,
        returned: 0,
      });
    });

    for (const act of activities) {
      statusCounts[act.status] = (statusCounts[act.status] || 0) + 1;
      if (!deptMap.has(act.department)) {
        deptMap.set(act.department, {
          department: act.department,
          total: 0,
          verified: 0,
          pendingReview: 0,
          missingDocs: 0,
          returned: 0,
        });
      }
      const d = deptMap.get(act.department);
      d.total += 1;
      if (act.status === ACTIVITY_STATUSES.VERIFIED) d.verified += 1;
      else if (act.status === ACTIVITY_STATUSES.PENDING_REVIEW) d.pendingReview += 1;
      else if (act.status === ACTIVITY_STATUSES.MISSING_DOCUMENTS) d.missingDocs += 1;
      else if (act.status === ACTIVITY_STATUSES.RETURNED) d.returned += 1;
    }

    const departmentBreakdown = Array.from(deptMap.values()).map((d) => ({
      ...d,
      readinessPct: d.total > 0 ? Math.round((d.verified / d.total) * 100) : 0,
    }));

    const totalActivities = activities.length;
    const verifiedTotal = statusCounts[ACTIVITY_STATUSES.VERIFIED] || 0;
    const readinessPct =
      totalActivities > 0 ? Math.round((verifiedTotal / totalActivities) * 100) : 0;

    return res.json({
      summary: {
        totalActivities,
        verified: verifiedTotal,
        pendingReview: statusCounts[ACTIVITY_STATUSES.PENDING_REVIEW] || 0,
        missingDocuments: statusCounts[ACTIVITY_STATUSES.MISSING_DOCUMENTS] || 0,
        returned: statusCounts[ACTIVITY_STATUSES.RETURNED] || 0,
        drafts: statusCounts[ACTIVITY_STATUSES.DRAFT] || 0,
        readinessPct,
        activeFacultyCount,
        unknownPendingCount,
      },
      departmentBreakdown,
    });
  } catch (err) {
    console.error('[Activities] Overview stats error:', err);
    return res.status(500).json({ error: 'Failed to load dashboard overview.' });
  }
});

/**
 * GET /api/activities — List and filter evidence records
 */
router.get('/', authenticate, async (req, res) => {
  try {
    const query = applyDepartmentScope({}, req.user);

    if (req.query.department && req.query.department !== 'ALL' && !query.department) {
      query.department = req.query.department;
    }
    if (req.query.academicYear && req.query.academicYear !== 'ALL') {
      query.academicYear = req.query.academicYear;
    }
    if (req.query.status && req.query.status !== 'ALL') {
      query.status = req.query.status;
    }
    if (req.query.type && req.query.type !== 'ALL') {
      query.type = req.query.type;
    }
    if (req.query.search) {
      const rx = new RegExp(req.query.search.trim(), 'i');
      query.$or = [{ title: rx }, { resourcePerson: rx }, { type: rx }];
    }

    const activities = await Activity.find(query)
      .populate('activityTypeId')
      .populate('submittedBy', 'name employeeId department whatsappNumber')
      .sort({ updatedAt: -1 })
      .lean();

    const actIds = activities.map((a) => a._id);
    const evidenceList = await Evidence.find({ activityId: { $in: actIds } }).lean();
    const evMap = new Map();
    for (const ev of evidenceList) {
      const k = String(ev.activityId);
      if (!evMap.has(k)) evMap.set(k, []);
      evMap.get(k).push(ev);
    }

    const frameworkFilter = req.query.framework;

    const enriched = [];
    for (const act of activities) {
      const evs = evMap.get(String(act._id)) || [];
      const completeness = evaluateActivityCompleteness(act, act.activityTypeId, evs);
      const criteria = getApplicableCriteria(act.activityTypeId, act.department);

      if (frameworkFilter === 'NAAC' && criteria.naac.length === 0) continue;
      if (frameworkFilter === 'NBA' && criteria.nba.length === 0) continue;
      if (frameworkFilter === 'NIRF' && criteria.nirf.length === 0) continue;

      enriched.push({
        ...act,
        evidenceCount: evs.length,
        missingDocs: completeness.missingDocs,
        photoOnlyWarning: completeness.photoOnlyWarning,
        criteria,
      });
    }

    return res.json({ activities: enriched });
  } catch (err) {
    console.error('[Activities] List error:', err);
    return res.status(500).json({ error: 'Failed to fetch activities.' });
  }
});

/**
 * GET /api/activities/:id — Full activity detail, signed Cloudinary links, checklist & review audit history
 */
router.get('/:id', authenticate, async (req, res) => {
  try {
    const activity = await Activity.findById(req.params.id)
      .populate('activityTypeId')
      .populate('submittedBy', 'name employeeId department whatsappNumber role')
      .lean();

    if (!activity) {
      return res.status(404).json({ error: 'Activity not found.' });
    }

    if (
      (req.user.role === ROLES.HOD || req.user.role === ROLES.NBA_COORDINATOR) &&
      req.user.department !== 'ALL' &&
      activity.department !== req.user.department
    ) {
      return res.status(403).json({ error: 'Not authorized for this department.' });
    }

    const [evidenceDocs, reviews] = await Promise.all([
      Evidence.find({ activityId: activity._id })
        .populate('uploadedBy', 'name employeeId')
        .sort({ uploadedAt: 1 })
        .lean(),
      Review.find({ activityId: activity._id })
        .populate('reviewerId', 'name email role')
        .sort({ time: -1 })
        .lean(),
    ]);

    const evidenceWithSignedUrls = evidenceDocs.map((ev) => ({
      ...ev,
      signedUrl: ev.cloudinaryId.startsWith('sample/')
        ? null
        : getSignedEvidenceUrl({
            cloudinaryId: ev.cloudinaryId,
            resourceType: ev.resourceType,
            format: ev.format,
          }),
    }));

    const completeness = evaluateActivityCompleteness(
      activity,
      activity.activityTypeId,
      evidenceDocs
    );
    const criteria = getApplicableCriteria(activity.activityTypeId, activity.department);

    return res.json({
      activity,
      evidence: evidenceWithSignedUrls,
      completeness,
      criteria,
      reviews,
    });
  } catch (err) {
    console.error('[Activities] Detail error:', err);
    return res.status(500).json({ error: 'Failed to load activity details.' });
  }
});

/**
 * PATCH /api/activities/:id/review — Approve, Reject, or Return for Correction
 * Section 11: Only an authorised coordinator can mark evidence Verified.
 */
router.patch(
  '/:id/review',
  authenticate,
  authorize(...REVIEWER_ROLES),
  async (req, res) => {
    try {
      const { action, comment = '' } = req.body;
      if (!['APPROVE', 'REJECT', 'RETURN'].includes(action)) {
        return res
          .status(400)
          .json({ error: 'Action must be APPROVE, REJECT, or RETURN.' });
      }
      if ((action === 'REJECT' || action === 'RETURN') && !String(comment).trim()) {
        return res
          .status(400)
          .json({ error: 'A comment explaining what needs correction is required.' });
      }

      const activity = await Activity.findById(req.params.id)
        .populate('activityTypeId')
        .populate('submittedBy');
      if (!activity) {
        return res.status(404).json({ error: 'Activity not found.' });
      }

      if (
        req.user.role === ROLES.NBA_COORDINATOR &&
        req.user.department !== 'ALL' &&
        activity.department !== req.user.department
      ) {
        return res
          .status(403)
          .json({ error: 'You can only review activities in your assigned programme.' });
      }

      // Section 11 check before approving
      if (action === 'APPROVE') {
        const evDocs = await Evidence.find({ activityId: activity._id });
        const check = evaluateActivityCompleteness(
          activity,
          activity.activityTypeId,
          evDocs
        );
        if (check.photoOnlyWarning) {
          return res.status(400).json({ error: check.photoOnlyWarning });
        }
        activity.status = ACTIVITY_STATUSES.VERIFIED;
      } else {
        activity.status = ACTIVITY_STATUSES.RETURNED;
      }

      activity.latestReviewComment = String(comment).trim();
      await activity.save();

      const review = await Review.create({
        activityId: activity._id,
        reviewerId: req.user._id,
        action,
        comment: String(comment).trim(),
        time: new Date(),
      });

      // Instant WhatsApp notification on Approve or Return for Correction (awaited for Vercel serverless)
      let whatsappNotified = false;
      if (
        activity.submittedBy?.whatsappNumber &&
        process.env.WHATSAPP_ACCESS_TOKEN &&
        process.env.WHATSAPP_PHONE_NUMBER_ID
      ) {
        const to = activity.submittedBy.whatsappNumber;
        const cleanComment = String(comment).trim();
        try {
          if (action === 'APPROVE') {
            const approveMsg = [
              `*Activity Approved (Verified)*`,
              `Title: ${activity.title || activity.type}`,
              `Reviewed by: ${req.user.name}`,
              cleanComment ? `Remark: ${cleanComment}` : null,
              `\nSend "Status" anytime to check your submissions.`,
            ]
              .filter(Boolean)
              .join('\n');
            await wa.sendText(to, approveMsg);
          } else {
            const returnMsg = [
              `*Action Required: Returned for Correction*`,
              `Title: ${activity.title || activity.type}`,
              `Reviewed by: ${req.user.name}`,
              `Remark: ${cleanComment}`,
              `\nTap *Re-upload File* below to send the corrected document right away.`,
            ].join('\n');
            await wa.sendReplyButtons(to, returnMsg, [
              { id: `REUPLOAD_${activity._id}`, title: 'Re-upload File' },
              { id: 'CMD_STATUS', title: 'My Status' },
            ]);
          }
          whatsappNotified = true;
        } catch (notifyErr) {
          console.warn('[Review] WhatsApp notify failed:', notifyErr.message);
        }
      }

      return res.json({ activity, review, whatsappNotified });
    } catch (err) {
      console.error('[Activities] Review error:', err);
      return res.status(500).json({ error: 'Failed to submit review.' });
    }
  }
);

/**
 * GET /api/activities/evidence/:evidenceId/signed-url — Fresh short-lived signed Cloudinary URL
 */
router.get('/evidence/:evidenceId/signed-url', authenticate, async (req, res) => {
  try {
    const ev = await Evidence.findById(req.params.evidenceId);
    if (!ev) return res.status(404).json({ error: 'Evidence file not found.' });

    const url = getSignedEvidenceUrl({
      cloudinaryId: ev.cloudinaryId,
      resourceType: ev.resourceType,
      format: ev.format,
    });
    return res.json({ signedUrl: url });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to generate signed URL.' });
  }
});

module.exports = router;
