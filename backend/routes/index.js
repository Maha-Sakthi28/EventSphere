const express = require('express');
const { isDbConnected } = require('../database/db');

const router = express.Router();

/** GET /api — welcome route (Level 2). */
router.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    product: 'EventSphere',
    subtitle: 'Event Feedback Management System',
    message: 'Welcome to the EventSphere Event Feedback Management System API',
    version: '1.0.0',
  });
});

/** GET /api/health — liveness + SQLite database status. */
router.get('/health', (req, res) => {
  const healthy = isDbConnected();
  res.status(healthy ? 200 : 503).json({
    success: healthy,
    status: healthy ? 'ok' : 'degraded',
    database: healthy ? 'connected' : 'disconnected',
    engine: 'sqlite',
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

router.use('/events', require('./eventRoutes'));
router.use('/feedback', require('./feedbackRoutes'));
router.use('/statistics', require('./statsRoutes'));
router.use('/stats', require('./statsRoutes'));
router.use('/auth', require('./authRoutes'));

module.exports = router;
