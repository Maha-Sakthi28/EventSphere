const jwt = require('jsonwebtoken');
const Admin = require('../models/Admin');
const { config } = require('../config/env');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

const publicAdmin = (admin) => ({
  id: admin.id,
  username: admin.username,
  email: admin.email,
  role: admin.role,
});

/** POST /api/auth/login — returns a signed JWT for valid admin credentials. */
const login = asyncHandler(async (req, res) => {
  const { identifier, password } = req.body;
  const admin = Admin.findByIdentifier(identifier);
  const valid = admin ? await Admin.verifyPassword(password, admin.password_hash) : false;
  if (!valid) throw new ApiError(401, 'Invalid credentials.');

  const token = jwt.sign({ id: admin.id, role: admin.role }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  });

  res.status(200).json({
    success: true,
    message: 'Login successful',
    token,
    admin: publicAdmin(admin),
  });
});

/** GET /api/auth/me — returns the currently authenticated admin. */
const getMe = asyncHandler(async (req, res) => {
  res.status(200).json({ success: true, data: publicAdmin(req.admin) });
});

module.exports = { login, getMe };
