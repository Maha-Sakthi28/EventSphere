const jwt = require('jsonwebtoken');
const Admin = require('../models/Admin');
const { config } = require('../config/env');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

function getToken(req) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  return scheme === 'Bearer' && token ? token : null;
}

const protect = asyncHandler(async (req, res, next) => {
  const token = getToken(req);
  if (!token) throw new ApiError(401, 'Authentication required. Please log in.');

  const decoded = jwt.verify(token, config.jwtSecret);
  const admin = Admin.findById(decoded.id);
  if (!admin) throw new ApiError(401, 'Admin account no longer exists.');

  req.admin = admin;
  next();
});

const requireRole = (...roles) => (req, res, next) => {
  if (!req.admin || !roles.includes(req.admin.role)) {
    return next(new ApiError(403, 'You do not have permission to perform this action.'));
  }
  return next();
};

const optionalAuth = asyncHandler(async (req, res, next) => {
  const token = getToken(req);
  if (token) {
    try {
      const decoded = jwt.verify(token, config.jwtSecret);
      req.admin = Admin.findById(decoded.id);
    } catch (_) {
      req.admin = null;
    }
  }
  next();
});

module.exports = { protect, requireRole, optionalAuth };
