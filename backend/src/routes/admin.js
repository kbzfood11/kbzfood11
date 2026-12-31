const express = require('express');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const XLSX = require('xlsx');
const { v4: uuidv4 } = require('uuid');
const { isFirebaseEnabled, bucket } = require('../config/firebase');
const store = require('../db/store');
const { authenticate, requireRole } = require('../middleware/auth');
const { matchesDateFilter, toLocalDateKey } = require('../utils/dateFilter');
const { getDistributorCity, getRetailerCity } = require('../utils/cityDistributor');
const { PACK_TIERS, resolvePackTier } = require('../utils/packTiers');

const router = express.Router();

function resolveOrderCity(order, retailerMap, distributorMap) {
  const fromAddr = order.shippingAddress?.city;
  if (fromAddr && String(fromAddr).trim()) return String(fromAddr).trim();
  const ret = retailerMap[order.retailerId];
  if (ret) {
    const rCity = getRetailerCity(ret);
    if (rCity) return rCity;
  }
  const dist = distributorMap[order.distributorId];
  if (dist) {
    const dCity = getDistributorCity(dist);
    if (dCity) return dCity;
  }
  return '';
}

function resolveOrderState(order, retailerMap, distributorMap, cityMapByLower = {}) {
  const city = resolveOrderCity(order, retailerMap, distributorMap);
  if (city && cityMapByLower[city.toLowerCase()]) {
    return cityMapByLower[city.toLowerCase()].state;
  }
  const fromAddr = order.shippingAddress?.state;
  if (fromAddr && String(fromAddr).trim()) return String(fromAddr).trim();
  const ret = retailerMap[order.retailerId];
  if (ret?.state) return ret.state;
  const dist = distributorMap[order.distributorId];
  if (dist?.state) return dist.state;
  return 'Maharashtra';
}

function generate8DigitCode(users) {
  const used = new Set(users.map((u) => String(u.distributorCode || '')));
  for (let i = 0; i < 50; i++) {
    const candidate = String(Math.floor(10000000 + Math.random() * 90000000));
    if (!used.has(candidate)) return candidate;
  }
  return String(Date.now()).slice(-8);
}

function buildPanIndiaAnalytics({ users, products, categories, cities = [], orders }) {
  const distributors = users.filter((u) => u.role === 'distributor');
  const retailers = users.filter((u) => u.role === 'retailer');
  const distributorMap = Object.fromEntries(distributors.map((d) => [d.id, d]));
  const retailerMap = Object.fromEntries(retailers.map((r) => [r.id, r]));
  const productMap = Object.fromEntries(products.map((p) => [p.id, p]));

  const activeCities = cities.filter((c) => c.isActive !== false);
  const addedCityMap = Object.fromEntries(
    activeCities.map((c) => [c.name.trim().toLowerCase(), c])
  );

  // Scope orders to added cities when cities are configured
  const scopedOrders =
    activeCities.length > 0
      ? orders.filter((o) => {
          const cName = resolveOrderCity(o, retailerMap, distributorMap).toLowerCase();
          return Boolean(addedCityMap[cName]);
        })
      : orders;

  const validOrders = scopedOrders.filter((o) => !['rejected', 'cancelled'].includes(o.status));
  const deliveredOrders = scopedOrders.filter((o) => o.status === 'delivered');
  const pendingOrders = scopedOrders.filter((o) => o.status === 'pending');
  const inTransitOrders = scopedOrders.filter((o) =>
    ['accepted', 'packed', 'out_for_delivery'].includes(o.status)
  );
  const rejectedOrders = scopedOrders.filter((o) => o.status === 'rejected');
  const cancelledOrders = scopedOrders.filter((o) => o.status === 'cancelled');

  const totalRevenue = validOrders.reduce((s, o) => s + (o.grandTotal || 0), 0);
  const deliveredRevenue = deliveredOrders.reduce((s, o) => s + (o.grandTotal || 0), 0);
  const totalMrpValue = validOrders.reduce((s, o) => s + (o.totalMrpValue || 0), 0);
  const totalStrips = validOrders.reduce((s, o) => s + (o.totalStrips || 0), 0);
  const totalPieces = validOrders.reduce((s, o) => s + (o.totalPieces || 0), 0);
  const totalPackets = validOrders.reduce((s, o) => s + (o.totalPackets || 0), 0);
  const avgOrderValue = validOrders.length ? Math.round(totalRevenue / validOrders.length) : 0;

  // State-wise & Added-City-Only revenue
  const stateMap = {};
  const cityStatsMap = {};

  for (const c of activeCities) {
    const key = c.name.trim().toLowerCase();
    cityStatsMap[key] = {
      city: c.name,
      state: c.state,
      ordersCount: 0,
      revenue: 0,
      packets: 0,
      distributorsCount: distributors.filter(
        (d) => getDistributorCity(d).toLowerCase() === key
      ).length,
      retailersCount: retailers.filter(
        (r) => getRetailerCity(r).toLowerCase() === key
      ).length,
    };
  }

  for (const ord of validOrders) {
    const cityName = resolveOrderCity(ord, retailerMap, distributorMap);
    const cityLower = cityName.toLowerCase();
    const matchedCity = addedCityMap[cityLower];
    const state = resolveOrderState(ord, retailerMap, distributorMap, addedCityMap);

    if (!stateMap[state]) {
      stateMap[state] = {
        state,
        ordersCount: 0,
        revenue: 0,
        packets: 0,
        strips: 0,
        pieces: 0,
        retailerSet: new Set(),
      };
    }
    stateMap[state].ordersCount += 1;
    stateMap[state].revenue += ord.grandTotal || 0;
    stateMap[state].packets += ord.totalPackets || 0;
    stateMap[state].strips += ord.totalStrips || 0;
    stateMap[state].pieces += ord.totalPieces || 0;
    stateMap[state].retailerSet.add(ord.retailerId);

    if (matchedCity && cityStatsMap[cityLower]) {
      cityStatsMap[cityLower].ordersCount += 1;
      cityStatsMap[cityLower].revenue += ord.grandTotal || 0;
      cityStatsMap[cityLower].packets += ord.totalPackets || 0;
    }
  }

  const stateBreakdown = Object.values(stateMap)
    .map(({ retailerSet, ...rest }) => ({
      ...rest,
      retailersCount: retailerSet.size,
    }))
    .sort((a, b) => b.revenue - a.revenue);

  const cityBreakdown = Object.values(cityStatsMap).sort(
    (a, b) => b.revenue - a.revenue || a.city.localeCompare(b.city)
  );

  // Best-selling SKUs & 4 Pack Tier Breakdown (₹5 Pack, ₹10 Pack, Family Pack, Sweets)
  const skuMap = {};
  const tierMap = Object.fromEntries(
    PACK_TIERS.map((label) => [label, { tier: label, label, revenue: 0, packets: 0, units: 0 }])
  );
  const categoryRevenueMap = {};

  for (const ord of validOrders) {
    for (const item of ord.items || []) {
      const catalogItem = productMap[item.productId];
      const category = item.category || catalogItem?.category || 'Namkeen';
      const uom = item.uom || catalogItem?.uom || 'strips';
      const itemQty = Number(item.qty ?? item.stripQty ?? 0);
      const packTier = resolvePackTier({
        packTier: item.packTier || catalogItem?.packTier,
        category,
        name: item.name,
        mrpPerPacket: item.mrpPerPacket,
      });

      if (!skuMap[item.productId]) {
        skuMap[item.productId] = {
          productId: item.productId,
          skuCode: item.skuCode,
          name: item.name,
          category,
          packTier,
          uom,
          mrpPerPacket: item.mrpPerPacket,
          units: 0,
          strips: 0,
          pieces: 0,
          packets: 0,
          revenue: 0,
          mrpValue: 0,
          ordersCount: 0,
        };
      }
      skuMap[item.productId].units += itemQty;
      if (uom === 'pieces') {
        skuMap[item.productId].pieces += itemQty;
      } else {
        skuMap[item.productId].strips += itemQty;
      }
      skuMap[item.productId].packets += item.totalPackets || 0;
      skuMap[item.productId].revenue += item.lineSubtotal || 0;
      skuMap[item.productId].mrpValue += item.mrpValue || 0;
      skuMap[item.productId].ordersCount += 1;

      tierMap[packTier].revenue += item.lineSubtotal || 0;
      tierMap[packTier].packets += item.totalPackets || 0;
      tierMap[packTier].units += itemQty;

      categoryRevenueMap[category] = (categoryRevenueMap[category] || 0) + (item.lineSubtotal || 0);
    }
  }

  const bestSellingSkus = Object.values(skuMap).sort((a, b) => b.revenue - a.revenue);
  const mrpBreakdown = PACK_TIERS.map((label) => tierMap[label]);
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
      const distOrders = scopedOrders.filter((o) => o.distributorId === d.id);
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
      const assignedCity = getDistributorCity(d);

      return {
        id: d.id,
        distributorCode: d.distributorCode || '',
        shopName: d.shopName,
        ownerName: d.ownerName,
        email: d.email,
        phone: d.phone,
        zone: d.zone,
        assignedCity,
        state: d.state || addedCityMap[assignedCity.toLowerCase()]?.state || d.addresses?.[0]?.state || 'Maharashtra',
        gstin: d.gstin || '',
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

  // Distributor City-Wise Report (Strictly from Added Cities only)
  const distributorCityReport = [];
  for (const c of activeCities) {
    const cityKey = c.name.trim().toLowerCase();
    const cityDistributors = distributorMetrics.filter(
      (d) => (d.assignedCity || '').trim().toLowerCase() === cityKey
    );
    const cityRetailersCount = retailers.filter(
      (r) => getRetailerCity(r).toLowerCase() === cityKey
    ).length;

    if (cityDistributors.length === 0) {
      distributorCityReport.push({
        city: c.name,
        state: c.state,
        distributorId: '',
        distributorCode: '',
        distributorName: 'No Distributor Assigned',
        ownerName: '-',
        phone: '-',
        ordersCount: cityStatsMap[cityKey]?.ordersCount || 0,
        deliveredCount: 0,
        acceptanceRate: 0,
        fulfillmentRate: 0,
        revenue: cityStatsMap[cityKey]?.revenue || 0,
        retailersCount: cityRetailersCount,
      });
    } else {
      for (const dist of cityDistributors) {
        const cityDistOrders = scopedOrders.filter(
          (o) => resolveOrderCity(o, retailerMap, distributorMap).toLowerCase() === cityKey
        );
        const validCityDist = cityDistOrders.filter(
          (o) => !['rejected', 'cancelled'].includes(o.status)
        );
        const deliveredCityDist = cityDistOrders.filter((o) => o.status === 'delivered');
        const acceptedCityDist = cityDistOrders.filter((o) =>
          ['accepted', 'packed', 'out_for_delivery', 'delivered'].includes(o.status)
        ).length;
        const rejectedCityDist = cityDistOrders.filter((o) => o.status === 'rejected').length;
        const decided = acceptedCityDist + rejectedCityDist;

        distributorCityReport.push({
          city: c.name,
          state: c.state,
          distributorId: dist.id,
          distributorCode: dist.distributorCode,
          distributorName: dist.shopName,
          ownerName: dist.ownerName,
          phone: dist.phone,
          ordersCount: validCityDist.length,
          deliveredCount: deliveredCityDist.length,
          acceptanceRate: decided > 0 ? Math.round((acceptedCityDist / decided) * 100) : 100,
          fulfillmentRate:
            acceptedCityDist > 0 ? Math.round((deliveredCityDist.length / acceptedCityDist) * 100) : 0,
          revenue: validCityDist.reduce((s, o) => s + (o.grandTotal || 0), 0),
          retailersCount: retailers.filter(
            (r) =>
              r.assignedDistributorId === dist.id &&
              getRetailerCity(r).toLowerCase() === cityKey
          ).length,
        });
      }
    }
  }
  distributorCityReport.sort((a, b) => b.revenue - a.revenue || a.city.localeCompare(b.city));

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
      const retOrders = scopedOrders.filter((o) => o.retailerId === r.id);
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
        city: r.addresses?.[0]?.city || r.city || '',
        isSuspended: Boolean(r.isSuspended),
        assignedDistributorId: r.assignedDistributorId || '',
        assignedDistributorName: dist?.shopName || 'Unassigned',
        totalOrders: retValid.length,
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
      totalOrders: scopedOrders.length,
      deliveredOrders: deliveredOrders.length,
      pendingOrders: pendingOrders.length,
      inTransitOrders: inTransitOrders.length,
      rejectedOrders: rejectedOrders.length,
      cancelledOrders: cancelledOrders.length,
      totalRevenue,
      deliveredRevenue,
      totalMrpValue,
      avgOrderValue,
      totalStrips,
      totalPieces,
      totalPackets,
      totalDistributors: distributors.length,
      totalRetailers: retailers.length,
      totalProducts: products.length,
      totalCategories: categories.length,
      totalCities: activeCities.length,
      overallAcceptanceRate,
    },
    stateBreakdown,
    cityBreakdown,
    distributorCityReport,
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
    const {
      range = 'all',
      date = '',
      startDate = '',
      endDate = '',
      state = 'All',
      status = 'all',
    } = req.query;
    const [users, products, categories, cities, allOrders] = await Promise.all([
      store.getAll('users'),
      store.getAll('products'),
      store.getAll('categories'),
      store.getAll('cities'),
      store.getAll('orders'),
    ]);

    const distributorMap = Object.fromEntries(
      users.filter((u) => u.role === 'distributor').map((d) => [d.id, d])
    );
    const retailerMap = Object.fromEntries(
      users.filter((u) => u.role === 'retailer').map((r) => [r.id, r])
    );
    const activeCities = cities.filter((c) => c.isActive !== false);
    const addedCityMap = Object.fromEntries(
      activeCities.map((c) => [c.name.trim().toLowerCase(), c])
    );

    const availableStates = Array.from(
      new Set(allOrders.map((o) => resolveOrderState(o, retailerMap, distributorMap, addedCityMap)))
    ).sort();

    let filteredOrders = allOrders.filter((o) =>
      matchesDateFilter(o.createdAt, { range, date, startDate, endDate })
    );

    if (state && state !== 'All') {
      filteredOrders = filteredOrders.filter(
        (o) =>
          resolveOrderState(o, retailerMap, distributorMap, addedCityMap).toLowerCase() ===
          String(state).toLowerCase()
      );
    }

    if (status && status !== 'all') {
      if (status === 'active') {
        filteredOrders = filteredOrders.filter((o) =>
          ['pending', 'accepted', 'packed', 'out_for_delivery'].includes(o.status)
        );
      } else {
        filteredOrders = filteredOrders.filter((o) => o.status === status);
      }
    }

    const analytics = buildPanIndiaAnalytics({
      users,
      products,
      categories,
      cities,
      orders: filteredOrders,
    });

    return res.json({ range, availableStates, ...analytics });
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
      range = 'all',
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

    if ((range && range !== 'all') || date || startDate || endDate) {
      orders = orders.filter((o) =>
        matchesDateFilter(o.createdAt, { range, date, startDate, endDate })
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

// POST /api/admin/distributors (Super Admin creates Distributor Account with 8-digit ID & password)
router.post('/distributors', authenticate, requireRole('super_admin'), async (req, res) => {
  try {
    const {
      shopName,
      ownerName,
      phone,
      city,
      zone = '',
      gstin = '',
      vehicleInfo = '',
      distributorCode,
      password,
      email = '',
    } = req.body;

    const cleanName = String(shopName || ownerName || '').trim();
    if (!cleanName || !phone || !city) {
      return res.status(400).json({ error: 'Distributor name, phone number, and assigned city are required.' });
    }

    const [cities, users] = await Promise.all([
      store.getAll('cities'),
      store.getAll('users'),
    ]);

    const matchedCity = cities.find(
      (c) => c.isActive !== false && c.name.toLowerCase() === String(city).trim().toLowerCase()
    );
    if (!matchedCity) {
      return res.status(400).json({ error: 'Selected city must be one of the added active cities.' });
    }

    const existingCityDist = users.find(
      (u) =>
        u.role === 'distributor' &&
        !u.isSuspended &&
        getDistributorCity(u).toLowerCase() === matchedCity.name.toLowerCase()
    );
    if (existingCityDist) {
      return res.status(409).json({
        error: `${matchedCity.name} already has distributor "${existingCityDist.shopName}". Only 1 distributor is allowed per city.`,
      });
    }

    const code = distributorCode ? String(distributorCode).trim() : generate8DigitCode(users);
    if (!/^\d{8}$/.test(code)) {
      return res.status(400).json({ error: 'Distributor ID must be exactly 8 numeric digits.' });
    }
    if (users.some((u) => String(u.distributorCode || '') === code)) {
      return res.status(409).json({ error: `Distributor ID ${code} is already in use.` });
    }

    const rawPassword =
      password && String(password).trim()
        ? String(password).trim()
        : `KBZ#${Math.floor(1000 + Math.random() * 9000)}`;

    if (rawPassword.length < 4) {
      return res.status(400).json({ error: 'Password must be at least 4 characters.' });
    }

    const cleanEmail = email
      ? String(email).trim().toLowerCase()
      : `${code}@distributor.kbzfoods.com`;

    if (users.some((u) => u.email.toLowerCase() === cleanEmail)) {
      return res.status(409).json({ error: `Email ${cleanEmail} already exists.` });
    }

    const passwordHash = await bcrypt.hash(rawPassword, 10);
    const id = `dist-${uuidv4().slice(0, 8)}`;

    const newDist = {
      id,
      email: cleanEmail,
      distributorCode: code,
      passwordHash,
      role: 'distributor',
      ownerName: String(ownerName || cleanName).trim(),
      shopName: cleanName,
      phone: String(phone).trim(),
      gstin: String(gstin).trim().toUpperCase(),
      zone: String(zone).trim() || `${matchedCity.name} Territory`,
      assignedCity: matchedCity.name,
      state: matchedCity.state,
      vehicleInfo: String(vehicleInfo).trim(),
      addresses: [
        {
          id: `addr-${uuidv4().slice(0, 8)}`,
          label: `Address 1 - ${matchedCity.name} Depot`,
          contactName: String(ownerName || cleanName).trim(),
          phone: String(phone).trim(),
          line1: `${matchedCity.name} Distribution Hub`,
          line2: '',
          city: matchedCity.name,
          state: matchedCity.state,
          pincode: '',
          isDefault: true,
        },
      ],
      createdAt: new Date().toISOString(),
    };

    await store.insert('users', newDist);

    // Auto-link retailers in this city to the new distributor (1 distributor per city)
    let linkedRetailersCount = 0;
    for (const u of users) {
      if (
        u.role === 'retailer' &&
        getRetailerCity(u).toLowerCase() === matchedCity.name.toLowerCase()
      ) {
        await store.update('users', u.id, { assignedDistributorId: id });
        linkedRetailersCount += 1;
      }
    }

    const { passwordHash: _ph, ...safe } = newDist;
    return res.status(201).json({
      distributor: safe,
      credentials: { distributorCode: code, password: rawPassword },
      linkedRetailersCount,
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to create distributor account', details: err.message });
  }
});

// PUT /api/admin/distributors/:id (Edit distributor details / assigned city)
router.put('/distributors/:id', authenticate, requireRole('super_admin'), async (req, res) => {
  try {
    const existing = await store.getById('users', req.params.id);
    if (!existing || existing.role !== 'distributor') {
      return res.status(404).json({ error: 'Distributor not found' });
    }

    const { shopName, ownerName, phone, city, zone, gstin, vehicleInfo } = req.body;
    const patch = {
      ...(shopName !== undefined ? { shopName: String(shopName).trim() } : {}),
      ...(ownerName !== undefined ? { ownerName: String(ownerName).trim() } : {}),
      ...(phone !== undefined ? { phone: String(phone).trim() } : {}),
      ...(zone !== undefined ? { zone: String(zone).trim() } : {}),
      ...(gstin !== undefined ? { gstin: String(gstin).trim().toUpperCase() } : {}),
      ...(vehicleInfo !== undefined ? { vehicleInfo: String(vehicleInfo).trim() } : {}),
      updatedAt: new Date().toISOString(),
    };

    if (city !== undefined && String(city).trim()) {
      const [cities, allUsers] = await Promise.all([
        store.getAll('cities'),
        store.getAll('users'),
      ]);
      const matchedCity = cities.find(
        (c) => c.isActive !== false && c.name.toLowerCase() === String(city).trim().toLowerCase()
      );
      if (!matchedCity) {
        return res.status(400).json({ error: 'Selected city must be one of the added active cities.' });
      }
      const existingOther = allUsers.find(
        (u) =>
          u.role === 'distributor' &&
          u.id !== existing.id &&
          !u.isSuspended &&
          getDistributorCity(u).toLowerCase() === matchedCity.name.toLowerCase()
      );
      if (existingOther) {
        return res.status(409).json({
          error: `${matchedCity.name} already has distributor "${existingOther.shopName}". Only 1 distributor is allowed per city.`,
        });
      }
      patch.assignedCity = matchedCity.name;
      patch.state = matchedCity.state;
    }

    const updated = await store.update('users', existing.id, patch);

    // Link retailers in updated city to this distributor (1 distributor per city)
    if (patch.assignedCity) {
      const allUsers = await store.getAll('users');
      for (const u of allUsers) {
        if (
          u.role === 'retailer' &&
          getRetailerCity(u).toLowerCase() === patch.assignedCity.toLowerCase()
        ) {
          await store.update('users', u.id, { assignedDistributorId: existing.id });
        }
      }
    }

    const { passwordHash: _ph, ...safe } = updated;
    return res.json({ distributor: safe });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update distributor', details: err.message });
  }
});

// PATCH /api/admin/distributors/:id/password (Change distributor password)
router.patch(
  '/distributors/:id/password',
  authenticate,
  requireRole('super_admin'),
  async (req, res) => {
    try {
      const { newPassword } = req.body;
      if (!newPassword || String(newPassword).trim().length < 4) {
        return res.status(400).json({ error: 'New password must be at least 4 characters.' });
      }
      const existing = await store.getById('users', req.params.id);
      if (!existing || existing.role !== 'distributor') {
        return res.status(404).json({ error: 'Distributor not found' });
      }
      const passwordHash = await bcrypt.hash(String(newPassword).trim(), 10);
      await store.update('users', existing.id, {
        passwordHash,
        updatedAt: new Date().toISOString(),
      });
      return res.json({ updated: true, distributorCode: existing.distributorCode });
    } catch (err) {
      return res.status(500).json({ error: 'Failed to change distributor password', details: err.message });
    }
  }
);

// DELETE /api/admin/distributors/:id (Permanently delete distributor & unassign retailers)
router.delete('/distributors/:id', authenticate, requireRole('super_admin'), async (req, res) => {
  try {
    const existing = await store.getById('users', req.params.id);
    if (!existing || existing.role !== 'distributor') {
      return res.status(404).json({ error: 'Distributor not found' });
    }

    const [notifs, allUsers] = await Promise.all([
      store.query('notifications', (n) => n.recipientId === existing.id),
      store.getAll('users'),
    ]);

    for (const n of notifs) {
      await store.remove('notifications', n.id);
    }

    for (const u of allUsers) {
      if (u.role === 'retailer' && u.assignedDistributorId === existing.id) {
        await store.update('users', u.id, { assignedDistributorId: null });
      }
    }

    await store.remove('users', existing.id);
    return res.json({ deleted: true });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to delete distributor', details: err.message });
  }
});

// GET /api/admin/admins (List Super Admin users)
router.get('/admins', authenticate, requireRole('super_admin'), async (_req, res) => {
  try {
    const admins = await store.query('users', (u) => u.role === 'super_admin');
    const safeAdmins = admins
      .map(({ passwordHash, ...safe }) => safe)
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    return res.json({ admins: safeAdmins });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load super admins', details: err.message });
  }
});

// POST /api/admin/admins (Create another Super Admin user)
router.post('/admins', authenticate, requireRole('super_admin'), async (req, res) => {
  try {
    const { name, ownerName, email, password } = req.body;
    const cleanName = String(name || ownerName || '').trim();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const rawPassword = String(password || '').trim();

    if (cleanName.length < 2) {
      return res.status(400).json({ error: 'Admin name must be at least 2 characters.' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      return res.status(400).json({ error: 'Please enter a valid corporate email address.' });
    }
    if (rawPassword.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }

    const existing = await store.findOne(
      'users',
      (u) => (u.email || '').trim().toLowerCase() === cleanEmail
    );
    if (existing) {
      return res.status(409).json({ error: `Email "${cleanEmail}" is already registered.` });
    }

    const passwordHash = await bcrypt.hash(rawPassword, 10);
    const newAdmin = {
      id: `admin-${uuidv4().slice(0, 8)}`,
      email: cleanEmail,
      passwordHash,
      role: 'super_admin',
      ownerName: cleanName,
      shopName: 'KBZ Foods India Pvt. Ltd.',
      createdBy: req.user.id,
      createdAt: new Date().toISOString(),
    };

    await store.insert('users', newAdmin);
    const { passwordHash: _ph, ...safe } = newAdmin;
    return res.status(201).json({ admin: safe });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to create super admin user', details: err.message });
  }
});

// DELETE /api/admin/admins/:id (Remove another Super Admin user)
router.delete('/admins/:id', authenticate, requireRole('super_admin'), async (req, res) => {
  try {
    if (req.params.id === req.user.id) {
      return res.status(400).json({ error: 'You cannot delete your own active Super Admin account.' });
    }
    const existing = await store.getById('users', req.params.id);
    if (!existing || existing.role !== 'super_admin') {
      return res.status(404).json({ error: 'Super Admin user not found' });
    }
    await store.remove('users', existing.id);
    return res.json({ deleted: true });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to delete super admin user', details: err.message });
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

// PUT /api/admin/retailers/:id (Edit retailer details & auto-assign city distributor)
router.put('/retailers/:id', authenticate, requireRole('super_admin'), async (req, res) => {
  try {
    const existing = await store.getById('users', req.params.id);
    if (!existing || existing.role !== 'retailer') {
      return res.status(404).json({ error: 'Retailer not found' });
    }

    const { shopName, ownerName, phone, email, gstin, city, zone } = req.body;
    const patch = { updatedAt: new Date().toISOString() };

    if (shopName !== undefined) patch.shopName = String(shopName).trim();
    if (ownerName !== undefined) patch.ownerName = String(ownerName).trim();
    if (phone !== undefined) {
      const digits = String(phone).trim().replace(/[\s\-()+]/g, '');
      if (!/^\d{10}$/.test(digits.startsWith('91') && digits.length === 12 ? digits.slice(2) : digits)) {
        return res.status(400).json({ error: 'Phone number must be exactly 10 numeric digits.' });
      }
      patch.phone = digits.startsWith('91') && digits.length === 12 ? digits.slice(2) : digits;
    }
    if (email !== undefined) {
      const cleanEmail = String(email).trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
        return res.status(400).json({ error: 'Please enter a valid email address.' });
      }
      const allUsers = await store.getAll('users');
      if (allUsers.some((u) => u.id !== existing.id && (u.email || '').toLowerCase() === cleanEmail)) {
        return res.status(409).json({ error: 'Another account already uses this email.' });
      }
      patch.email = cleanEmail;
    }
    if (gstin !== undefined) patch.gstin = String(gstin).trim().toUpperCase();
    if (zone !== undefined) patch.zone = String(zone).trim();

    if (city !== undefined && String(city).trim()) {
      const [cities, allUsers] = await Promise.all([
        store.getAll('cities'),
        store.getAll('users'),
      ]);
      const matchedCity = cities.find(
        (c) => c.isActive !== false && c.name.toLowerCase() === String(city).trim().toLowerCase()
      );
      if (!matchedCity) {
        return res.status(400).json({ error: 'Selected city must be one of the added active cities.' });
      }
      patch.city = matchedCity.name;
      patch.state = matchedCity.state;
      const dist = findDistributorForCity(matchedCity.name, allUsers);
      if (dist) {
        patch.assignedDistributorId = dist.id;
      }
    }

    const updated = await store.update('users', existing.id, patch);
    const { passwordHash, ...safe } = updated;
    return res.json({ retailer: safe });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update retailer', details: err.message });
  }
});

// PATCH /api/admin/retailers/:id/status (Suspend or Reactivate retailer account)
router.patch('/retailers/:id/status', authenticate, requireRole('super_admin'), async (req, res) => {
  try {
    const existing = await store.getById('users', req.params.id);
    if (!existing || existing.role !== 'retailer') {
      return res.status(404).json({ error: 'Retailer not found' });
    }
    const isSuspended = Boolean(req.body.suspended);
    const updated = await store.update('users', existing.id, {
      isSuspended,
      suspendedAt: isSuspended ? new Date().toISOString() : null,
      updatedAt: new Date().toISOString(),
    });
    const { passwordHash, ...safe } = updated;
    return res.json({ retailer: safe });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update retailer status', details: err.message });
  }
});

// DELETE /api/admin/retailers/:id (Permanently delete retailer account)
router.delete('/retailers/:id', authenticate, requireRole('super_admin'), async (req, res) => {
  try {
    const existing = await store.getById('users', req.params.id);
    if (!existing || existing.role !== 'retailer') {
      return res.status(404).json({ error: 'Retailer not found' });
    }
    const notifs = await store.query('notifications', (n) => n.recipientId === existing.id);
    for (const n of notifs) {
      await store.remove('notifications', n.id);
    }
    await store.remove('users', existing.id);
    return res.json({ deleted: true });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to delete retailer', details: err.message });
  }
});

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
    const fileBuf = Buffer.from(base64Data, 'base64');
    fs.writeFileSync(path.join(uploadDir, outName), fileBuf);

    if (isFirebaseEnabled && bucket) {
      const storageFile = bucket.file(`kbz-products/${outName}`);
      await storageFile.save(fileBuf, {
        metadata: { contentType: `image/${ext === 'jpg' ? 'jpeg' : ext}` },
      });
      await storageFile.makePublic();
      const firebaseUrl = `https://storage.googleapis.com/${bucket.name}/kbz-products/${outName}`;
      return res.status(201).json({ imageUrl: firebaseUrl, path: `/uploads/${outName}` });
    }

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

    const [users, products, categories, cities, allOrders] = await Promise.all([
      store.getAll('users'),
      store.getAll('products'),
      store.getAll('categories'),
      store.getAll('cities'),
      store.getAll('orders'),
    ]);

    const activeCities = cities.filter((c) => c.isActive !== false);
    const addedCityMap = Object.fromEntries(
      activeCities.map((c) => [c.name.trim().toLowerCase(), c])
    );

    const distributorMap = Object.fromEntries(
      users.filter((u) => u.role === 'distributor').map((d) => [d.id, d])
    );
    const retailerMap = Object.fromEntries(
      users.filter((u) => u.role === 'retailer').map((r) => [r.id, r])
    );

    let orders = allOrders
      .filter((o) => matchesDateFilter(o.createdAt, { range, date, startDate, endDate }))
      .filter((o) => {
        if (activeCities.length === 0) return true;
        const cName = resolveOrderCity(o, retailerMap, distributorMap).toLowerCase();
        return Boolean(addedCityMap[cName]);
      })
      .map((o) => ({
        ...o,
        state: resolveOrderState(o, retailerMap, distributorMap, addedCityMap),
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
      Strips: o.totalStrips || 0,
      Pieces: o.totalPieces || 0,
      Packets: o.totalPackets,
      'Grand Total (Incl. GST) (INR)': o.grandTotal,
      Status: o.status.toUpperCase(),
    }));

    const stamp = new Date().toISOString().slice(0, 10);
    const analytics = buildPanIndiaAnalytics({ users, products, categories, cities, orders });
    const retailerMarginCreated = Math.max(
      0,
      (analytics.kpis.totalMrpValue || 0) - (analytics.kpis.totalRevenue || 0)
    );

    const kpiSummaryRows = [
      { Metric: 'Report Scope (Range / State / Status)', Value: `${range} | ${state} | ${status}` },
      { Metric: 'Gross Revenue (Incl. GST) (INR)', Value: analytics.kpis.totalRevenue },
      { Metric: 'Delivered Revenue (Incl. GST) (INR)', Value: analytics.kpis.deliveredRevenue },
      { Metric: 'Average Order Value (INR)', Value: analytics.kpis.avgOrderValue },
      { Metric: 'MRP Consumer Value (INR)', Value: analytics.kpis.totalMrpValue },
      { Metric: 'Retailer Margin Created (INR)', Value: retailerMarginCreated },
      { Metric: 'Total Orders', Value: analytics.kpis.totalOrders },
      { Metric: 'Delivered Orders', Value: analytics.kpis.deliveredOrders },
      { Metric: 'Pending Orders', Value: analytics.kpis.pendingOrders },
      { Metric: 'In-Transit / Active Orders', Value: analytics.kpis.inTransitOrders },
      { Metric: 'Rejected Orders', Value: analytics.kpis.rejectedOrders },
      { Metric: 'Cancelled Orders', Value: analytics.kpis.cancelledOrders },
      { Metric: 'Total Strips Sold', Value: analytics.kpis.totalStrips },
      { Metric: 'Total Pieces Sold', Value: analytics.kpis.totalPieces },
      { Metric: 'Total Packets Sold', Value: analytics.kpis.totalPackets },
      { Metric: 'Distributor Acceptance SLA %', Value: `${analytics.kpis.overallAcceptanceRate}%` },
    ];

    if (format === 'csv') {
      const esc = (v) => {
        const s = String(v ?? '');
        return s.includes(',') || s.includes('"') || s.includes('\n')
          ? `"${s.replace(/"/g, '""')}"`
          : s;
      };
      const lines = [
        'KBZ FOODS — SALES ANALYTICS & PAN-INDIA REPORT SUMMARY',
        'Metric,Value',
        ...kpiSummaryRows.map((r) => `${esc(r.Metric)},${esc(r.Value)}`),
        '',
        'PACK REVENUE SPLIT',
        'Pack Tier,Packets Sold,Units (Strips/Pieces),Revenue (Incl. GST) (INR)',
        ...analytics.mrpBreakdown.map(
          (m) => `${esc(m.label)},${m.packets},${m.units || 0},${m.revenue}`
        ),
        '',
        'STATE WISE REVENUE',
        'State,Valid Orders,Retailers,Strips,Pieces,Packets,Revenue (Incl. GST) (INR)',
        ...(analytics.stateBreakdown.length
          ? analytics.stateBreakdown.map(
              (s) =>
                `${esc(s.state)},${s.ordersCount},${s.retailersCount},${s.strips},${s.pieces},${s.packets},${s.revenue}`
            )
          : ['No state data']),
        '',
        'ALL INDIA ORDERS DETAIL',
      ];
      const headers = summaryRows.length
        ? Object.keys(summaryRows[0])
        : ['Order Number', 'State', 'Retailer', 'Grand Total (Incl. GST) (INR)', 'Status'];
      lines.push(headers.map(esc).join(','));
      summaryRows.forEach((r) => lines.push(headers.map((h) => esc(r[h])).join(',')));

      const csv = '\uFEFF' + lines.join('\r\n');
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="KBZ-India-Admin-Report-${stamp}.csv"`
      );
      return res.send(csv);
    }

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(kpiSummaryRows),
      'Executive Summary'
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(
        analytics.mrpBreakdown.map((m) => ({
          'Pack Tier': m.label,
          'Packets Sold': m.packets,
          'Units (Strips / Pieces)': m.units || 0,
          'Revenue (Incl. GST) (INR)': m.revenue,
        }))
      ),
      'Pack Revenue Split'
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(summaryRows.length ? summaryRows : [{ Message: 'No orders matched' }]),
      'All India Orders'
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(
        analytics.distributorCityReport.length
          ? analytics.distributorCityReport.map((dc) => ({
              City: dc.city,
              State: dc.state,
              'Distributor ID': dc.distributorCode || 'N/A',
              Distributor: dc.distributorName,
              Phone: dc.phone,
              'Valid Orders': dc.ordersCount,
              Delivered: dc.deliveredCount,
              'Acceptance Rate %': dc.acceptanceRate,
              'Fulfillment Rate %': dc.fulfillmentRate,
              Retailers: dc.retailersCount,
              'Revenue (Incl. GST) (INR)': dc.revenue,
            }))
          : [{ Message: 'No added city data' }]
      ),
      'Distributor City Report'
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(
        analytics.stateBreakdown.length
          ? analytics.stateBreakdown.map((s) => ({
              State: s.state,
              'Valid Orders': s.ordersCount,
              Retailers: s.retailersCount,
              Strips: s.strips,
              Pieces: s.pieces,
              Packets: s.packets,
              'Revenue (Incl. GST) (INR)': s.revenue,
            }))
          : [{ Message: 'No state data' }]
      ),
      'State Wise Revenue'
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(
        analytics.bestSellingSkus.length
          ? analytics.bestSellingSkus.map((sku) => ({
              'SKU Code': sku.skuCode,
              Product: sku.name,
              Pack: sku.packTier,
              UOM: sku.uom,
              Strips: sku.strips,
              Pieces: sku.pieces,
              Packets: sku.packets,
              'MRP Consumer Value (INR)': sku.mrpValue,
              'Revenue (Incl. GST) (INR)': sku.revenue,
            }))
          : [{ Message: 'No SKU data' }]
      ),
      'Best Selling SKUs'
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(
        analytics.distributorMetrics.map((d) => ({
          Distributor: d.shopName,
          '8-Digit ID': d.distributorCode || 'N/A',
          City: d.assignedCity,
          State: d.state,
          'Total Orders': d.totalOrders,
          Delivered: d.deliveredCount,
          Pending: d.pendingCount,
          Rejected: d.rejectedCount,
          'Acceptance Rate %': d.acceptanceRate,
          'Fulfillment Rate %': d.fulfillmentRate,
          'Delivered Revenue (INR)': d.deliveredRevenue,
          'Gross Revenue (Incl. GST) (INR)': d.totalRevenue,
        }))
      ),
      'Distributor Performance'
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(
        analytics.retailerLeaderboard.map((r) => ({
          Rank: r.rank,
          Retailer: r.shopName,
          City: r.city,
          State: r.state,
          'Assigned Distributor': r.assignedDistributorName,
          'Valid Orders': r.totalOrders,
          'Delivered Orders': r.deliveredOrders,
          Packets: r.totalPackets,
          'Avg Order Value (INR)': r.avgOrderValue,
          'Valid Revenue (Incl. GST) (INR)': r.totalRevenue,
        }))
      ),
      'Retailer Revenue Scorecard'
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
