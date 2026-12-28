const express = require('express');
const store = require('../db/store');
const { authenticate, requireRole } = require('../middleware/auth');
const { matchesDateFilter } = require('../utils/dateFilter');
const { PACK_TIERS, resolvePackTier } = require('../utils/packTiers');

const router = express.Router();

// GET /api/distributor/retailers
router.get('/retailers', authenticate, requireRole('distributor'), async (req, res) => {
  try {
    const users = await store.getAll('users');
    const orders = await store.query('orders', (o) => o.distributorId === req.user.id);

    const retailers = users
      .filter((u) => u.role === 'retailer' && (u.assignedDistributorId === req.user.id || !u.assignedDistributorId))
      .map((u) => {
        const { passwordHash, ...safe } = u;
        const retOrders = orders.filter((o) => o.retailerId === u.id);
        const validOrders = retOrders.filter((o) => !['rejected', 'cancelled'].includes(o.status));
        const totalSpend = validOrders.reduce((sum, o) => sum + o.grandTotal, 0);
        const lastOrder = retOrders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0];

        return {
          ...safe,
          stats: {
            totalOrders: retOrders.length,
            activeOrders: retOrders.filter((o) => ['pending', 'accepted', 'packed', 'out_for_delivery'].includes(o.status)).length,
            totalSpend,
            lastOrderDate: lastOrder ? lastOrder.createdAt : null,
          },
        };
      });

    return res.json({ retailers });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load assigned retailers', details: err.message });
  }
});

// GET /api/distributor/analytics?range=all|today|7d|30d&date=YYYY-MM-DD&startDate=YYYY-MM-DD&endDate=YYYY-MM-DD
router.get('/analytics', authenticate, requireRole('distributor'), async (req, res) => {
  try {
    const { range = '30d', date = '', startDate = '', endDate = '' } = req.query;
    const allOrders = await store.query('orders', (o) => o.distributorId === req.user.id);
    const orders = allOrders.filter((o) =>
      matchesDateFilter(o.createdAt, { range, date, startDate, endDate })
    );
    const users = await store.getAll('users');
    const assignedRetailers = users.filter(
      (u) => u.role === 'retailer' && (u.assignedDistributorId === req.user.id || !u.assignedDistributorId)
    );

    const validOrders = orders.filter((o) => !['rejected', 'cancelled'].includes(o.status));
    const deliveredOrders = orders.filter((o) => o.status === 'delivered');
    const pendingOrders = orders.filter((o) => o.status === 'pending');
    const inTransitOrders = orders.filter((o) => ['accepted', 'packed', 'out_for_delivery'].includes(o.status));

    const totalRevenue = validOrders.reduce((sum, o) => sum + o.grandTotal, 0);
    const deliveredRevenue = deliveredOrders.reduce((sum, o) => sum + o.grandTotal, 0);
    const pendingValue = pendingOrders.reduce((sum, o) => sum + o.grandTotal, 0);
    const totalStrips = validOrders.reduce((sum, o) => sum + (o.totalStrips || 0), 0);
    const totalPieces = validOrders.reduce((sum, o) => sum + (o.totalPieces || 0), 0);
    const totalPackets = validOrders.reduce((sum, o) => sum + (o.totalPackets || 0), 0);

    // Top SKUs & 4 Pack Tier breakdown
    const skuMap = {};
    const tierMap = Object.fromEntries(
      PACK_TIERS.map((label) => [label, { tier: label, label, revenue: 0, packets: 0 }])
    );

    for (const ord of validOrders) {
      for (const item of ord.items || []) {
        const uom = item.uom || 'strips';
        const qty = Number(item.qty ?? item.stripQty ?? 0);
        const packTier = resolvePackTier(item);

        if (!skuMap[item.productId]) {
          skuMap[item.productId] = {
            productId: item.productId,
            skuCode: item.skuCode,
            name: `${item.name} (₹${item.mrpPerPacket})`,
            packTier,
            uom,
            mrpPerPacket: item.mrpPerPacket,
            units: 0,
            packets: 0,
            revenue: 0,
          };
        }
        skuMap[item.productId].units += qty;
        skuMap[item.productId].packets += item.totalPackets;
        skuMap[item.productId].revenue += item.lineSubtotal;

        tierMap[packTier].revenue += item.lineSubtotal || 0;
        tierMap[packTier].packets += item.totalPackets || 0;
      }
    }

    const topSkus = Object.values(skuMap)
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 6);

    const mrpBreakdown = PACK_TIERS.map((label) => tierMap[label]);

    // Retailer revenue ranking
    const retMap = {};
    for (const ord of validOrders) {
      if (!retMap[ord.retailerId]) {
        retMap[ord.retailerId] = {
          retailerId: ord.retailerId,
          retailerName: ord.retailerName,
          ordersCount: 0,
          revenue: 0,
        };
      }
      retMap[ord.retailerId].ordersCount += 1;
      retMap[ord.retailerId].revenue += ord.grandTotal;
    }

    const topRetailers = Object.values(retMap).sort((a, b) => b.revenue - a.revenue);

    return res.json({
      range,
      kpis: {
        totalOrders: orders.length,
        pendingCount: pendingOrders.length,
        inTransitCount: inTransitOrders.length,
        deliveredCount: deliveredOrders.length,
        rejectedCount: orders.filter((o) => o.status === 'rejected').length,
        totalRevenue,
        deliveredRevenue,
        pendingValue,
        totalStrips,
        totalPieces,
        totalPackets,
        assignedRetailersCount: assignedRetailers.length,
      },
      topSkus,
      mrpBreakdown,
      topRetailers,
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to generate analytics', details: err.message });
  }
});

module.exports = router;
