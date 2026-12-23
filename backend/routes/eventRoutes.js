const express = require('express');
const controller = require('../controllers/eventController');
const { protect, requireRole } = require('../middleware/auth');
const { validateEvent, validateIdParam } = require('../middleware/validate');

const router = express.Router();
const adminOnly = [protect, requireRole('admin')];

router.get('/', controller.getEvents);
router.get('/:id', validateIdParam, controller.getEventById);
router.post('/', adminOnly, validateEvent, controller.createEvent);
router.put('/:id', adminOnly, validateIdParam, validateEvent, controller.updateEvent);
router.delete('/:id', adminOnly, validateIdParam, controller.deleteEvent);

module.exports = router;
