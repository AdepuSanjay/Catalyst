const express = require('express');
const ActivityType = require('../models/ActivityType');
const { authenticate, authorize } = require('../middleware/auth');
const { ROLES } = require('../config/constants');

const router = express.Router();

/**
 * GET /api/activity-types
 */
router.get('/', authenticate, async (req, res) => {
  try {
    const types = await ActivityType.find().sort({ name: 1 });
    return res.json({ activityTypes: types });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load activity checklists.' });
  }
});

/**
 * POST /api/activity-types — Admin/IQAC creates a checklist + NAAC/NBA/NIRF mapping
 */
router.post(
  '/',
  authenticate,
  authorize(ROLES.ADMIN, ROLES.IQAC_COORDINATOR),
  async (req, res) => {
    try {
      const { name, description, requiredDocs, optionalDocs, criteria } = req.body;
      if (!name || !Array.isArray(requiredDocs) || requiredDocs.length === 0) {
        return res
          .status(400)
          .json({ error: 'Name and at least one required document are mandatory.' });
      }

      const created = await ActivityType.create({
        name: name.trim(),
        description: description?.trim() || '',
        requiredDocs: requiredDocs.map((s) => String(s).trim()).filter(Boolean),
        optionalDocs: (optionalDocs || []).map((s) => String(s).trim()).filter(Boolean),
        criteria: {
          naac: (criteria?.naac || []).map((s) => String(s).trim()).filter(Boolean),
          nba: (criteria?.nba || []).filter((x) => x.programme && x.code),
          nirf: (criteria?.nirf || []).map((s) => String(s).trim()).filter(Boolean),
        },
        active: true,
      });

      return res.status(201).json({ activityType: created });
    } catch (err) {
      if (err.code === 11000) {
        return res.status(409).json({ error: 'An activity type with that name already exists.' });
      }
      return res.status(500).json({ error: 'Failed to create activity type.' });
    }
  }
);

/**
 * PUT /api/activity-types/:id
 */
router.put(
  '/:id',
  authenticate,
  authorize(ROLES.ADMIN, ROLES.IQAC_COORDINATOR),
  async (req, res) => {
    try {
      const updated = await ActivityType.findByIdAndUpdate(req.params.id, req.body, {
        new: true,
        runValidators: true,
      });
      if (!updated) return res.status(404).json({ error: 'Activity type not found.' });
      return res.json({ activityType: updated });
    } catch (err) {
      return res.status(500).json({ error: 'Failed to update activity type.' });
    }
  }
);

/**
 * DELETE /api/activity-types/:id
 */
router.delete('/:id', authenticate, authorize(ROLES.ADMIN), async (req, res) => {
  try {
    const removed = await ActivityType.findByIdAndDelete(req.params.id);
    if (!removed) return res.status(404).json({ error: 'Activity type not found.' });
    return res.json({ deleted: true });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to delete activity type.' });
  }
});

module.exports = router;
