const { getDb, toPlain, toPlainList } = require('../database/db');
const { escapeLike } = require('../utils/helpers');

const EVENT_CATEGORIES = ['Technical', 'Cultural', 'Workshop', 'Seminar', 'Sports', 'Other'];

function formatEventRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    date: row.date,
    category: row.category,
    location: row.location,
    is_sample: Boolean(row.is_sample),
    feedback_count: Number(row.feedback_count || 0),
    average_rating: row.average_rating !== null && row.average_rating !== undefined ? Number(row.average_rating) : 0,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

/** Lists events with optional search, category, and upcoming/past filters. */
function listEvents({ search = '', category = '', when = '' } = {}) {
  const db = getDb();
  const conditions = [];
  const params = [];

  if (category && EVENT_CATEGORIES.includes(category)) {
    conditions.push('e.category = ?');
    params.push(category);
  }
  if (search) {
    const pattern = `%${escapeLike(search)}%`;
    conditions.push("(e.name LIKE ? ESCAPE '\\' OR e.description LIKE ? ESCAPE '\\' OR e.location LIKE ? ESCAPE '\\')");
    params.push(pattern, pattern, pattern);
  }
  const nowIso = new Date().toISOString();
  if (when === 'upcoming') {
    conditions.push('e.date >= ?');
    params.push(nowIso);
  } else if (when === 'past') {
    conditions.push('e.date < ?');
    params.push(nowIso);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const orderDirection = when === 'past' ? 'DESC' : 'ASC';

  const sql = `
    SELECT
      e.*,
      COUNT(f.id) AS feedback_count,
      ROUND(COALESCE(AVG(f.rating), 0), 2) AS average_rating
    FROM events e
    LEFT JOIN feedback f ON f.event_id = e.id
    ${whereClause}
    GROUP BY e.id
    ORDER BY e.date ${orderDirection}, e.id ASC
  `;

  return toPlainList(db.prepare(sql).all(...params)).map(formatEventRow);
}

/** Fetches a single event by numeric ID. */
function findEventById(id) {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT
         e.*,
         COUNT(f.id) AS feedback_count,
         ROUND(COALESCE(AVG(f.rating), 0), 2) AS average_rating
       FROM events e
       LEFT JOIN feedback f ON f.event_id = e.id
       WHERE e.id = ?
       GROUP BY e.id`
    )
    .get(id);
  return formatEventRow(toPlain(row));
}

/** Inserts a new event (official, is_sample = 0 by default). */
function createEvent({ name, description, date, category, location, is_sample = 0 }) {
  const db = getDb();
  const now = new Date().toISOString();
  const result = db
    .prepare(
      `INSERT INTO events (name, description, date, category, location, is_sample, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(name, description, date, category, location, is_sample ? 1 : 0, now, now);

  return findEventById(Number(result.lastInsertRowid));
}

/** Updates an existing event and returns the updated row (or null if missing). */
function updateEvent(id, { name, description, date, category, location }) {
  const db = getDb();
  const existing = db.prepare('SELECT id FROM events WHERE id = ?').get(id);
  if (!existing) return null;

  const now = new Date().toISOString();
  db.prepare(
    `UPDATE events
     SET name = ?, description = ?, date = ?, category = ?, location = ?, updated_at = ?
     WHERE id = ?`
  ).run(name, description, date, category, location, now, id);

  return findEventById(id);
}

/** Deletes an event and returns the deleted feedback count (via ON DELETE CASCADE). */
function deleteEvent(id) {
  const db = getDb();
  const existing = db.prepare('SELECT id FROM events WHERE id = ?').get(id);
  if (!existing) return null;

  const countRow = db.prepare('SELECT COUNT(*) AS count FROM feedback WHERE event_id = ?').get(id);
  db.prepare('DELETE FROM events WHERE id = ?').run(id);
  return { deletedFeedbackCount: Number(countRow ? countRow.count : 0) };
}

module.exports = {
  EVENT_CATEGORIES,
  listEvents,
  findEventById,
  createEvent,
  updateEvent,
  deleteEvent,
};
