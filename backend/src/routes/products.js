const express = require('express');
const store = require('../db/store');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// GET /api/products
router.get('/', authenticate, async (req, res) => {
  try {
    const { search = '', category = 'All', mrp = 'All' } = req.query;
    let products = await store.getAll('products');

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
          p.category.toLowerCase().includes(q)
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

module.exports = router;
