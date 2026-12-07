const express = require('express');
const { v4: uuidv4 } = require('uuid');
const store = require('../db/store');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();

// GET /api/products
router.get('/', authenticate, async (req, res) => {
  try {
    const { search = '', category = 'All', mrp = 'All', includeOutOfStock = 'false' } = req.query;
    let products = await store.getAll('products');

    if (includeOutOfStock !== 'true') {
      products = products.filter((p) => p.inStock !== false);
    }

    if (category && category !== 'All') {
      products = products.filter((p) => p.category.toLowerCase() === String(category).toLowerCase());
    }

    if (mrp && mrp !== 'All') {
      const mrpNum = Number(mrp);
      if (!Number.isNaN(mrpNum)) {
        products = products.filter((p) => p.mrpPerPacket === mrpNum);
      }
    }

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      products = products.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.subtitle.toLowerCase().includes(q) ||
          p.skuCode.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          (Array.isArray(p.tags) && p.tags.some((t) => String(t).toLowerCase().includes(q)))
      );
    }

    products.sort((a, b) => a.mrpPerPacket - b.mrpPerPacket || a.name.localeCompare(b.name));
    return res.json({ products });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load products', details: err.message });
  }
});

// GET /api/products/:id
router.get('/:id', authenticate, async (req, res) => {
  try {
    const product = await store.getById('products', req.params.id);
    if (!product) {
      return res.status(404).json({ error: 'Product SKU not found' });
    }
    return res.json({ product });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load product', details: err.message });
  }
});

// POST /api/products (Super Admin creates SKU)
router.post('/', authenticate, requireRole('super_admin'), async (req, res) => {
  try {
    const {
      skuCode,
      name,
      subtitle = '',
      category = 'Bhujia & Sev',
      mrpPerPacket,
      weightGrams = 30,
      packetsPerStrip = 12,
      stripsPerCarton = 12,
      retailerRatePerStrip,
      retailerRatePerCarton,
      gstPercent = 12,
      hsnCode = '21069099',
      badge = 'New Launch',
      tags = [],
      imageKey = 'aloo-bhujia',
      imageUrl = '',
      spiceLevel = 'Signature Spiced',
      shelfLifeMonths = 6,
      inStock = true,
      description = '',
    } = req.body;

    if (!name || !skuCode || !mrpPerPacket || !retailerRatePerStrip || !retailerRatePerCarton) {
      return res.status(400).json({
        error: 'SKU Code, Product Name, MRP, Rate per Strip, and Rate per Carton are required.',
      });
    }

    const newProduct = {
      id: `sku-${uuidv4().slice(0, 8)}`,
      skuCode: String(skuCode).trim().toUpperCase(),
      name: String(name).trim(),
      subtitle: String(subtitle).trim(),
      category: String(category).trim(),
      mrpPerPacket: Number(mrpPerPacket),
      weightGrams: Number(weightGrams) || 30,
      packetsPerStrip: Number(packetsPerStrip) || 12,
      stripsPerCarton: Number(stripsPerCarton) || 12,
      retailerRatePerStrip: Number(retailerRatePerStrip),
      retailerRatePerCarton: Number(retailerRatePerCarton),
      gstPercent: Number(gstPercent) || 12,
      hsnCode: String(hsnCode).trim() || '21069099',
      badge: String(badge).trim() || 'Signature',
      tags: Array.isArray(tags)
        ? tags.map((t) => String(t).trim()).filter(Boolean)
        : String(tags || '')
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean),
      imageKey: String(imageKey || 'aloo-bhujia'),
      imageUrl: String(imageUrl || '').trim(),
      spiceLevel: String(spiceLevel).trim(),
      shelfLifeMonths: Number(shelfLifeMonths) || 6,
      inStock: Boolean(inStock),
      description: String(description).trim(),
      createdAt: new Date().toISOString(),
    };

    await store.insert('products', newProduct);
    return res.status(201).json({ product: newProduct });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to create product', details: err.message });
  }
});

// PUT /api/products/:id (Super Admin updates SKU)
router.put('/:id', authenticate, requireRole('super_admin'), async (req, res) => {
  try {
    const existing = await store.getById('products', req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Product SKU not found' });
    }

    const patch = { ...req.body };
    if (patch.tags !== undefined && !Array.isArray(patch.tags)) {
      patch.tags = String(patch.tags)
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
    }
    ['mrpPerPacket', 'weightGrams', 'packetsPerStrip', 'stripsPerCarton', 'retailerRatePerStrip', 'retailerRatePerCarton', 'gstPercent', 'shelfLifeMonths'].forEach((numKey) => {
      if (patch[numKey] !== undefined) patch[numKey] = Number(patch[numKey]);
    });
    patch.updatedAt = new Date().toISOString();

    const updated = await store.update('products', existing.id, patch);
    return res.json({ product: updated });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update product', details: err.message });
  }
});

// DELETE /api/products/:id (Super Admin deletes SKU)
router.delete('/:id', authenticate, requireRole('super_admin'), async (req, res) => {
  try {
    const existing = await store.getById('products', req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Product SKU not found' });
    }
    await store.remove('products', req.params.id);
    return res.json({ deleted: true });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to delete product', details: err.message });
  }
});

module.exports = router;
