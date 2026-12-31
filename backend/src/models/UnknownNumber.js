const mongoose = require('mongoose');

// Per Section 11: Unknown numbers go to Admin for identity verification.
const unknownNumberSchema = new mongoose.Schema(
  {
    whatsappNumber: { type: String, required: true, unique: true, trim: true },
    profileName: { type: String, default: '', trim: true },
    lastMessagePreview: { type: String, default: '', trim: true },
    messageCount: { type: Number, default: 1 },
    status: {
      type: String,
      enum: ['PENDING', 'VERIFIED', 'DISMISSED'],
      default: 'PENDING',
    },
    lastSeenAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

module.exports = mongoose.model('UnknownNumber', unknownNumberSchema);
