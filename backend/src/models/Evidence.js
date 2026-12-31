const mongoose = require('mongoose');

const evidenceSchema = new mongoose.Schema(
  {
    activityId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Activity',
      required: true,
      index: true,
    },
    docType: { type: String, required: true, trim: true },
    cloudinaryId: { type: String, required: true },
    resourceType: { type: String, default: 'image', enum: ['image', 'raw', 'video'] },
    format: { type: String, default: '' },
    fileName: { type: String, required: true },
    mimeType: { type: String, default: '' },
    fileSize: { type: Number, default: 0 },
    messageId: { type: String, unique: true, sparse: true },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Faculty',
      required: true,
    },
    uploadedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Evidence', evidenceSchema);
