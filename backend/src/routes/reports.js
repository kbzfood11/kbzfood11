const express = require('express');
const XLSX = require('xlsx');
const store = require('../db/store');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();

function isWithinRange(dateIso, range) {
  if (!range || range === 'all') return true;
  const created = new Date(dateIso).getTime();
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;
  if (range === 'today') {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    return created >= startOfToday.getTime();
  }
  if (range === '7d') return created >= now - 7 * dayMs;
  if (range === '30d') return created >= now - 30 * dayMs;
  return true;
}

function escapeCsvCell(value) {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

// GET /api/reports/export?format=csv|xlsx&range=today|7d|30d|all&status=all|...
router.get('/export', authenticate, requireRole('distributor'), async (req, res) => {
  try {
    const { format = 'csv', range = 'all', status = 'all' } = req.query;
    let orders = await store.query('orders', (o) => o.distributorId === req.user.id);

    orders = orders.filter((o) => isWithinRange(o.createdAt, range));
    if (status && status !== 'all') {
      orders = orders.filter((o) => o.status === status);
    }
    orders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    const summaryRows = orders.map((o) => ({
      'Order Number': o.orderNumber,
      'Order Date': new Date(o.createdAt).toLocaleString('en-IN'),
      'Retailer Name': o.retailerName,
      'Owner Name': o.retailerOwner,
      'Retailer Phone': o.retailerPhone,
      'Retailer GSTIN': o.retailerGstin || 'N/A',
      'Delivery Address Label': o.shippingAddress?.label || '',
      'Delivery City': o.shippingAddress?.city || '',
      'Pincode': o.shippingAddress?.pincode || '',
      'Total Strips': o.totalStrips,
      'Total Cartons': o.totalCartons,
      'Total Packets': o.totalPackets,
      'Subtotal (INR)': o.subtotal,
      'GST 12% (INR)': o.gstAmount,
      'Grand Total (INR)': o.grandTotal,
      'Payment Method': o.paymentMethod,
      'Order Status': o.status.toUpperCase(),
      'Vehicle / Notes': o.deliveryVehicle || o.notes || '',
    }));

    const lineItemRows = [];
    for (const o of orders) {
      for (const item of o.items || []) {
        lineItemRows.push({
          'Order Number': o.orderNumber,
          'Order Date': new Date(o.createdAt).toLocaleDateString('en-IN'),
          'Retailer Name': o.retailerName,
          'SKU Code': item.skuCode,
          'Product Name': item.name,
          'MRP Per Packet (INR)': item.mrpPerPacket,
          'Strips Qty': item.stripQty,
          'Cartons Qty': item.cartonQty,
          'Total Packets': item.totalPackets,
          'Line Subtotal (INR)': item.lineSubtotal,
          'Order Status': o.status.toUpperCase(),
        });
      }
    }

    const stamp = new Date().toISOString().slice(0, 10);

    if (format === 'xlsx' || format === 'excel') {
      const wb = XLSX.utils.book_new();
      const wsOrders = XLSX.utils.json_to_sheet(
        summaryRows.length ? summaryRows : [{ Message: 'No orders matched the selected filter.' }]
      );
      const wsItems = XLSX.utils.json_to_sheet(
        lineItemRows.length ? lineItemRows : [{ Message: 'No SKU line items matched.' }]
      );
      XLSX.utils.book_append_sheet(wb, wsOrders, 'Orders Summary');
      XLSX.utils.book_append_sheet(wb, wsItems, 'SKU Line Items');

      const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="KBZ-Foods-Orders-Report-${stamp}.xlsx"`
      );
      return res.send(buffer);
    }

    // Default: CSV with UTF-8 BOM for Excel compatibility
    const headers = summaryRows.length
      ? Object.keys(summaryRows[0])
      : ['Order Number', 'Order Date', 'Retailer Name', 'Grand Total (INR)', 'Order Status'];
    const csvLines = [
      headers.map(escapeCsvCell).join(','),
      ...summaryRows.map((row) => headers.map((h) => escapeCsvCell(row[h])).join(',')),
    ];
    const csvContent = '\uFEFF' + csvLines.join('\r\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="KBZ-Foods-Orders-Report-${stamp}.csv"`
    );
    return res.send(csvContent);
  } catch (err) {
    return res.status(500).json({ error: 'Failed to export report', details: err.message });
  }
});

module.exports = router;
