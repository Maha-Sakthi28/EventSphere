/**
 * Loads and validates environment variables.
 * The .env file lives in the project root (see .env.example).
 */
const crypto = require('crypto');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const projectRoot = path.resolve(__dirname, '../..');

function resolveDbPath(rawPath) {
  if (!rawPath) return path.join(projectRoot, 'database', 'eventsphere.db');
  if (rawPath === ':memory:') return rawPath;
  return path.isAbsolute(rawPath) ? rawPath : path.resolve(projectRoot, rawPath);
}

// Generate an ephemeral per-process secret in development if JWT_SECRET is absent or placeholder.
let devEphemeralSecret = null;
function getJwtSecret() {
  const configured = process.env.JWT_SECRET;
  if (configured && configured.length >= 16 && configured !== 'replace_with_a_long_random_secret_value') {
    return configured;
  }
  if (!devEphemeralSecret) {
    devEphemeralSecret = crypto.randomBytes(32).toString('hex');
  }
  return devEphemeralSecret;
}

const config = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT, 10) || 5000,
  dbPath: resolveDbPath(process.env.SQLITE_DB_PATH),
  get jwtSecret() {
    return getJwtSecret();
  },
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  corsOrigins: (
    process.env.CORS_ORIGINS ||
    'http://localhost:5000,http://127.0.0.1:5000,http://127.0.0.1:5500,http://localhost:5500'
  )
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  admin: {
    username: process.env.ADMIN_USERNAME || '',
    email: process.env.ADMIN_EMAIL || '',
    password: process.env.ADMIN_PASSWORD || '',
  },
};

/** Validates required production configuration. */
function validateConfig() {
  if (config.nodeEnv === 'production') {
    const raw = process.env.JWT_SECRET || '';
    if (raw.length < 16 || raw === 'replace_with_a_long_random_secret_value') {
      throw new Error('JWT_SECRET must be set to a strong value (min 16 characters) in production.');
    }
  }
}

module.exports = { config, validateConfig, resolveDbPath };
