const mongoose = require('mongoose');
const { BOT_STATES } = require('../config/constants');

const sessionSchema = new mongoose.Schema(
  {
    whatsappNumber: { type: String, required: true, unique: true, trim: true },
    facultyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Faculty',
      required: true,
    },
    state: {
      type: String,
      enum: Object.values(BOT_STATES),
      default: BOT_STATES.IDLE,
    },
    draftActivityId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Activity',
      default: null,
    },
    // Holds metadata of a media file just uploaded while awaiting faculty's DOC_TYPE tap
    pendingMedia: {
      cloudinaryId: { type: String, default: null },
      resourceType: { type: String, default: null },
      format: { type: String, default: '' },
      fileName: { type: String, default: null },
      mimeType: { type: String, default: '' },
      fileSize: { type: Number, default: 0 },
      messageId: { type: String, default: null },
    },
    // Holds docType selected for N/A exclusion while awaiting reason text
    pendingNaDocType: { type: String, default: null },
    pageOffset: { type: Number, default: 0 },
    lastMessageAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Session', sessionSchema);
