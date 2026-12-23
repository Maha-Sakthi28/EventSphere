const { getDb, toPlain, toPlainList } = require('../database/db');
const { escapeLike, parsePagination } = require('../utils/helpers');

const FEEDBACK_CATEGORIES = [
  'General',
  'Content',
  'Organization',
  'Venue',
  'Speakers',
  'Food & Refreshments',
  'Other',
];

function presentFeedbackRow(row, isAdmin = false) {
  if (!row) return null;
  const item = {
    id: row.id,
    name: row.name,
    event_id: row.event_id,
    rating: row.rating,
    category: row.category,
    message: row.message,
    suggestions: row.suggestions || '',
    created_at: row.created_at,
    event: {
      id: row.event_id,
      name: row.event_name || 'Event',
      category: row.event_category || '',
      date: row.event_date || '',
      location: row.event_location || '',
      is_sample: Boolean(row.event_is_sample),
    },
  };
  if (isAdmin) {
    item.email = row.email;
  }
  return item;
}

/** Lists feedback with search, filters, sorting, and pagination. */
function listFeedback(query = {}, isAdmin = false) {
  const db = getDb();
  const conditions = [];
  const params = [];

  const search = typeof query.search === 'string' ? query.search.trim() : '';
  const eventId = query.event_id || query.event;
  const category = typeof query.category === 'string' ? query.category.trim() : '';
  const rating = parseInt(query.rating, 10);

  if (eventId) {
    conditions.push('f.event_id = ?');
    params.push(Number(eventId));
  }
  if (category && FEEDBACK_CATEGORIES.includes(category)) {
    conditions.push('f.category = ?');
    params.push(category);
  }
  if (Number.isInteger(rating) && rating >= 1 && rating <= 5) {
    conditions.push('f.rating = ?');
    params.push(rating);
  }
  if (search) {
    const pattern = `%${escapeLike(search)}%`;
    conditions.push(
      "(f.name LIKE ? ESCAPE '\\' OR f.message LIKE ? ESCAPE '\\' OR f.suggestions LIKE ? ESCAPE '\\' OR e.name LIKE ? ESCAPE '\\')"
    );
    params.push(pattern, pattern, pattern, pattern);
  }

  const sortMap = {
    newest: 'f.created_at DESC, f.id DESC',
    oldest: 'f.created_at ASC, f.id ASC',
    highest: 'f.rating DESC, f.created_at DESC, f.id DESC',
    lowest: 'f.rating ASC, f.created_at DESC, f.id DESC',
  };
  const orderBy = sortMap[query.sort] || sortMap.newest;
  const { page, limit, skip } = parsePagination(query, 9, 100);
  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const totalRow = db
    .prepare(
      `SELECT COUNT(*) AS total
       FROM feedback f
       INNER JOIN events e ON e.id = f.event_id
       ${whereClause}`
    )
    .get(...params);

  const total = Number(totalRow ? totalRow.total : 0);

  const rows = db
    .prepare(
      `SELECT
         f.*,
         e.name AS event_name,
         e.category AS event_category,
         e.date AS event_date,
         e.location AS event_location,
         e.is_sample AS event_is_sample
       FROM feedback f
       INNER JOIN events e ON e.id = f.event_id
       ${whereClause}
       ORDER BY ${orderBy}
       LIMIT ? OFFSET ?`
    )
    .all(...params, limit, skip);

  const data = toPlainList(rows).map((row) => presentFeedbackRow(row, isAdmin));
  return {
    total,
    page,
    pages: Math.max(Math.ceil(total / limit), 1),
    data,
  };
}

/** Fetches one feedback entry by numeric ID. */
function findFeedbackById(id, isAdmin = false) {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT
         f.*,
         e.name AS event_name,
         e.category AS event_category,
         e.date AS event_date,
         e.location AS event_location,
         e.is_sample AS event_is_sample
       FROM feedback f
       INNER JOIN events e ON e.id = f.event_id
       WHERE f.id = ?`
    )
    .get(id);
  return presentFeedbackRow(toPlain(row), isAdmin);
}

/** Persists a new feedback entry in SQLite. */
function createFeedback({ name, email, event_id, rating, category = 'General', message, suggestions = '' }) {
  const db = getDb();
  const now = new Date().toISOString();
  const result = db
    .prepare(
      `INSERT INTO feedback (name, email, event_id, rating, category, message, suggestions, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(name, email, event_id, rating, category, message, suggestions, now);

  return findFeedbackById(Number(result.lastInsertRowid), false);
}

/** Deletes a feedback entry by ID. Returns true if deleted, false if not found. */
function deleteFeedback(id) {
  const db = getDb();
  const result = db.prepare('DELETE FROM feedback WHERE id = ?').run(id);
  return result.changes > 0;
}

module.exports = {
  FEEDBACK_CATEGORIES,
  listFeedback,
  findFeedbackById,
  createFeedback,
  deleteFeedback,
  presentFeedbackRow,
};
