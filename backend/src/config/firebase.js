const admin = require('firebase-admin');
const fs = require('fs');
const path = require('path');

let firestoreDb = null;
let firebaseAuth = null;
let isFirebaseEnabled = false;

function initFirebase() {
  if (process.env.USE_FIREBASE !== 'true') {
    console.log('[DB] Running in Local Firestore-Compatible MVP mode (data/db.json). Set USE_FIREBASE=true to connect live Firebase.');
    return { db: null, auth: null, isFirebaseEnabled: false };
  }

  try {
    if (!admin.apps.length) {
      const saPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH
        ? path.resolve(process.cwd(), process.env.FIREBASE_SERVICE_ACCOUNT_PATH)
        : null;

      if (saPath && fs.existsSync(saPath)) {
        const serviceAccount = JSON.parse(fs.readFileSync(saPath, 'utf8'));
        admin.initializeApp({
          credential: admin.credential.cert(serviceAccount),
        });
      } else if (
        process.env.FIREBASE_PROJECT_ID &&
        process.env.FIREBASE_CLIENT_EMAIL &&
        process.env.FIREBASE_PRIVATE_KEY
      ) {
        admin.initializeApp({
          credential: admin.credential.cert({
            projectId: process.env.FIREBASE_PROJECT_ID,
            clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
            privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
          }),
        });
      } else {
        throw new Error('Firebase credentials missing. Provide FIREBASE_SERVICE_ACCOUNT_PATH or env credentials.');
      }
    }

    firestoreDb = admin.firestore();
    firebaseAuth = admin.auth();
    isFirebaseEnabled = true;
    console.log('[DB] Connected to Firebase Firestore & Auth');
  } catch (err) {
    console.warn('[DB] Firebase initialization failed, falling back to local JSON store:', err.message);
    firestoreDb = null;
    firebaseAuth = null;
    isFirebaseEnabled = false;
  }

  return { db: firestoreDb, auth: firebaseAuth, isFirebaseEnabled };
}

module.exports = initFirebase();
