require('dotenv').config();
const express = require('express');
const cors = require('cors');
const store = require('./db/store');
const { isFirebaseEnabled } = require('./config/firebase');

const authRoutes = require('./routes/auth');
const productRoutes = require('./routes/products');
const orderRoutes = require('./routes/orders');
const distributorRoutes = require('./routes/distributor');
const notificationRoutes = require('./routes/notifications');
const reportRoutes = require('./routes/reports');

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors({ origin: '*', exposedHeaders: ['Content-Disposition'] }));
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    brand: 'KBZ Foods — A Signature Bite',
    databaseMode: isFirebaseEnabled ? 'firebase-firestore' : 'local-firestore-compatible',
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/distributor', distributorRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/reports', reportRoutes);

app.use((err, _req, res, _next) => {
  console.error('[Server Error]', err);
  res.status(500).json({ error: 'Internal server error' });
});

async function start() {
  await store.seedAll(false);
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KBZ Foods API running on http://localhost:${PORT}`);
  });
}

start();
