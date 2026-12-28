const fs = require('fs');
const path = require('path');
const { db, isFirebaseEnabled } = require('../config/firebase');
const { buildSeedData } = require('./seedData');

const DATA_DIR = path.join(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

let memoryCache = null;

function mergeMissingSeedRecords(local) {
  const seed = buildSeedData();
  let changed = false;

  for (const col of ['users', 'cities', 'categories', 'products', 'orders', 'notifications']) {
    if (!Array.isArray(local[col])) {
      local[col] = [];
      changed = true;
    }
    const existingIds = new Set(local[col].map((item) => item.id));
    for (const item of seed[col] || []) {
      if (!existingIds.has(item.id)) {
        local[col].push(item);
        changed = true;
      }
    }
  }

  const seedUserMap = Object.fromEntries((seed.users || []).map((u) => [u.id, u]));

  // Backfill state, city, distributorCode, assignedCity on legacy users if missing
  for (const u of local.users) {
    if (!u.state && u.addresses && u.addresses[0] && u.addresses[0].state) {
      u.state = u.addresses[0].state;
      changed = true;
    }
    if (!u.city && u.addresses && u.addresses[0] && u.addresses[0].city) {
      u.city = u.addresses[0].city;
      changed = true;
    }
    const seedMatch = seedUserMap[u.id];
    if (u.role === 'distributor') {
      if (!u.distributorCode && seedMatch?.distributorCode) {
        u.distributorCode = seedMatch.distributorCode;
        changed = true;
      }
      if (!u.assignedCity && (seedMatch?.assignedCity || u.addresses?.[0]?.city)) {
        u.assignedCity = seedMatch?.assignedCity || u.addresses[0].city;
        changed = true;
      }
    }
  }

  const { resolvePackTier } = require('../utils/packTiers');

  // Migrate legacy products to UOM (strips/pieces), GST-inclusive retailerRate, and 4 pack tiers (removing cartons)
  const seedProductMap = Object.fromEntries((seed.products || []).map((p) => [p.id, p]));
  for (const prod of local.products) {
    const seedProd = seedProductMap[prod.id];
    if (!prod.uom) {
      prod.uom = seedProd?.uom || 'strips';
      changed = true;
    }
    if (prod.packetsPerUnit === undefined) {
      prod.packetsPerUnit =
        seedProd?.packetsPerUnit ?? (prod.uom === 'pieces' ? 1 : prod.packetsPerStrip || 12);
      changed = true;
    }
    if (prod.retailerRate === undefined) {
      prod.retailerRate =
        seedProd?.retailerRate ?? prod.retailerRatePerStrip ?? 0;
      changed = true;
    }
    if (!prod.packTier) {
      prod.packTier = seedProd?.packTier || resolvePackTier(prod);
      changed = true;
    }
    if (
      prod.stripsPerCarton !== undefined ||
      prod.retailerRatePerCarton !== undefined ||
      prod.gstPercent !== undefined
    ) {
      delete prod.stripsPerCarton;
      delete prod.retailerRatePerCarton;
      delete prod.retailerRatePerStrip;
      delete prod.packetsPerStrip;
      delete prod.gstPercent;
      changed = true;
    }
  }

  // Ensure legacy order items have uom, qty, unitRate, packTier for uniform reporting
  for (const ord of local.orders) {
    for (const item of ord.items || []) {
      if (!item.uom) {
        item.uom = 'strips';
        changed = true;
      }
      if (item.qty === undefined) {
        item.qty = item.stripQty || 1;
        changed = true;
      }
      if (item.unitRate === undefined) {
        item.unitRate = item.retailerRatePerStrip || 0;
        changed = true;
      }
      if (item.packetsPerUnit === undefined) {
        item.packetsPerUnit = item.packetsPerStrip || 12;
        changed = true;
      }
      if (!item.packTier) {
        item.packTier = resolvePackTier(item);
        changed = true;
      }
    }
    if (ord.totalPieces === undefined) {
      ord.totalPieces = 0;
      changed = true;
    }
  }

  return changed;
}

function ensureLocalDb() {
  if (memoryCache) return memoryCache;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    const seed = buildSeedData();
    fs.writeFileSync(DB_FILE, JSON.stringify(seed, null, 2), 'utf8');
    memoryCache = seed;
    return memoryCache;
  }
  memoryCache = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  if (mergeMissingSeedRecords(memoryCache)) {
    fs.writeFileSync(DB_FILE, JSON.stringify(memoryCache, null, 2), 'utf8');
  }
  return memoryCache;
}

function saveLocalDb(data) {
  memoryCache = data;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf8');
}

async function getAll(collection) {
  if (isFirebaseEnabled && db) {
    const snap = await db.collection(collection).get();
    return snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  }
  const local = ensureLocalDb();
  return [...(local[collection] || [])];
}

async function getById(collection, id) {
  if (isFirebaseEnabled && db) {
    const doc = await db.collection(collection).doc(id).get();
    return doc.exists ? { id: doc.id, ...doc.data() } : null;
  }
  const local = ensureLocalDb();
  return (local[collection] || []).find((item) => item.id === id) || null;
}

async function findOne(collection, predicate) {
  const items = await getAll(collection);
  return items.find(predicate) || null;
}

async function query(collection, predicate) {
  const items = await getAll(collection);
  return items.filter(predicate);
}

async function insert(collection, doc) {
  if (isFirebaseEnabled && db) {
    await db.collection(collection).doc(doc.id).set(doc);
    return doc;
  }
  const local = ensureLocalDb();
  if (!local[collection]) local[collection] = [];
  local[collection].push(doc);
  saveLocalDb(local);
  return doc;
}

async function update(collection, id, patch) {
  if (isFirebaseEnabled && db) {
    const ref = db.collection(collection).doc(id);
    const snap = await ref.get();
    if (!snap.exists) return null;
    const updated = { ...snap.data(), ...patch, id };
    await ref.set(updated, { merge: true });
    return updated;
  }
  const local = ensureLocalDb();
  const list = local[collection] || [];
  const idx = list.findIndex((item) => item.id === id);
  if (idx === -1) return null;
  list[idx] = { ...list[idx], ...patch, id };
  saveLocalDb(local);
  return list[idx];
}

async function remove(collection, id) {
  if (isFirebaseEnabled && db) {
    await db.collection(collection).doc(id).delete();
    return true;
  }
  const local = ensureLocalDb();
  local[collection] = (local[collection] || []).filter((item) => item.id !== id);
  saveLocalDb(local);
  return true;
}

async function seedAll(force = false) {
  const seed = buildSeedData();
  if (isFirebaseEnabled && db) {
    for (const col of ['users', 'cities', 'categories', 'products', 'orders', 'notifications']) {
      const snap = await db.collection(col).limit(1).get();
      if (snap.empty || force) {
        const batch = db.batch();
        for (const item of seed[col]) {
          batch.set(db.collection(col).doc(item.id), item);
        }
        await batch.commit();
      }
    }
    return { mode: 'firebase', seeded: true };
  }
  if (force || !fs.existsSync(DB_FILE)) {
    saveLocalDb(seed);
  } else {
    ensureLocalDb();
  }
  return { mode: 'local', seeded: true };
}

module.exports = {
  getAll,
  getById,
  findOne,
  query,
  insert,
  update,
  remove,
  seedAll,
};
