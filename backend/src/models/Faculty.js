const mongoose = require('mongoose');

const facultySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    employeeId: { type: String, required: true, unique: true, trim: true },
    department: { type: String, required: true, trim: true },
    role: { type: String, default: 'Assistant Professor', trim: true },
    // Stored in E.164 digits without '+', e.g. "919876543210" (Meta WhatsApp Cloud API format)
    whatsappNumber: { type: String, required: true, unique: true, trim: true },
    active: { type: Boolean, default: true },
    optIn: { type: Boolean, default: true },
  },
  { timestamps: true }
);

facultySchema.index({ department: 1, active: 1 });

module.exports = mongoose.model('Faculty', facultySchema);
