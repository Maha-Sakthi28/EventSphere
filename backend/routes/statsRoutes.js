const express = require('express');
const { getStatistics } = require('../controllers/statsController');
const { optionalAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/', optionalAuth, getStatistics);

module.exports = router;
