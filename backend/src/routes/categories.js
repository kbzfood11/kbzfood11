const express = require('express');
const { v4: uuidv4 } = require('uuid');
const store = require('../db/store');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();

function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

// GET /api/categories
router.get('/', authenticate, async (req, res) => {
  try {
    const { homeOnly = 'false' } = req.query;
    const [categories, products] = await Promise.all([
      store.getAll('categories'),
      store.getAll('products'),
    ]);

    let list = categories.map((cat) => {
      const catProducts = products.filter(
        (p) => (p.category || '').toLowerCase() === (cat.name || '').toLowerCase()
      );
      return {
        ...cat,
        productCount: catProducts.length,
        productIds: catProducts.map((p) => p.id),
      };
    });

    if (homeOnly === 'true') {
      list = list.filter((c) => c.showOnHome !== false);
    }

    list.sort((a, b) => (a.displayOrder || 99) - (b.displayOrder || 99) || a.name.localeCompare(b.name));
    return res.json({ categories: list });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load categories', details: err.message });
  }
});

// POST /api/categories (Super Admin creates a category & assigns products)
router.post('/', authenticate, requireRole('super_admin'), async (req, res) => {
  try {
    const {
      name,
      description = '',
      bannerTag = 'Featured',
      showOnHome = true,
      displayOrder = 10,
      productIds = [],
    } = req.body;

    if (!name || !String(name).trim()) {
      return res.status(400).json({ error: 'Category name is required.' });
    }

    const cleanName = String(name).trim();
    const existing = await store.findOne(
      'categories',
      (c) => c.name.toLowerCase() === cleanName.toLowerCase()
    );
    if (existing) {
      return res.status(409).json({ error: 'A category with this name already exists.' });
    }

    const newCategory = {
      id: `cat-${uuidv4().slice(0, 8)}`,
      name: cleanName,
      slug: slugify(cleanName),
      description: String(description).trim(),
      bannerTag: String(bannerTag).trim() || 'Featured',
      showOnHome: Boolean(showOnHome),
      displayOrder: Number(displayOrder) || 10,
      createdAt: new Date().toISOString(),
    };

    await store.insert('categories', newCategory);

    if (Array.isArray(productIds) && productIds.length > 0) {
      for (const pid of productIds) {
        await store.update('products', pid, { category: cleanName });
      }
    }

    return res.status(201).json({
      category: {
        ...newCategory,
        productIds: Array.isArray(productIds) ? productIds : [],
        productCount: Array.isArray(productIds) ? productIds.length : 0,
      },
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to create category', details: err.message });
  }
});

// PUT /api/categories/:id (Super Admin updates category & assigned products)
router.put('/:id', authenticate, requireRole('super_admin'), async (req, res) => {
  try {
    const existing = await store.getById('categories', req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Category not found' });
    }

    const { name, description, bannerTag, showOnHome, displayOrder, productIds } = req.body;
    const oldName = existing.name;
    const nextName = name !== undefined ? String(name).trim() : oldName;

    const updated = await store.update('categories', existing.id, {
      name: nextName,
      slug: slugify(nextName),
      ...(description !== undefined ? { description: String(description).trim() } : {}),
      ...(bannerTag !== undefined ? { bannerTag: String(bannerTag).trim() } : {}),
      ...(showOnHome !== undefined ? { showOnHome: Boolean(showOnHome) } : {}),
      ...(displayOrder !== undefined ? { displayOrder: Number(displayOrder) || 1 } : {}),
      updatedAt: new Date().toISOString(),
    });

    const allProducts = await store.getAll('products');

    // If renamed, move existing products if productIds not explicitly replacing
    if (nextName !== oldName && !Array.isArray(productIds)) {
      for (const prod of allProducts) {
        if ((prod.category || '').toLowerCase() === oldName.toLowerCase()) {
          await store.update('products', prod.id, { category: nextName });
        }
      }
    }

    // If productIds list was sent, sync category membership
    if (Array.isArray(productIds)) {
      const selectedSet = new Set(productIds);
      for (const prod of allProducts) {
        const belongsNow = selectedSet.has(prod.id);
        const belongedBefore =
          (prod.category || '').toLowerCase() === oldName.toLowerCase() ||
          (prod.category || '').toLowerCase() === nextName.toLowerCase();

        if (belongsNow) {
          await store.update('products', prod.id, { category: nextName });
        } else if (belongedBefore && !belongsNow) {
          await store.update('products', prod.id, { category: 'Uncategorized' });
        }
      }
    }

    const refreshedProducts = await store.getAll('products');
    const assigned = refreshedProducts.filter(
      (p) => (p.category || '').toLowerCase() === nextName.toLowerCase()
    );

    return res.json({
      category: {
        ...updated,
        productIds: assigned.map((p) => p.id),
        productCount: assigned.length,
      },
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update category', details: err.message });
  }
});

// DELETE /api/categories/:id
router.delete('/:id', authenticate, requireRole('super_admin'), async (req, res) => {
  try {
    const existing = await store.getById('categories', req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Category not found' });
    }
    await store.remove('categories', req.params.id);
    return res.json({ deleted: true });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to delete category', details: err.message });
  }
});

module.exports = router;
