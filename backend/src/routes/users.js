const express = require('express');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { authenticate, authorize } = require('../middleware/auth');
const { ROLES } = require('../config/constants');

const router = express.Router();

router.get('/', authenticate, authorize(ROLES.ADMIN), async (req, res) => {
  try {
    const users = await User.find().select('-passwordHash').sort({ role: 1, name: 1 });
    return res.json({ users });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch dashboard users.' });
  }
});

router.post('/', authenticate, authorize(ROLES.ADMIN), async (req, res) => {
  try {
    const { name, email, password, role, department = 'ALL' } = req.body;
    if (!name || !email || !password || !role) {
      return res.status(400).json({ error: 'name, email, password, and role are required.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const created = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      passwordHash,
      role,
      department: department.trim() || 'ALL',
      active: true,
    });

    return res.status(201).json({
      user: {
        id: created._id,
        name: created.name,
        email: created.email,
        role: created.role,
        department: created.department,
        active: created.active,
      },
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ error: 'A user with this email already exists.' });
    }
    return res.status(500).json({ error: 'Failed to create user.' });
  }
});

router.put('/:id', authenticate, authorize(ROLES.ADMIN), async (req, res) => {
  try {
    const updates = { ...req.body };
    if (updates.password) {
      updates.passwordHash = await bcrypt.hash(updates.password, 10);
      delete updates.password;
    }

    const updated = await User.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    }).select('-passwordHash');
    if (!updated) return res.status(404).json({ error: 'User not found.' });
    return res.json({ user: updated });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update user.' });
  }
});

module.exports = router;
