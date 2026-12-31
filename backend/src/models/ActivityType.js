const mongoose = require('mongoose');

const nbaCriterionSchema = new mongoose.Schema(
  {
    programme: { type: String, required: true, trim: true }, // e.g., "CSE", "CSD", "ECE"
    code: { type: String, required: true, trim: true }, // e.g., "C3.2"
    label: { type: String, default: '', trim: true },
  },
  { _id: false }
);

const activityTypeSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    description: { type: String, default: '', trim: true },
    requiredDocs: {
      type: [String],
      default: [],
    },
    optionalDocs: {
      type: [String],
      default: [],
    },
    // Per Sections 3 & 11: NAAC, programme-specific NBA, and NIRF mappings are kept separate and Admin-configurable.
    criteria: {
      naac: { type: [String], default: [] },
      nba: { type: [nbaCriterionSchema], default: [] },
      nirf: { type: [String], default: [] },
    },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('ActivityType', activityTypeSchema);
