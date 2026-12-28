const express = require('express');
const { v4: uuidv4 } = require('uuid');
const store = require('../db/store');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();

// GET /api/cities (Public so Retailer registration screen can fetch Super Admin's added cities)
router.get('/', async (req, res) => {
  try {
    const { includeInactive = 'false' } = req.query;
    let cities = await store.getAll('cities');
    if (includeInactive !== 'true') {
      cities = cities.filter((c) => c.isActive !== false);
    }
    cities.sort((a, b) => a.name.localeCompare(b.name));
    return res.json({ cities });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load cities', details: err.message });
  }
});

// POST /api/cities (Super Admin adds a city)
router.post('/', authenticate, requireRole('super_admin'), async (req, res) => {
  try {
    const { name, state, isActive = true } = req.body;
    if (!name || !String(name).trim() || !state || !String(state).trim()) {
      return res.status(400).json({ error: 'City name and state are required.' });
    }

    const cleanName = String(name).trim();
    const cleanState = String(state).trim();

    const existing = await store.findOne(
      'cities',
      (c) => c.name.toLowerCase() === cleanName.toLowerCase()
    );
    if (existing) {
      return res.status(409).json({ error: `City "${cleanName}" already exists.` });
    }

    const newCity = {
      id: `city-${uuidv4().slice(0, 8)}`,
      name: cleanName,
      state: cleanState,
      isActive: Boolean(isActive),
      createdAt: new Date().toISOString(),
    };

    await store.insert('cities', newCity);
    return res.status(201).json({ city: newCity });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to add city', details: err.message });
  }
});

// PUT /api/cities/:id (Super Admin edits city)
router.put('/:id', authenticate, requireRole('super_admin'), async (req, res) => {
  try {
    const existing = await store.getById('cities', req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'City not found' });
    }
    const { name, state, isActive } = req.body;
    const updated = await store.update('cities', existing.id, {
      ...(name !== undefined ? { name: String(name).trim() } : {}),
      ...(state !== undefined ? { state: String(state).trim() } : {}),
      ...(isActive !== undefined ? { isActive: Boolean(isActive) } : {}),
      updatedAt: new Date().toISOString(),
    });
    return res.json({ city: updated });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update city', details: err.message });
  }
});

// DELETE /api/cities/:id
router.delete('/:id', authenticate, requireRole('super_admin'), async (req, res) => {
  try {
    const existing = await store.getById('cities', req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'City not found' });
    }
    await store.remove('cities', req.params.id);
    return res.json({ deleted: true });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to delete city', details: err.message });
  }
});

module.exports = router;
