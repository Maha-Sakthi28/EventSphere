const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const { config } = require('../config/env');

const SCHEMA_PATH = path.join(__dirname, 'schema.sql');

let dbInstance = null;
let currentDbPath = null;

/** Converts null-prototype SQLite rows to plain JS objects. */
function toPlain(row) {
  if (!row) return null;
  return { ...row };
}

function toPlainList(rows) {
  return Array.isArray(rows) ? rows.map((row) => ({ ...row })) : [];
}

/**
 * Initializes (or reuses) the persistent SQLite connection and ensures schema tables exist.
 */
function initDb(customPath) {
  const targetPath = customPath || config.dbPath;
  if (dbInstance && currentDbPath === targetPath) {
    return dbInstance;
  }

  if (dbInstance) {
    try {
      dbInstance.close();
    } catch (_) {
      // ignore close errors on re-init
    }
    dbInstance = null;
  }

  if (targetPath !== ':memory:') {
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  }

  const db = new DatabaseSync(targetPath);
  db.exec('PRAGMA foreign_keys = ON;');
  if (targetPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }

  const schemaSql = fs.readFileSync(SCHEMA_PATH, 'utf8');
  db.exec(schemaSql);

  dbInstance = db;
  currentDbPath = targetPath;
  return dbInstance;
}

/** Returns the active DatabaseSync instance (initializing lazily if needed). */
function getDb() {
  if (!dbInstance) return initDb();
  return dbInstance;
}

/** Checks if the database connection is alive and responsive. */
function isDbConnected() {
  try {
    const db = getDb();
    const row = db.prepare('SELECT 1 AS ok').get();
    return Boolean(row && row.ok === 1);
  } catch (_) {
    return false;
  }
}

/** Closes the SQLite database gracefully. */
function closeDb() {
  if (dbInstance) {
    try {
      dbInstance.close();
    } catch (_) {
      // ignore
    }
    dbInstance = null;
    currentDbPath = null;
  }
}

module.exports = {
  initDb,
  getDb,
  isDbConnected,
  closeDb,
  toPlain,
  toPlainList,
};
