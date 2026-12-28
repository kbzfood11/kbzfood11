require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { db, bucket, isFirebaseEnabled } = require('../config/firebase');

const DB_FILE = path.join(__dirname, '../../data/db.json');
const UPLOAD_DIR = path.join(__dirname, '../../uploads');
const COLLECTIONS = ['users', 'cities', 'categories', 'products', 'orders', 'notifications'];

function mimeFromExt(fileName) {
  const ext = path.extname(fileName).toLowerCase();
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  if (ext === '.webp') return 'image/webp';
  if (ext === '.gif') return 'image/gif';
  return 'image/png';
}

async function migrateLocalImages(products) {
  if (!bucket) {
    console.log('[Migrate] FIREBASE_STORAGE_BUCKET not set — keeping existing product imageUrl values.');
    return products;
  }

  let uploadedCount = 0;
  const updated = [];
  for (const prod of products) {
    const rawUrl = String(prod.imageUrl || '').trim();
    const match = rawUrl.match(/\/uploads\/([^/?#]+)$/);
    if (match) {
      const fileName = decodeURIComponent(match[1]);
      const localPath = path.join(UPLOAD_DIR, fileName);
      if (fs.existsSync(localPath)) {
        const storageFile = bucket.file(`kbz-products/${fileName}`);
        await storageFile.save(fs.readFileSync(localPath), {
          metadata: { contentType: mimeFromExt(fileName) },
        });
        await storageFile.makePublic();
        const firebaseUrl = `https://storage.googleapis.com/${bucket.name}/kbz-products/${fileName}`;
        uploadedCount += 1;
        updated.push({ ...prod, imageUrl: firebaseUrl });
        continue;
      }
    }
    updated.push(prod);
  }
  console.log(`[Migrate] Uploaded ${uploadedCount} product image(s) to Firebase Storage (${bucket.name}).`);
  return updated;
}

async function batchWriteCollection(colName, docs) {
  const CHUNK = 400;
  for (let i = 0; i < docs.length; i += CHUNK) {
    const batch = db.batch();
    const slice = docs.slice(i, i + CHUNK);
    for (const item of slice) {
      if (!item || !item.id) continue;
      batch.set(db.collection(colName).doc(String(item.id)), item, { merge: true });
    }
    await batch.commit();
  }
}

(async () => {
  if (!isFirebaseEnabled || !db) {
    console.error(
      '[Migrate] Firebase is NOT active. Set USE_FIREBASE=true and valid credentials in backend/.env first.'
    );
    process.exit(1);
  }

  if (!fs.existsSync(DB_FILE)) {
    console.error(`[Migrate] Local database file not found at ${DB_FILE}`);
    process.exit(1);
  }

  const localData = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  localData.products = await migrateLocalImages(localData.products || []);

  // Save updated Firebase Storage URLs back to local db.json as backup
  fs.writeFileSync(DB_FILE, JSON.stringify(localData, null, 2), 'utf8');

  for (const col of COLLECTIONS) {
    const items = localData[col] || [];
    await batchWriteCollection(col, items);
    console.log(`[Migrate] Synced ${items.length} document(s) -> Firestore collection "${col}"`);
  }

  console.log('[Migrate] All local data and images migrated cleanly to Firebase!');
  process.exit(0);
})().catch((err) => {
  console.error('[Migrate] Failed:', err);
  process.exit(1);
});
