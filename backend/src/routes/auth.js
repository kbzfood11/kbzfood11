const express = require('express');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const store = require('../db/store');
const { authenticate, signToken } = require('../middleware/auth');
const { findDistributorForCity } = require('../utils/cityDistributor');

const router = express.Router();

function sanitizeUser(user) {
  const { passwordHash, ...safe } = user;
  return safe;
}

// POST /api/auth/register (Public registration is strictly for Retailers)
router.post('/register', async (req, res) => {
  try {
    const {
      email,
      password,
      role = 'retailer',
      ownerName,
      shopName,
      phone,
      gstin = '',
      zone = '',
      city = '',
      address,
    } = req.body;

    if (role !== 'retailer') {
      return res.status(403).json({
        error: 'Distributor accounts can only be created by the Super Admin.',
      });
    }

    if (!email || !password || !ownerName || !shopName || !phone) {
      return res.status(400).json({ error: 'Email, password, owner name, business name, and phone are required.' });
    }

    const chosenCityRaw = String(city || address?.city || '').trim();
    if (!chosenCityRaw) {
      return res.status(400).json({ error: 'Please select a city to register your retail business.' });
    }

    const [cities, allUsers] = await Promise.all([
      store.getAll('cities'),
      store.getAll('users'),
    ]);

    const matchedCity = cities.find(
      (c) => c.isActive !== false && c.name.toLowerCase() === chosenCityRaw.toLowerCase()
    );
    if (!matchedCity) {
      return res.status(400).json({
        error: 'Selected city is not available. Please pick a city configured by KBZ Super Admin.',
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const existing = allUsers.find((u) => u.email.toLowerCase() === normalizedEmail);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const assignedDist = findDistributorForCity(matchedCity.name, allUsers);
    const passwordHash = await bcrypt.hash(password, 10);
    const id = `ret-${uuidv4().slice(0, 8)}`;

    const addresses = [];
    if (address && address.line1) {
      addresses.push({
        id: `addr-${uuidv4().slice(0, 8)}`,
        label: address.label || 'Address 1 - Main Shop',
        contactName: address.contactName || ownerName,
        phone: address.phone || phone,
        line1: address.line1,
        line2: address.line2 || '',
        city: matchedCity.name,
        state: matchedCity.state,
        pincode: address.pincode || '',
        isDefault: true,
      });
    }

    const newUser = {
      id,
      email: normalizedEmail,
      passwordHash,
      role: 'retailer',
      ownerName: ownerName.trim(),
      shopName: shopName.trim(),
      phone: phone.trim(),
      gstin: String(gstin).trim().toUpperCase(),
      zone: zone.trim() || `${matchedCity.name} Zone`,
      city: matchedCity.name,
      state: matchedCity.state,
      assignedDistributorId: assignedDist ? assignedDist.id : null,
      creditLimit: 50000,
      addresses,
      createdAt: new Date().toISOString(),
    };

    await store.insert('users', newUser);
    const token = signToken(newUser);
    return res.status(201).json({
      token,
      user: sanitizeUser(newUser),
      assignedDistributorName: assignedDist ? assignedDist.shopName : null,
    });
  } catch (err) {
    return res.status(500).json({ error: 'Registration failed', details: err.message });
  }
});

// POST /api/auth/login (Supports Email OR 8-Digit Distributor ID)
router.post('/login', async (req, res) => {
  try {
    const { email, identifier, password } = req.body;
    const rawLogin = String(identifier || email || '').trim();
    if (!rawLogin || !password) {
      return res.status(400).json({ error: 'Email / Distributor ID and password are required.' });
    }

    const normalized = rawLogin.toLowerCase();
    const user = await store.findOne(
      'users',
      (u) =>
        u.email.toLowerCase() === normalized ||
        (u.distributorCode && String(u.distributorCode).trim() === rawLogin)
    );
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials.' });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid credentials.' });
    }

    const token = signToken(user);
    return res.json({ token, user: sanitizeUser(user) });
  } catch (err) {
    return res.status(500).json({ error: 'Login failed', details: err.message });
  }
});

// GET /api/auth/me
router.get('/me', authenticate, async (req, res) => {
  return res.json({ user: req.user });
});

// PUT /api/auth/profile
router.put('/profile', authenticate, async (req, res) => {
  try {
    const { ownerName, shopName, phone, gstin, zone } = req.body;
    const updated = await store.update('users', req.user.id, {
      ...(ownerName !== undefined ? { ownerName: String(ownerName).trim() } : {}),
      ...(shopName !== undefined ? { shopName: String(shopName).trim() } : {}),
      ...(phone !== undefined ? { phone: String(phone).trim() } : {}),
      ...(gstin !== undefined ? { gstin: String(gstin).trim().toUpperCase() } : {}),
      ...(zone !== undefined ? { zone: String(zone).trim() } : {}),
    });
    return res.json({ user: sanitizeUser(updated) });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update profile', details: err.message });
  }
});

// POST /api/auth/addresses
router.post('/addresses', authenticate, async (req, res) => {
  try {
    const { label, contactName, phone, line1, line2, city, state, pincode, isDefault } = req.body;
    if (!line1 || !city || !pincode) {
      return res.status(400).json({ error: 'Address line 1, city, and pincode are required.' });
    }

    const currentAddresses = [...(req.user.addresses || [])];
    const nextNumber = currentAddresses.length + 1;
    const newAddr = {
      id: `addr-${uuidv4().slice(0, 8)}`,
      label: (label || `Address ${nextNumber}`).trim(),
      contactName: (contactName || req.user.ownerName).trim(),
      phone: (phone || req.user.phone).trim(),
      line1: line1.trim(),
      line2: (line2 || '').trim(),
      city: city.trim(),
      state: (state || '').trim(),
      pincode: String(pincode).trim(),
      isDefault: Boolean(isDefault || currentAddresses.length === 0),
    };

    if (newAddr.isDefault) {
      currentAddresses.forEach((a) => {
        a.isDefault = false;
      });
    }
    currentAddresses.push(newAddr);

    const updated = await store.update('users', req.user.id, { addresses: currentAddresses });
    return res.status(201).json({ address: newAddr, user: sanitizeUser(updated) });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to save address', details: err.message });
  }
});

// PUT /api/auth/addresses/:addressId
router.put('/addresses/:addressId', authenticate, async (req, res) => {
  try {
    const { addressId } = req.params;
    const currentAddresses = [...(req.user.addresses || [])];
    const idx = currentAddresses.findIndex((a) => a.id === addressId);
    if (idx === -1) {
      return res.status(404).json({ error: 'Address not found' });
    }

    const patch = req.body;
    if (patch.isDefault) {
      currentAddresses.forEach((a) => {
        a.isDefault = false;
      });
    }

    currentAddresses[idx] = { ...currentAddresses[idx], ...patch, id: addressId };
    const updated = await store.update('users', req.user.id, { addresses: currentAddresses });
    return res.json({ address: currentAddresses[idx], user: sanitizeUser(updated) });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update address', details: err.message });
  }
});

// DELETE /api/auth/addresses/:addressId
router.delete('/addresses/:addressId', authenticate, async (req, res) => {
  try {
    const { addressId } = req.params;
    let remaining = (req.user.addresses || []).filter((a) => a.id !== addressId);
    if (remaining.length > 0 && !remaining.some((a) => a.isDefault)) {
      remaining[0].isDefault = true;
    }
    const updated = await store.update('users', req.user.id, { addresses: remaining });
    return res.json({ user: sanitizeUser(updated) });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to delete address', details: err.message });
  }
});

module.exports = router;
