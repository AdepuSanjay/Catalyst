const express = require('express');
const Faculty = require('../models/Faculty');
const UnknownNumber = require('../models/UnknownNumber');
const { authenticate, authorize } = require('../middleware/auth');
const { ROLES } = require('../config/constants');
const { normalizeWhatsappNumber } = require('../utils/checklist');

const router = express.Router();

/**
 * GET /api/faculty
 */
router.get('/', authenticate, async (req, res) => {
  try {
    const query = {};
    if (req.user.role === ROLES.HOD && req.user.department !== 'ALL') {
      query.department = req.user.department;
    } else if (req.query.department && req.query.department !== 'ALL') {
      query.department = req.query.department;
    }
    if (req.query.search) {
      const rx = new RegExp(req.query.search.trim(), 'i');
      query.$or = [{ name: rx }, { employeeId: rx }, { whatsappNumber: rx }];
    }

    const faculty = await Faculty.find(query).sort({ department: 1, name: 1 });
    return res.json({ faculty });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch faculty list.' });
  }
});

/**
 * POST /api/faculty — Admin creates a faculty record
 */
router.post('/', authenticate, authorize(ROLES.ADMIN), async (req, res) => {
  try {
    const { name, employeeId, department, role, whatsappNumber, optIn = true } = req.body;
    if (!name || !employeeId || !department || !whatsappNumber) {
      return res.status(400).json({
        error: 'name, employeeId, department, and whatsappNumber are required.',
      });
    }

    const normalized = normalizeWhatsappNumber(whatsappNumber);
    const created = await Faculty.create({
      name: name.trim(),
      employeeId: employeeId.trim(),
      department: department.trim(),
      role: role?.trim() || 'Assistant Professor',
      whatsappNumber: normalized,
      active: true,
      optIn: Boolean(optIn),
    });

    // If this number was waiting in UnknownNumber queue, mark it verified
    await UnknownNumber.findOneAndUpdate(
      { whatsappNumber: normalized },
      { status: 'VERIFIED' }
    );

    return res.status(201).json({ faculty: created });
  } catch (err) {
    if (err.code === 11000) {
      return res
        .status(409)
        .json({ error: 'A faculty record with that Employee ID or WhatsApp number already exists.' });
    }
    return res.status(500).json({ error: 'Failed to create faculty record.' });
  }
});

/**
 * PUT /api/faculty/:id — Admin updates a faculty record
 */
router.put('/:id', authenticate, authorize(ROLES.ADMIN), async (req, res) => {
  try {
    const updates = { ...req.body };
    if (updates.whatsappNumber) {
      updates.whatsappNumber = normalizeWhatsappNumber(updates.whatsappNumber);
    }

    const updated = await Faculty.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });
    if (!updated) return res.status(404).json({ error: 'Faculty member not found.' });
    return res.json({ faculty: updated });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ error: 'Duplicate Employee ID or WhatsApp number.' });
    }
    return res.status(500).json({ error: 'Failed to update faculty record.' });
  }
});

/**
 * DELETE /api/faculty/:id — Admin deletes a faculty record
 */
router.delete('/:id', authenticate, authorize(ROLES.ADMIN), async (req, res) => {
  try {
    const removed = await Faculty.findByIdAndDelete(req.params.id);
    if (!removed) return res.status(404).json({ error: 'Faculty member not found.' });
    return res.json({ deleted: true });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to delete faculty record.' });
  }
});

/**
 * GET /api/faculty/unknown — Pending unregistered WhatsApp numbers for Admin verification
 */
router.get(
  '/unknown',
  authenticate,
  authorize(ROLES.ADMIN, ROLES.IQAC_COORDINATOR),
  async (req, res) => {
    try {
      const items = await UnknownNumber.find({ status: 'PENDING' }).sort({
        lastSeenAt: -1,
      });
      return res.json({ unknownNumbers: items });
    } catch (err) {
      return res.status(500).json({ error: 'Failed to load unknown numbers.' });
    }
  }
);

/**
 * PATCH /api/faculty/unknown/:id/dismiss — Dismiss an unknown number
 */
router.patch(
  '/unknown/:id/dismiss',
  authenticate,
  authorize(ROLES.ADMIN),
  async (req, res) => {
    try {
      const updated = await UnknownNumber.findByIdAndUpdate(
        req.params.id,
        { status: 'DISMISSED' },
        { new: true }
      );
      if (!updated) return res.status(404).json({ error: 'Record not found.' });
      return res.json({ unknownNumber: updated });
    } catch (err) {
      return res.status(500).json({ error: 'Failed to dismiss record.' });
    }
  }
);

module.exports = router;
