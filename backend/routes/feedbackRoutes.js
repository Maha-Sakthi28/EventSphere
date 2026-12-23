const express = require('express');
const controller = require('../controllers/feedbackController');
const { protect, requireRole, optionalAuth } = require('../middleware/auth');
const { validateFeedback, validateIdParam } = require('../middleware/validate');
const createRateLimiter = require('../utils/rateLimiter');

const router = express.Router();

const maxSubmissions = parseInt(process.env.FEEDBACK_RATE_LIMIT_MAX, 10) || 30;
const submitLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: maxSubmissions,
  message: 'Too many submissions. Please try again later.',
});

router.get('/', optionalAuth, controller.getFeedback);
router.get('/:id', optionalAuth, validateIdParam, controller.getFeedbackById);
router.post('/', submitLimiter, validateFeedback, controller.createFeedback);
router.delete('/:id', protect, requireRole('admin'), validateIdParam, controller.deleteFeedback);

module.exports = router;
