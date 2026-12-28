require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const store = require('./db/store');
const { isFirebaseEnabled } = require('./config/firebase');

const authRoutes = require('./routes/auth');
const productRoutes = require('./routes/products');
const categoryRoutes = require('./routes/categories');
const cityRoutes = require('./routes/cities');
const orderRoutes = require('./routes/orders');
const distributorRoutes = require('./routes/distributor');
const notificationRoutes = require('./routes/notifications');
const reportRoutes = require('./routes/reports');
const adminRoutes = require('./routes/admin');

const app = express();
const PORT = process.env.PORT || 4000;

const uploadDir = path.join(process.cwd(), 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

app.use(cors({ origin: '*', exposedHeaders: ['Content-Disposition'] }));
app.use(express.json({ limit: '10mb' }));
app.use('/uploads', express.static(uploadDir));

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
app.use('/api/categories', categoryRoutes);
app.use('/api/cities', cityRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/distributor', distributorRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/admin', adminRoutes);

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
