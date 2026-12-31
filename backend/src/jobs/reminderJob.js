const cron = require('node-cron');
const Activity = require('../models/Activity');
const ActivityType = require('../models/ActivityType');
const Evidence = require('../models/Evidence');
const Session = require('../models/Session');
const { ACTIVITY_STATUSES } = require('../config/constants');
const { evaluateActivityCompleteness } = require('../utils/checklist');
const wa = require('../services/whatsappApi');

const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

/**
 * Send missing-document reminders via WhatsApp Cloud API.
 * Respects Meta's 24-hour customer service window:
 * - Within 24h of faculty's last message -> free-form text
 * - Outside 24h -> Meta-approved template message
 */
async function runReminderJob({ force = false, activityId = null } = {}) {
  const cooldownHours = parseInt(process.env.REMINDER_COOLDOWN_HOURS || '48', 10);
  const cooldownCutoff = new Date(Date.now() - cooldownHours * 60 * 60 * 1000);

  const filter = {
    status: {
      $in: [ACTIVITY_STATUSES.MISSING_DOCUMENTS, ACTIVITY_STATUSES.RETURNED],
    },
  };
  if (activityId) {
    filter._id = activityId;
  } else if (!force) {
    filter.$or = [
      { lastReminderAt: null },
      { lastReminderAt: { $lt: cooldownCutoff } },
    ];
  }

  const activities = await Activity.find(filter)
    .populate('submittedBy')
    .populate('activityTypeId');

  const results = { checked: activities.length, sent: 0, skipped: 0, errors: [] };

  for (const act of activities) {
    const faculty = act.submittedBy;
    if (!faculty || !faculty.active || !faculty.optIn || !faculty.whatsappNumber) {
      results.skipped += 1;
      continue;
    }

    const evidenceList = await Evidence.find({ activityId: act._id });
    const check = evaluateActivityCompleteness(act, act.activityTypeId, evidenceList);
    const missingSummary =
      check.missingDocs.length > 0
        ? check.missingDocs.join(', ')
        : act.latestReviewComment || 'Required supporting proof';

    const session = await Session.findOne({ whatsappNumber: faculty.whatsappNumber });
    const within24h =
      session?.lastMessageAt &&
      Date.now() - new Date(session.lastMessageAt).getTime() < TWENTY_FOUR_HOURS_MS;

    try {
      if (within24h) {
        await wa.sendText(
          faculty.whatsappNumber,
          `Reminder (${act.department}): "${act.title}" (${act.status}) still needs: ${missingSummary}.\nSend "Hi" and choose "My Pending List" to upload.`
        );
      } else {
        // Outside 24h window: Meta requires an approved template message
        await wa.sendTemplateMessage(
          faculty.whatsappNumber,
          process.env.WHATSAPP_TEMPLATE_REMINDER,
          [faculty.name, act.title || act.type, missingSummary]
        );
      }

      act.lastReminderAt = new Date();
      await act.save();
      results.sent += 1;
    } catch (err) {
      results.errors.push({
        activityId: String(act._id),
        faculty: faculty.name,
        error: err.message,
      });
    }
  }

  console.log(
    `[ReminderJob] Checked ${results.checked}, sent ${results.sent}, skipped ${results.skipped}, errors ${results.errors.length}`
  );
  return results;
}

function startReminderScheduler() {
  const schedule = process.env.REMINDER_CRON || '0 10 * * *';
  const timezone = process.env.REMINDER_TIMEZONE || 'Asia/Kolkata';

  cron.schedule(
    schedule,
    () => {
      runReminderJob().catch((err) =>
        console.error('[ReminderJob] Scheduled run failed:', err.message)
      );
    },
    { timezone }
  );

  console.log(`[ReminderJob] Scheduled with cron "${schedule}" (${timezone})`);
}

module.exports = { runReminderJob, startReminderScheduler };
