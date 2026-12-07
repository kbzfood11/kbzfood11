const express = require('express');
const fs = require('fs');
const path = require('path');
const XLSX = require('xlsx');
const { v4: uuidv4 } = require('uuid');
const store = require('../db/store');
const { authenticate, requireRole } = require('../middleware/auth');
const { matchesDateFilter, toLocalDateKey } = require('../utils/dateFilter');

const router = express.Router();

function resolveOrderState(order, retailerMap, distributorMap) {
  const fromAddr = order.shippingAddress?.state;
  if (fromAddr && String(fromAddr).trim()) return String(fromAddr).trim();
  const ret = retailerMap[order.retailerId];
  if (ret?.state) return ret.state;
  const dist = distributorMap[order.distributorId];
  if (dist?.state) return dist.state;
  return 'Maharashtra';
}

function buildPanIndiaAnalytics({ users, products, categories, orders }) {
  const distributors = users.filter((u) => u.role === 'distributor');
  const retailers = users.filter((u) => u.role === 'retailer');
  const distributorMap = Object.fromEntries(distributors.map((d) => [d.id, d]));
  const retailerMap = Object.fromEntries(retailers.map((r) => [r.id, r]));
  const productMap = Object.fromEntries(products.map((p) => [p.id, p]));

  const validOrders = orders.filter((o) => !['rejected', 'cancelled'].includes(o.status));
  const deliveredOrders = orders.filter((o) => o.status === 'delivered');
  const pendingOrders = orders.filter((o) => o.status === 'pending');
  const inTransitOrders = orders.filter((o) =>
    ['accepted', 'packed', 'out_for_delivery'].includes(o.status)
  );
  const rejectedOrders = orders.filter((o) => o.status === 'rejected');
  const cancelledOrders = orders.filter((o) => o.status === 'cancelled');

  const totalRevenue = validOrders.reduce((s, o) => s + (o.grandTotal || 0), 0);
  const deliveredRevenue = deliveredOrders.reduce((s, o) => s + (o.grandTotal || 0), 0);
  const taxableSubtotal = validOrders.reduce((s, o) => s + (o.subtotal || 0), 0);
  const gstCollected = validOrders.reduce((s, o) => s + (o.gstAmount || 0), 0);
  const totalMrpValue = validOrders.reduce((s, o) => s + (o.totalMrpValue || 0), 0);
  const totalStrips = validOrders.reduce((s, o) => s + (o.totalStrips || 0), 0);
  const totalCartons = validOrders.reduce((s, o) => s + (o.totalCartons || 0), 0);
  const totalPackets = validOrders.reduce((s, o) => s + (o.totalPackets || 0), 0);
  const avgOrderValue = validOrders.length ? Math.round(totalRevenue / validOrders.length) : 0;

  // State-wise & City-wise revenue
  const stateMap = {};
  const cityMap = {};

  for (const ord of validOrders) {
    const state = resolveOrderState(ord, retailerMap, distributorMap);
    const city = ord.shippingAddress?.city || 'Unknown';
    if (!stateMap[state]) {
      stateMap[state] = {
        state,
        ordersCount: 0,
        revenue: 0,
        packets: 0,
        strips: 0,
        cartons: 0,
        retailerSet: new Set(),
      };
    }
    stateMap[state].ordersCount += 1;
    stateMap[state].revenue += ord.grandTotal || 0;
    stateMap[state].packets += ord.totalPackets || 0;
    stateMap[state].strips += ord.totalStrips || 0;
    stateMap[state].cartons += ord.totalCartons || 0;
    stateMap[state].retailerSet.add(ord.retailerId);

    const cityKey = `${city}__${state}`;
    if (!cityMap[cityKey]) {
      cityMap[cityKey] = { city, state, ordersCount: 0, revenue: 0, packets: 0 };
    }
    cityMap[cityKey].ordersCount += 1;
    cityMap[cityKey].revenue += ord.grandTotal || 0;
    cityMap[cityKey].packets += ord.totalPackets || 0;
  }

  const stateBreakdown = Object.values(stateMap)
    .map(({ retailerSet, ...rest }) => ({
      ...rest,
      retailersCount: retailerSet.size,
    }))
    .sort((a, b) => b.revenue - a.revenue);

  const cityBreakdown = Object.values(cityMap).sort((a, b) => b.revenue - a.revenue);

  // Best-selling SKUs & MRP Tier Breakdown
  const skuMap = {};
  const mrpMap = {};
  const categoryRevenueMap = {};

  for (const ord of validOrders) {
    for (const item of ord.items || []) {
      const catalogItem = productMap[item.productId];
      const category = catalogItem?.category || 'Namkeen';

      if (!skuMap[item.productId]) {
        skuMap[item.productId] = {
          productId: item.productId,
          skuCode: item.skuCode,
          name: item.name,
          category,
          mrpPerPacket: item.mrpPerPacket,
          strips: 0,
          cartons: 0,
          packets: 0,
          revenue: 0,
          mrpValue: 0,
          ordersCount: 0,
        };
      }
      skuMap[item.productId].strips += item.stripQty || 0;
      skuMap[item.productId].cartons += item.cartonQty || 0;
      skuMap[item.productId].packets += item.totalPackets || 0;
      skuMap[item.productId].revenue += item.lineSubtotal || 0;
      skuMap[item.productId].mrpValue += item.mrpValue || 0;
      skuMap[item.productId].ordersCount += 1;

      const mrpKey = item.mrpPerPacket || 10;
      if (!mrpMap[mrpKey]) {
        mrpMap[mrpKey] = { mrp: mrpKey, label: `₹${mrpKey} Pack`, revenue: 0, packets: 0 };
      }
      mrpMap[mrpKey].revenue += item.lineSubtotal || 0;
      mrpMap[mrpKey].packets += item.totalPackets || 0;

      categoryRevenueMap[category] = (categoryRevenueMap[category] || 0) + (item.lineSubtotal || 0);
    }
  }

  const bestSellingSkus = Object.values(skuMap).sort((a, b) => b.revenue - a.revenue);
  const mrpBreakdown = Object.values(mrpMap).sort((a, b) => a.mrp - b.mrp);
  const categoryBreakdown = Object.entries(categoryRevenueMap)
    .map(([category, revenue]) => ({ category, revenue }))
    .sort((a, b) => b.revenue - a.revenue);

  // Daily Revenue Trend
  const dayMap = {};
  for (const ord of validOrders) {
    const key = toLocalDateKey(ord.createdAt);
    if (!key) continue;
    if (!dayMap[key]) {
      dayMap[key] = {
        date: key,
        label: new Date(ord.createdAt).toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
        }),
        revenue: 0,
        orders: 0,
      };
    }
    dayMap[key].revenue += ord.grandTotal || 0;
    dayMap[key].orders += 1;
  }
  const dailyTrend = Object.values(dayMap).sort((a, b) => a.date.localeCompare(b.date));

  // Distributor Metrics (Acceptance Rate, Revenue, Fulfillment Rate)
  const distributorMetrics = distributors
    .map((d) => {
      const distOrders = orders.filter((o) => o.distributorId === d.id);
      const nonCancelled = distOrders.filter((o) => o.status !== 'cancelled');
      const acceptedCount = nonCancelled.filter((o) =>
        ['accepted', 'packed', 'out_for_delivery', 'delivered'].includes(o.status)
      ).length;
      const deliveredCount = nonCancelled.filter((o) => o.status === 'delivered').length;
      const rejectedCount = nonCancelled.filter((o) => o.status === 'rejected').length;
      const pendingCount = nonCancelled.filter((o) => o.status === 'pending').length;
      const decidedCount = acceptedCount + rejectedCount;
      const acceptanceRate = decidedCount > 0 ? Math.round((acceptedCount / decidedCount) * 100) : 100;
      const fulfillmentRate =
        acceptedCount > 0 ? Math.round((deliveredCount / acceptedCount) * 100) : 0;

      const distValid = distOrders.filter((o) => !['rejected', 'cancelled'].includes(o.status));
      const distRevenue = distValid.reduce((s, o) => s + (o.grandTotal || 0), 0);
      const distDeliveredRev = distOrders
        .filter((o) => o.status === 'delivered')
        .reduce((s, o) => s + (o.grandTotal || 0), 0);

      const assignedRetailersCount = retailers.filter((r) => r.assignedDistributorId === d.id).length;

      return {
        id: d.id,
        shopName: d.shopName,
        ownerName: d.ownerName,
        email: d.email,
        phone: d.phone,
        zone: d.zone,
        state: d.state || d.addresses?.[0]?.state || 'Maharashtra',
        gstin: d.gstin,
        vehicleInfo: d.vehicleInfo || '',
        totalOrders: distOrders.length,
        acceptedCount,
        deliveredCount,
        rejectedCount,
        pendingCount,
        acceptanceRate,
        fulfillmentRate,
        totalRevenue: distRevenue,
        deliveredRevenue: distDeliveredRev,
        assignedRetailersCount,
      };
    })
    .sort((a, b) => b.totalRevenue - a.totalRevenue);

  // Overall acceptance rate across all distributors
  const totalDecided = distributorMetrics.reduce(
    (s, d) => s + d.acceptedCount + d.rejectedCount,
    0
  );
  const totalAccepted = distributorMetrics.reduce((s, d) => s + d.acceptedCount, 0);
  const overallAcceptanceRate =
    totalDecided > 0 ? Math.round((totalAccepted / totalDecided) * 100) : 100;

  // Retailer Leaderboard & Metrics
  const retailerLeaderboard = retailers
    .map((r) => {
      const retOrders = orders.filter((o) => o.retailerId === r.id);
      const retValid = retOrders.filter((o) => !['rejected', 'cancelled'].includes(o.status));
      const retDelivered = retOrders.filter((o) => o.status === 'delivered');
      const retActive = retOrders.filter((o) =>
        ['pending', 'accepted', 'packed', 'out_for_delivery'].includes(o.status)
      );
      const retRevenue = retValid.reduce((s, o) => s + (o.grandTotal || 0), 0);
      const retPackets = retValid.reduce((s, o) => s + (o.totalPackets || 0), 0);
      const avgOrder = retValid.length ? Math.round(retRevenue / retValid.length) : 0;
      const lastOrd = [...retOrders].sort(
        (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
      )[0];
      const dist = distributorMap[r.assignedDistributorId];

      return {
        id: r.id,
        shopName: r.shopName,
        ownerName: r.ownerName,
        email: r.email,
        phone: r.phone,
        gstin: r.gstin,
        zone: r.zone,
        state: r.state || r.addresses?.[0]?.state || 'Maharashtra',
        city: r.addresses?.[0]?.city || '',
        creditLimit: r.creditLimit || 50000,
        assignedDistributorId: r.assignedDistributorId || '',
        assignedDistributorName: dist?.shopName || 'Unassigned',
        totalOrders: retOrders.length,
        deliveredOrders: retDelivered.length,
        activeOrders: retActive.length,
        totalRevenue: retRevenue,
        totalPackets: retPackets,
        avgOrderValue: avgOrder,
        lastOrderDate: lastOrd ? lastOrd.createdAt : null,
        addressesCount: (r.addresses || []).length,
      };
    })
    .sort((a, b) => b.totalRevenue - a.totalRevenue)
    .map((item, index) => ({ ...item, rank: index + 1 }));

  return {
    kpis: {
      totalOrders: orders.length,
      deliveredOrders: deliveredOrders.length,
      pendingOrders: pendingOrders.length,
      inTransitOrders: inTransitOrders.length,
      rejectedOrders: rejectedOrders.length,
      cancelledOrders: cancelledOrders.length,
      totalRevenue,
      deliveredRevenue,
      taxableSubtotal,
      gstCollected,
      totalMrpValue,
      avgOrderValue,
      totalStrips,
      totalCartons,
      totalPackets,
      totalDistributors: distributors.length,
      totalRetailers: retailers.length,
      totalProducts: products.length,
      totalCategories: categories.length,
      overallAcceptanceRate,
    },
    stateBreakdown,
    cityBreakdown,
    bestSellingSkus,
    mrpBreakdown,
    categoryBreakdown,
    dailyTrend,
    distributorMetrics,
    retailerLeaderboard,
  };
}

// GET /api/admin/overview
router.get('/overview', authenticate, requireRole('super_admin'), async (req, res) => {
  try {
    const { range = 'all', date = '', startDate = '', endDate = '' } = req.query;
    const [users, products, categories, allOrders] = await Promise.all([
      store.getAll('users'),
      store.getAll('products'),
      store.getAll('categories'),
      store.getAll('orders'),
    ]);

    const filteredOrders = allOrders.filter((o) =>
      matchesDateFilter(o.createdAt, { range, date, startDate, endDate })
    );

    const analytics = buildPanIndiaAnalytics({
      users,
      products,
      categories,
      orders: filteredOrders,
    });

    return res.json({ range, ...analytics });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load admin overview', details: err.message });
  }
});

// GET /api/admin/orders
router.get('/orders', authenticate, requireRole('super_admin'), async (req, res) => {
  try {
    const {
      status = 'all',
      state = 'All',
      distributorId = '',
      retailerId = '',
      search = '',
      date = '',
      startDate = '',
      endDate = '',
      sort = 'newest',
    } = req.query;

    const [users, allOrders] = await Promise.all([
      store.getAll('users'),
      store.getAll('orders'),
    ]);

    const distributorMap = Object.fromEntries(
      users.filter((u) => u.role === 'distributor').map((d) => [d.id, d])
    );
    const retailerMap = Object.fromEntries(
      users.filter((u) => u.role === 'retailer').map((r) => [r.id, r])
    );

    let orders = allOrders.map((o) => ({
      ...o,
      state: resolveOrderState(o, retailerMap, distributorMap),
      distributorName: distributorMap[o.distributorId]?.shopName || 'Unassigned',
    }));

    if (status && status !== 'all') {
      if (status === 'active') {
        orders = orders.filter((o) =>
          ['pending', 'accepted', 'packed', 'out_for_delivery'].includes(o.status)
        );
      } else {
        orders = orders.filter((o) => o.status === status);
      }
    }

    if (state && state !== 'All') {
      orders = orders.filter((o) => o.state.toLowerCase() === String(state).toLowerCase());
    }
    if (distributorId) {
      orders = orders.filter((o) => o.distributorId === distributorId);
    }
    if (retailerId) {
      orders = orders.filter((o) => o.retailerId === retailerId);
    }

    if (date || startDate || endDate) {
      orders = orders.filter((o) =>
        matchesDateFilter(o.createdAt, { range: 'all', date, startDate, endDate })
      );
    }

    if (search && String(search).trim()) {
      const q = String(search).trim().toLowerCase();
      orders = orders.filter(
        (o) =>
          (o.orderNumber || '').toLowerCase().includes(q) ||
          (o.retailerName || '').toLowerCase().includes(q) ||
          (o.distributorName || '').toLowerCase().includes(q) ||
          (o.shippingAddress?.city || '').toLowerCase().includes(q) ||
          (o.state || '').toLowerCase().includes(q)
      );
    }

    if (sort === 'oldest') {
      orders.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    } else if (sort === 'amount_desc') {
      orders.sort((a, b) => b.grandTotal - a.grandTotal);
    } else {
      orders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }

    const availableStates = Array.from(
      new Set(allOrders.map((o) => resolveOrderState(o, retailerMap, distributorMap)))
    ).sort();

    return res.json({ orders, availableStates });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load pan-India orders', details: err.message });
  }
});

// PATCH /api/admin/retailers/:id/assign-distributor
router.patch(
  '/retailers/:id/assign-distributor',
  authenticate,
  requireRole('super_admin'),
  async (req, res) => {
    try {
      const { distributorId } = req.body;
      const retailer = await store.getById('users', req.params.id);
      if (!retailer || retailer.role !== 'retailer') {
        return res.status(404).json({ error: 'Retailer not found' });
      }
      const distributor = await store.getById('users', distributorId);
      if (!distributor || distributor.role !== 'distributor') {
        return res.status(400).json({ error: 'Invalid distributor selected' });
      }
      const updated = await store.update('users', retailer.id, {
        assignedDistributorId: distributor.id,
      });
      const { passwordHash, ...safe } = updated;
      return res.json({ retailer: safe });
    } catch (err) {
      return res.status(500).json({ error: 'Failed to reassign distributor', details: err.message });
    }
  }
);

// POST /api/admin/upload-image (Base64 data URL upload for product photos)
router.post('/upload-image', authenticate, requireRole('super_admin'), async (req, res) => {
  try {
    const { filename = 'product.png', dataUrl } = req.body;
    if (!dataUrl || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
      return res.status(400).json({ error: 'Valid base64 image dataUrl is required.' });
    }

    const matches = dataUrl.match(/^data:image\/([a-zA-Z0-9+.-]+);base64,(.+)$/);
    if (!matches) {
      return res.status(400).json({ error: 'Malformed image data URL.' });
    }

    const extRaw = matches[1].toLowerCase().replace('jpeg', 'jpg').replace('svg+xml', 'svg');
    const ext = ['png', 'jpg', 'webp', 'gif'].includes(extRaw) ? extRaw : 'png';
    const base64Data = matches[2];
    const uploadDir = path.join(process.cwd(), 'uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }

    const safeBase = String(filename)
      .replace(/\.[^/.]+$/, '')
      .replace(/[^a-zA-Z0-9_-]/g, '-')
      .slice(0, 32);
    const outName = `${safeBase || 'sku'}-${uuidv4().slice(0, 8)}.${ext}`;
    fs.writeFileSync(path.join(uploadDir, outName), Buffer.from(base64Data, 'base64'));

    const host = req.get('host');
    const protocol = req.protocol || 'http';
    const imageUrl = `${protocol}://${host}/uploads/${outName}`;
    return res.status(201).json({ imageUrl, path: `/uploads/${outName}` });
  } catch (err) {
    return res.status(500).json({ error: 'Image upload failed', details: err.message });
  }
});

// GET /api/admin/reports/export
router.get('/reports/export', authenticate, requireRole('super_admin'), async (req, res) => {
  try {
    const {
      format = 'xlsx',
      range = 'all',
      date = '',
      startDate = '',
      endDate = '',
      status = 'all',
      state = 'All',
    } = req.query;

    const [users, products, categories, allOrders] = await Promise.all([
      store.getAll('users'),
      store.getAll('products'),
      store.getAll('categories'),
      store.getAll('orders'),
    ]);

    const distributorMap = Object.fromEntries(
      users.filter((u) => u.role === 'distributor').map((d) => [d.id, d])
    );
    const retailerMap = Object.fromEntries(
      users.filter((u) => u.role === 'retailer').map((r) => [r.id, r])
    );

    let orders = allOrders
      .filter((o) => matchesDateFilter(o.createdAt, { range, date, startDate, endDate }))
      .map((o) => ({
        ...o,
        state: resolveOrderState(o, retailerMap, distributorMap),
        distributorName: distributorMap[o.distributorId]?.shopName || 'Unassigned',
      }));

    if (status && status !== 'all') {
      orders = orders.filter((o) => o.status === status);
    }
    if (state && state !== 'All') {
      orders = orders.filter((o) => o.state.toLowerCase() === String(state).toLowerCase());
    }
    orders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    const summaryRows = orders.map((o) => ({
      'Order Number': o.orderNumber,
      'Order Date': new Date(o.createdAt).toLocaleString('en-IN'),
      State: o.state,
      City: o.shippingAddress?.city || '',
      Distributor: o.distributorName,
      Retailer: o.retailerName,
      'Retailer GSTIN': o.retailerGstin || 'N/A',
      Strips: o.totalStrips,
      Cartons: o.totalCartons,
      Packets: o.totalPackets,
      'Subtotal (INR)': o.subtotal,
      'GST 12% (INR)': o.gstAmount,
      'Grand Total (INR)': o.grandTotal,
      Status: o.status.toUpperCase(),
    }));

    const stamp = new Date().toISOString().slice(0, 10);

    if (format === 'csv') {
      const headers = summaryRows.length
        ? Object.keys(summaryRows[0])
        : ['Order Number', 'State', 'Retailer', 'Grand Total (INR)', 'Status'];
      const esc = (v) => {
        const s = String(v ?? '');
        return s.includes(',') || s.includes('"') || s.includes('\n')
          ? `"${s.replace(/"/g, '""')}"`
          : s;
      };
      const csv =
        '\uFEFF' +
        [headers.map(esc).join(','), ...summaryRows.map((r) => headers.map((h) => esc(r[h])).join(','))].join(
          '\r\n'
        );
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="KBZ-India-Admin-Report-${stamp}.csv"`
      );
      return res.send(csv);
    }

    const analytics = buildPanIndiaAnalytics({ users, products, categories, orders });
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(summaryRows.length ? summaryRows : [{ Message: 'No orders matched' }]),
      'All India Orders'
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(
        analytics.stateBreakdown.length
          ? analytics.stateBreakdown
          : [{ Message: 'No state data' }]
      ),
      'State Wise Revenue'
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(
        analytics.bestSellingSkus.length
          ? analytics.bestSellingSkus
          : [{ Message: 'No SKU data' }]
      ),
      'Best Selling SKUs'
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(
        analytics.distributorMetrics.map((d) => ({
          Distributor: d.shopName,
          State: d.state,
          Zone: d.zone,
          Orders: d.totalOrders,
          'Acceptance Rate %': d.acceptanceRate,
          'Fulfillment Rate %': d.fulfillmentRate,
          'Revenue (INR)': d.totalRevenue,
        }))
      ),
      'Distributor Performance'
    );

    const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="KBZ-India-Admin-Report-${stamp}.xlsx"`
    );
    return res.send(buffer);
  } catch (err) {
    return res.status(500).json({ error: 'Admin export failed', details: err.message });
  }
});

module.exports = router;
