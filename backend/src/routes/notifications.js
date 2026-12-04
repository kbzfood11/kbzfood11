const express = require('express');
const store = require('../db/store');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// GET /api/notifications
router.get('/', authenticate, async (req, res) => {
  try {
    const notifications = await store.query(
      'notifications',
      (n) => n.recipientId === req.user.id
    );
    notifications.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    const unreadCount = notifications.filter((n) => !n.isRead).length;
    return res.json({ notifications, unreadCount });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load notifications', details: err.message });
  }
});

// PATCH /api/notifications/read-all
router.patch('/read-all', authenticate, async (req, res) => {
  try {
    const list = await store.query('notifications', (n) => n.recipientId === req.user.id && !n.isRead);
    for (const notif of list) {
      await store.update('notifications', notif.id, { isRead: true });
    }
    return res.json({ updated: list.length });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to mark notifications read', details: err.message });
  }
});

// PATCH /api/notifications/:id/read
router.patch('/:id/read', authenticate, async (req, res) => {
  try {
    const notif = await store.getById('notifications', req.params.id);
    if (!notif || notif.recipientId !== req.user.id) {
      return res.status(404).json({ error: 'Notification not found' });
    }
    const updated = await store.update('notifications', notif.id, { isRead: true });
    return res.json({ notification: updated });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to mark notification read', details: err.message });
  }
});

module.exports = router;
