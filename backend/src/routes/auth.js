const express = require('express');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const store = require('../db/store');
const { authenticate, signToken } = require('../middleware/auth');
const { findDistributorForCity } = require('../utils/cityDistributor');

const router = express.Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
const MAX_LOGIN_ATTEMPTS = 5;
const LOCKOUT_WINDOW_MS = 5 * 60 * 60 * 1000; // 5 hours
const loginAttempts = new Map();

function normalizePhone10(raw) {
  const str = String(raw || '').trim();
  if (/[a-zA-Z]/.test(str)) return { error: 'Phone number cannot contain letters. Enter a 10-digit mobile number.' };
  let digits = str.replace(/[\s\-()+]/g, '');
  if (!/^\d+$/.test(digits)) {
    return { error: 'Please enter a valid 10-digit numeric phone number.' };
  }
  if (digits.startsWith('91') && digits.length === 12) {
    digits = digits.slice(2);
  }
  if (digits.length > 10) {
    return { error: 'Phone number cannot be more than 10 digits.' };
  }
  if (digits.length < 10) {
    return { error: 'Phone number must be exactly 10 digits.' };
  }
  return { value: digits };
}

function validatePincode6(raw) {
  const str = String(raw || '').trim();
  if (!/^\d{6}$/.test(str)) {
    return { error: 'Pincode must be exactly 6 numeric digits.' };
  }
  return { value: str };
}

function validateCityLetters(raw) {
  const str = String(raw || '').trim();
  if (!str || str.length < 2 || !/[a-zA-Z]/.test(str) || /\d/.test(str)) {
    return { error: 'City must contain valid letters only (no numbers).' };
  }
  return { value: str };
}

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

    const normalizedEmail = String(email).trim().toLowerCase();
    if (!EMAIL_RE.test(normalizedEmail)) {
      return res.status(400).json({ error: 'Please enter a valid email address (e.g. name@domain.com).' });
    }

    if (String(password).length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
    }

    if (ownerName.trim().length < 2 || shopName.trim().length < 2) {
      return res.status(400).json({ error: 'Owner name and Business name must each be at least 2 characters.' });
    }

    const phoneCheck = normalizePhone10(phone);
    if (phoneCheck.error) {
      return res.status(400).json({ error: phoneCheck.error });
    }

    const cleanGstin = String(gstin || '').trim().toUpperCase();
    if (cleanGstin && !GSTIN_RE.test(cleanGstin)) {
      return res.status(400).json({
        error: 'Invalid GSTIN format. Must be 15 characters (e.g. 27AABCU9603R1ZM), or leave blank.',
      });
    }

    const pincodeRaw = address?.pincode ?? req.body.pincode ?? '';
    const pinCheck = validatePincode6(pincodeRaw);
    if (pinCheck.error) {
      return res.status(400).json({ error: pinCheck.error });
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

    const existing = allUsers.find((u) => (u.email || '').toLowerCase() === normalizedEmail);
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
        contactName: address.contactName || ownerName.trim(),
        phone: phoneCheck.value,
        line1: String(address.line1).trim(),
        line2: (address.line2 || '').trim(),
        city: matchedCity.name,
        state: matchedCity.state,
        pincode: pinCheck.value,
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
      phone: phoneCheck.value,
      gstin: cleanGstin,
      zone: zone.trim() || `${matchedCity.name} Zone`,
      city: matchedCity.name,
      state: matchedCity.state,
      assignedDistributorId: assignedDist ? assignedDist.id : null,
      isSuspended: false,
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

// POST /api/auth/login (Supports Email OR 8-Digit Distributor ID, 5 max attempts in 5 hours)
router.post('/login', async (req, res) => {
  try {
    const { email, identifier, password, expectedRole } = req.body;
    const rawLogin = String(identifier || email || '').replace(/\s+/g, '').trim();
    if (!rawLogin || !password) {
      return res.status(400).json({ error: 'Email / Distributor ID and password are required.' });
    }

    const normalized = rawLogin.toLowerCase();
    const now = Date.now();
    const attemptEntry = loginAttempts.get(normalized);

    if (attemptEntry && attemptEntry.lockedUntil && now < attemptEntry.lockedUntil) {
      const remMs = attemptEntry.lockedUntil - now;
      const hrs = Math.floor(remMs / 3600000);
      const mins = Math.max(1, Math.ceil((remMs % 3600000) / 60000));
      return res.status(429).json({
        error: `Too many failed login attempts. Account locked for ${hrs}h ${mins}m.`,
      });
    }

    if (attemptEntry && now - attemptEntry.firstFailedAt > LOCKOUT_WINDOW_MS) {
      loginAttempts.delete(normalized);
    }

    const recordFailure = () => {
      const cur = loginAttempts.get(normalized);
      const nextCount = cur && now - cur.firstFailedAt <= LOCKOUT_WINDOW_MS ? cur.count + 1 : 1;
      const firstFailedAt =
        cur && now - cur.firstFailedAt <= LOCKOUT_WINDOW_MS ? cur.firstFailedAt : now;
      const lockedUntil = nextCount >= MAX_LOGIN_ATTEMPTS ? now + LOCKOUT_WINDOW_MS : 0;
      loginAttempts.set(normalized, { count: nextCount, firstFailedAt, lockedUntil });
      if (lockedUntil) {
        return res.status(429).json({
          error: 'Maximum 5 failed login attempts reached. Sign in is locked for 5 hours.',
        });
      }
      return res.status(401).json({
        error: `Invalid credentials. ${MAX_LOGIN_ATTEMPTS - nextCount} attempt(s) remaining before a 5-hour lock.`,
      });
    };

    const user = await store.findOne(
      'users',
      (u) =>
        (u.email && String(u.email).trim().toLowerCase() === normalized) ||
        (u.distributorCode !== undefined &&
          u.distributorCode !== null &&
          String(u.distributorCode).replace(/\s+/g, '').trim() === rawLogin)
    );
    if (!user || !user.passwordHash) {
      return recordFailure();
    }

    if (user.isSuspended) {
      return res.status(403).json({
        error: 'Your account has been suspended by KBZ Super Admin. Please contact support.',
      });
    }

    const rawPwd = String(password);
    const valid =
      (await bcrypt.compare(rawPwd, user.passwordHash)) ||
      (rawPwd.trim() !== rawPwd && (await bcrypt.compare(rawPwd.trim(), user.passwordHash)));

    if (!valid) {
      return recordFailure();
    }

    if (expectedRole && user.role !== expectedRole && user.role !== 'super_admin') {
      return res.status(403).json({
        error:
          expectedRole === 'distributor'
            ? 'This account is a Retailer. Please use Retailer Sign In.'
            : 'This account is a Distributor. Please use "Sign in as Distributor".',
      });
    }

    loginAttempts.delete(normalized);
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
    const patch = {};

    if (ownerName !== undefined) {
      const cleanOwner = String(ownerName).trim();
      if (cleanOwner.length < 2) {
        return res.status(400).json({ error: 'Owner / Proprietor name must be at least 2 characters.' });
      }
      patch.ownerName = cleanOwner;
    }

    if (shopName !== undefined) {
      const cleanShop = String(shopName).trim();
      if (cleanShop.length < 2) {
        return res.status(400).json({ error: 'Business / Shop name must be at least 2 characters.' });
      }
      patch.shopName = cleanShop;
    }

    if (phone !== undefined) {
      const phoneCheck = normalizePhone10(phone);
      if (phoneCheck.error) {
        return res.status(400).json({ error: phoneCheck.error });
      }
      patch.phone = phoneCheck.value;
    }

    if (gstin !== undefined) {
      const cleanGstin = String(gstin).trim().toUpperCase();
      if (cleanGstin && !GSTIN_RE.test(cleanGstin)) {
        return res.status(400).json({
          error: 'Invalid GSTIN format. Must be 15 characters (e.g. 27AABCU9603R1ZM), or leave blank.',
        });
      }
      patch.gstin = cleanGstin;
    }

    if (zone !== undefined) {
      patch.zone = String(zone).trim();
    }

    const updated = await store.update('users', req.user.id, patch);
    return res.json({ user: sanitizeUser(updated) });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update profile', details: err.message });
  }
});

// POST /api/auth/addresses
router.post('/addresses', authenticate, async (req, res) => {
  try {
    const { label, contactName, phone, line1, line2, city, state, pincode, isDefault } = req.body;
    if (!line1 || !String(line1).trim() || !city || !String(city).trim() || !pincode || !String(pincode).trim()) {
      return res.status(400).json({ error: 'Address line 1, city, and 6-digit pincode are required.' });
    }

    const cityCheck = validateCityLetters(city);
    if (cityCheck.error) {
      return res.status(400).json({ error: cityCheck.error });
    }

    const pinCheck = validatePincode6(pincode);
    if (pinCheck.error) {
      return res.status(400).json({ error: pinCheck.error });
    }

    const phoneRaw = phone !== undefined && String(phone).trim() ? phone : req.user.phone;
    const phoneCheck = normalizePhone10(phoneRaw);
    if (phoneCheck.error) {
      return res.status(400).json({ error: phoneCheck.error });
    }

    const currentAddresses = [...(req.user.addresses || [])];
    const nextNumber = currentAddresses.length + 1;
    const newAddr = {
      id: `addr-${uuidv4().slice(0, 8)}`,
      label: (label || `Address ${nextNumber}`).trim(),
      contactName: (contactName || req.user.ownerName).trim(),
      phone: phoneCheck.value,
      line1: String(line1).trim(),
      line2: (line2 || '').trim(),
      city: cityCheck.value,
      state: (state || '').trim(),
      pincode: pinCheck.value,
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

    const patch = { ...req.body };
    const merged = { ...currentAddresses[idx], ...patch, id: addressId };
    const touchesContent = ['line1', 'city', 'pincode', 'phone'].some((k) => patch[k] !== undefined);

    if (touchesContent) {
      if (!merged.line1 || !String(merged.line1).trim()) {
        return res.status(400).json({ error: 'Address line 1 is required.' });
      }
      const cityCheck = validateCityLetters(merged.city);
      if (cityCheck.error) return res.status(400).json({ error: cityCheck.error });
      const pinCheck = validatePincode6(merged.pincode);
      if (pinCheck.error) return res.status(400).json({ error: pinCheck.error });
      const phoneCheck = normalizePhone10(merged.phone);
      if (phoneCheck.error) return res.status(400).json({ error: phoneCheck.error });
      merged.city = cityCheck.value;
      merged.pincode = pinCheck.value;
      merged.phone = phoneCheck.value;
    }

    if (patch.isDefault) {
      currentAddresses.forEach((a) => {
        a.isDefault = false;
      });
    }

    currentAddresses[idx] = merged;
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

// DELETE /api/auth/account (Self-registered Retailer or Distributor deletes their own account & data)
router.delete('/account', authenticate, async (req, res) => {
  try {
    if (req.user.role === 'super_admin') {
      return res.status(403).json({ error: 'Super Admin accounts cannot be self-deleted.' });
    }

    const userId = req.user.id;
    const [notifs, orders, allUsers] = await Promise.all([
      store.query('notifications', (n) => n.recipientId === userId),
      store.query('orders', (o) => o.retailerId === userId || o.distributorId === userId),
      store.getAll('users'),
    ]);

    for (const n of notifs) {
      await store.remove('notifications', n.id);
    }

    if (req.user.role === 'retailer') {
      for (const ord of orders) {
        if (ord.retailerId === userId) {
          await store.remove('orders', ord.id);
        }
      }
    } else if (req.user.role === 'distributor') {
      for (const u of allUsers) {
        if (u.role === 'retailer' && u.assignedDistributorId === userId) {
          await store.update('users', u.id, { assignedDistributorId: null });
        }
      }
    }

    await store.remove('users', userId);
    return res.json({ deleted: true });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to delete account', details: err.message });
  }
});

module.exports = router;
