const jwt = require('jsonwebtoken');
const { auth: firebaseAuth, isFirebaseEnabled } = require('../config/firebase');
const store = require('../db/store');

const JWT_SECRET = process.env.JWT_SECRET || 'kbz-foods-signature-bite-secret-key-2026';

function signToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    JWT_SECRET,
    { expiresIn: '30d' }
  );
}

async function authenticate(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : req.query.token;

    if (!token) {
      return res.status(401).json({ error: 'Authentication token required' });
    }

    let userId = null;

    // 1. Try Firebase ID token when Firebase is enabled
    if (isFirebaseEnabled && firebaseAuth) {
      try {
        const decodedFirebase = await firebaseAuth.verifyIdToken(token);
        userId = decodedFirebase.uid;
      } catch (_firebaseErr) {
        // Fall through to JWT verification for backend-issued tokens
      }
    }

    // 2. Verify backend JWT token
    if (!userId) {
      const decoded = jwt.verify(token, JWT_SECRET);
      userId = decoded.id;
    }

    const user = await store.getById('users', userId);
    if (!user) {
      return res.status(401).json({ error: 'User account not found' });
    }
    if (user.isSuspended) {
      return res.status(403).json({
        error: 'Your account has been suspended by KBZ Super Admin. Please contact support.',
      });
    }

    const { passwordHash, ...safeUser } = user;
    req.user = safeUser;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired session token' });
  }
}

function requireRole(roles) {
  const allowed = Array.isArray(roles) ? roles : [roles];
  return (req, res, next) => {
    if (!req.user || !allowed.includes(req.user.role)) {
      return res.status(403).json({ error: `Access restricted to ${allowed.join(' or ')} accounts` });
    }
    next();
  };
}

module.exports = { signToken, authenticate, requireRole };
