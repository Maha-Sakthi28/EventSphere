const bcrypt = require('bcryptjs');
const { getDb, toPlain } = require('../database/db');

function findByIdentifier(identifier) {
  const db = getDb();
  const lookup = String(identifier || '').trim().toLowerCase();
  const row = db
    .prepare('SELECT id, username, email, password_hash, role, created_at FROM admins WHERE username = ? OR email = ?')
    .get(lookup, lookup);
  return toPlain(row);
}

function findById(id) {
  const db = getDb();
  const row = db
    .prepare('SELECT id, username, email, role, created_at FROM admins WHERE id = ?')
    .get(id);
  return toPlain(row);
}

function verifyPassword(plainPassword, passwordHash) {
  return bcrypt.compare(plainPassword, passwordHash);
}

function hashPassword(plainPassword) {
  return bcrypt.hash(plainPassword, 12);
}

module.exports = { findByIdentifier, findById, verifyPassword, hashPassword };
