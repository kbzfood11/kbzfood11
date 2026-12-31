const express = require('express');
const { v4: uuidv4 } = require('uuid');
const store = require('../db/store');
const { authenticate, requireRole } = require('../middleware/auth');
const { matchesDateFilter } = require('../utils/dateFilter');
const { generateOrderInvoicePdf } = require('../utils/invoicePdf');
const { findDistributorForCity } = require('../utils/cityDistributor');
const { resolvePackTier } = require('../utils/packTiers');

const router = express.Router();

const ALLOWED_TRANSITIONS = {
  pending: ['accepted', 'rejected'],
  accepted: ['out_for_delivery', 'rejected'],
  packed: ['out_for_delivery'], // legacy compatibility
  out_for_delivery: ['delivered'],
  delivered: [],
  rejected: [],
  cancelled: [],
};

const STATUS_LABELS = {
  pending: 'Order Placed',
  accepted: 'Accepted by Distributor',
  out_for_delivery: 'Out for Delivery',
  delivered: 'Delivered',
  rejected: 'Rejected',
  cancelled: 'Cancelled by Retailer',
};

// POST /api/orders (Retailer places order)
router.post('/', authenticate, requireRole('retailer'), async (req, res) => {
  try {
    const { items, addressId, shippingAddress, paymentMethod = 'Credit / Khata (14 Days)', notes = '' } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Order must contain at least one SKU item.' });
    }

    let resolvedAddress = shippingAddress;
    if (!resolvedAddress && addressId) {
      resolvedAddress = (req.user.addresses || []).find((a) => a.id === addressId);
    }
    if (!resolvedAddress) {
      resolvedAddress = (req.user.addresses || []).find((a) => a.isDefault) || (req.user.addresses || [])[0];
    }
    if (!resolvedAddress || !resolvedAddress.line1) {
      return res.status(400).json({ error: 'Please select or add a valid shipping address.' });
    }

    const allProducts = await store.getAll('products');
    const productMap = Object.fromEntries(allProducts.map((p) => [p.id, p]));

    const orderItems = [];
    for (const reqItem of items) {
      const product = productMap[reqItem.productId];
      if (!product) {
        return res.status(400).json({ error: `Product ${reqItem.productId} not found.` });
      }
      const qty = Math.max(0, Math.floor(Number(reqItem.qty ?? reqItem.stripQty ?? 0)));
      if (qty === 0) continue;

      const uom = product.uom === 'pieces' ? 'pieces' : 'strips';
      const packetsPerUnit = Number(product.packetsPerUnit || (uom === 'strips' ? 12 : 1));
      const unitRate = Number(product.retailerRate ?? product.retailerRatePerStrip ?? 0);
      const lineSubtotal = qty * unitRate;
      const totalPackets = qty * packetsPerUnit;
      const mrpValue = totalPackets * product.mrpPerPacket;

      orderItems.push({
        productId: product.id,
        skuCode: product.skuCode,
        name: product.name,
        category: product.category,
        packTier: resolvePackTier(product),
        mrpPerPacket: product.mrpPerPacket,
        weightGrams: product.weightGrams,
        uom,
        packetsPerUnit,
        unitRate,
        qty,
        totalPackets,
        mrpValue,
        lineSubtotal,
        imageKey: product.imageKey,
      });
    }

    if (orderItems.length === 0) {
      return res.status(400).json({ error: 'Select at least 1 strip or piece to place an order.' });
    }

    const subtotal = orderItems.reduce((sum, i) => sum + i.lineSubtotal, 0);
    const gstAmount = 0; // All KBZ product prices are inclusive of GST
    const grandTotal = subtotal;

    if (grandTotal > 50000) {
      return res.status(400).json({
        error: 'Single order value cannot exceed ₹50,000. Please reduce quantities or split into separate orders.',
      });
    }
    const totalStrips = orderItems.reduce((sum, i) => sum + (i.uom === 'strips' ? i.qty : 0), 0);
    const totalPieces = orderItems.reduce((sum, i) => sum + (i.uom === 'pieces' ? i.qty : 0), 0);
    const totalPackets = orderItems.reduce((sum, i) => sum + i.totalPackets, 0);
    const totalMrpValue = orderItems.reduce((sum, i) => sum + i.mrpValue, 0);

    const existingOrders = await store.getAll('orders');
    const nextNum = 1001 + existingOrders.length;
    const now = new Date().toISOString();
    let distributorId = req.user.assignedDistributorId;
    if (!distributorId) {
      const allUsers = await store.getAll('users');
      const matchedDist = findDistributorForCity(
        resolvedAddress?.city || req.user.city,
        allUsers
      );
      distributorId = matchedDist ? matchedDist.id : 'dist-1';
    }

    const newOrder = {
      id: `ord-${uuidv4().slice(0, 8)}`,
      orderNumber: `KBZ-2026-${nextNum}`,
      retailerId: req.user.id,
      retailerName: req.user.shopName,
      retailerOwner: req.user.ownerName,
      retailerPhone: req.user.phone,
      retailerGstin: req.user.gstin || 'Unregistered',
      distributorId,
      shippingAddress: resolvedAddress,
      items: orderItems,
      totalStrips,
      totalPieces,
      totalPackets,
      totalMrpValue,
      subtotal,
      gstAmount,
      gstIncluded: true,
      grandTotal,
      paymentMethod,
      notes: String(notes || '').trim(),
      status: 'pending',
      rejectionReason: '',
      deliveryVehicle: '',
      statusHistory: [
        {
          status: 'pending',
          timestamp: now,
          note: `Order placed by ${req.user.shopName}`,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    await store.insert('orders', newOrder);

    const volParts = [];
    if (totalStrips > 0) volParts.push(`${totalStrips} strips`);
    if (totalPieces > 0) volParts.push(`${totalPieces} pieces`);

    // Notify distributor
    await store.insert('notifications', {
      id: `notif-${uuidv4().slice(0, 8)}`,
      recipientId: distributorId,
      type: 'new_order',
      title: `New Order • ${newOrder.orderNumber}`,
      message: `${req.user.shopName} placed an order for ${volParts.join(' & ') || `${totalPackets} packets`} (₹${grandTotal.toLocaleString('en-IN')}).`,
      orderId: newOrder.id,
      isRead: false,
      createdAt: now,
    });

    return res.status(201).json({ order: newOrder });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to place order', details: err.message });
  }
});

// GET /api/orders
router.get('/', authenticate, async (req, res) => {
  try {
    const {
      status = 'all',
      retailerId = '',
      date = '',
      startDate = '',
      endDate = '',
      sort = 'newest',
    } = req.query;
    let orders = await store.getAll('orders');

    if (req.user.role === 'retailer') {
      orders = orders.filter((o) => o.retailerId === req.user.id);
    } else if (req.user.role === 'distributor') {
      orders = orders.filter((o) => o.distributorId === req.user.id);
      if (retailerId) {
        orders = orders.filter((o) => o.retailerId === retailerId);
      }
    }

    if (status && status !== 'all') {
      if (status === 'active') {
        orders = orders.filter((o) => ['pending', 'accepted', 'packed', 'out_for_delivery'].includes(o.status));
      } else if (status === 'past') {
        orders = orders.filter((o) => ['delivered', 'rejected', 'cancelled'].includes(o.status));
      } else {
        orders = orders.filter((o) => o.status === status);
      }
    }

    if (date || startDate || endDate) {
      orders = orders.filter((o) =>
        matchesDateFilter(o.createdAt, { range: 'all', date, startDate, endDate })
      );
    }

    if (sort === 'oldest') {
      orders.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    } else if (sort === 'amount_desc') {
      orders.sort((a, b) => b.grandTotal - a.grandTotal);
    } else if (sort === 'amount_asc') {
      orders.sort((a, b) => a.grandTotal - b.grandTotal);
    } else {
      orders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }
    return res.json({ orders });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load orders', details: err.message });
  }
});

// GET /api/orders/:id/invoice (Download PDF Invoice)
router.get('/:id/invoice', authenticate, async (req, res) => {
  try {
    const order = await store.getById('orders', req.params.id);
    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }
    if (
      (req.user.role === 'retailer' && order.retailerId !== req.user.id) ||
      (req.user.role === 'distributor' && order.distributorId !== req.user.id)
    ) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const distributor = order.distributorId
      ? await store.getById('users', order.distributorId)
      : null;

    return generateOrderInvoicePdf(order, distributor, res);
  } catch (err) {
    return res.status(500).json({ error: 'Failed to generate invoice PDF', details: err.message });
  }
});

// GET /api/orders/:id
router.get('/:id', authenticate, async (req, res) => {
  try {
    const order = await store.getById('orders', req.params.id);
    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }
    if (
      (req.user.role === 'retailer' && order.retailerId !== req.user.id) ||
      (req.user.role === 'distributor' && order.distributorId !== req.user.id)
    ) {
      return res.status(403).json({ error: 'Access denied' });
    }
    return res.json({ order });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load order', details: err.message });
  }
});

// PATCH /api/orders/:id/status (Distributor updates status)
router.patch('/:id/status', authenticate, requireRole('distributor'), async (req, res) => {
  try {
    const { status, note = '', rejectionReason = '', deliveryVehicle = '' } = req.body;
    const order = await store.getById('orders', req.params.id);

    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }
    if (order.distributorId !== req.user.id) {
      return res.status(403).json({ error: 'Order is not assigned to your distributorship' });
    }

    const allowed = ALLOWED_TRANSITIONS[order.status] || [];
    if (!allowed.includes(status)) {
      return res.status(400).json({
        error: `Cannot move order from "${order.status}" to "${status}". Allowed: ${allowed.join(', ') || 'none'}`,
      });
    }

    if (status === 'rejected' && !rejectionReason.trim()) {
      return res.status(400).json({ error: 'Please provide a reason for rejecting this order.' });
    }

    const now = new Date().toISOString();
    const historyNote =
      status === 'rejected'
        ? `Rejected: ${rejectionReason.trim()}`
        : note.trim() || `${STATUS_LABELS[status] || status} by ${req.user.shopName}`;

    const updated = await store.update('orders', order.id, {
      status,
      rejectionReason: status === 'rejected' ? rejectionReason.trim() : order.rejectionReason,
      deliveryVehicle: deliveryVehicle.trim() || order.deliveryVehicle,
      updatedAt: now,
      statusHistory: [
        ...(order.statusHistory || []),
        { status, timestamp: now, note: historyNote },
      ],
    });

    // Notify retailer
    await store.insert('notifications', {
      id: `notif-${uuidv4().slice(0, 8)}`,
      recipientId: order.retailerId,
      type: 'status_update',
      title: `${STATUS_LABELS[status] || status} • ${order.orderNumber}`,
      message: historyNote,
      orderId: order.id,
      isRead: false,
      createdAt: now,
    });

    return res.json({ order: updated });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update order status', details: err.message });
  }
});

// PATCH /api/orders/:id/cancel (Retailer cancels pending order)
router.patch('/:id/cancel', authenticate, requireRole('retailer'), async (req, res) => {
  try {
    const { reason = 'Cancelled by retailer before dispatch' } = req.body || {};
    const order = await store.getById('orders', req.params.id);

    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }
    if (order.retailerId !== req.user.id) {
      return res.status(403).json({ error: 'Access denied' });
    }
    if (order.status !== 'pending') {
      return res.status(400).json({ error: 'Only pending orders can be cancelled by the retailer.' });
    }

    const now = new Date().toISOString();
    const updated = await store.update('orders', order.id, {
      status: 'cancelled',
      rejectionReason: reason,
      updatedAt: now,
      statusHistory: [
        ...(order.statusHistory || []),
        { status: 'cancelled', timestamp: now, note: reason },
      ],
    });

    // Notify distributor of order change
    await store.insert('notifications', {
      id: `notif-${uuidv4().slice(0, 8)}`,
      recipientId: order.distributorId,
      type: 'order_change',
      title: `Order Cancelled • ${order.orderNumber}`,
      message: `${req.user.shopName} cancelled their pending order (${reason}).`,
      orderId: order.id,
      isRead: false,
      createdAt: now,
    });

    return res.json({ order: updated });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to cancel order', details: err.message });
  }
});

module.exports = router;
