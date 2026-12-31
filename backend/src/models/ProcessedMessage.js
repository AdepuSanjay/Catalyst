const mongoose = require('mongoose');

// Per Section 8: Skip repeated WhatsApp webhook message IDs (TTL: 7 days).
const processedMessageSchema = new mongoose.Schema({
  messageId: { type: String, required: true, unique: true },
  processedAt: { type: Date, default: Date.now, expires: 60 * 60 * 24 * 7 },
});

module.exports = mongoose.model('ProcessedMessage', processedMessageSchema);
