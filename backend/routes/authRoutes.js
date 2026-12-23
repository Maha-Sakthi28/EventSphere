const express = require('express');
const { login, getMe } = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const { validateLogin } = require('../middleware/validate');
const createRateLimiter = require('../utils/rateLimiter');

const router = express.Router();

// Brute-force protection: max 10 login attempts per 15 minutes per IP.
const loginLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'Too many login attempts. Please try again in a few minutes.',
});

router.post('/login', loginLimiter, validateLogin, login);
router.get('/me', protect, getMe);

module.exports = router;
