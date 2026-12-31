const mongoose = require('mongoose');
const { ACTIVITY_STATUSES } = require('../config/constants');

const naExclusionSchema = new mongoose.Schema(
  {
    docType: { type: String, required: true, trim: true },
    reason: { type: String, required: true, trim: true },
    markedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const activitySchema = new mongoose.Schema(
  {
    activityTypeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ActivityType',
      required: true,
    },
    type: { type: String, required: true, trim: true },
    title: { type: String, default: '', trim: true },
    date: { type: String, default: '', trim: true }, // ISO YYYY-MM-DD or faculty-provided date string
    department: { type: String, required: true, trim: true },
    participants: { type: Number, default: null },
    resourcePerson: { type: String, default: '', trim: true },
    academicYear: {
      type: String,
      required: true,
      default: () => process.env.DEFAULT_ACADEMIC_YEAR || '2026-27',
    },
    status: {
      type: String,
      enum: Object.values(ACTIVITY_STATUSES),
      default: ACTIVITY_STATUSES.DRAFT,
    },
    submittedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Faculty',
      required: true,
    },
    naExclusions: { type: [naExclusionSchema], default: [] },
    reminderRequested: { type: Boolean, default: false },
    lastReminderAt: { type: Date, default: null },
    latestReviewComment: { type: String, default: '' },
  },
  { timestamps: true }
);

activitySchema.index({ department: 1, academicYear: 1, status: 1 });
activitySchema.index({ submittedBy: 1, status: 1 });

module.exports = mongoose.model('Activity', activitySchema);
