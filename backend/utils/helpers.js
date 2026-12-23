const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const isValidEmail = (value) => typeof value === 'string' && EMAIL_REGEX.test(value.trim());

/** Checks that a route parameter or foreign key is a positive integer ID. */
function parsePositiveInt(value) {
  if (typeof value === 'number') {
    return Number.isInteger(value) && value > 0 ? value : null;
  }
  if (typeof value === 'string' && /^\d+$/.test(value.trim())) {
    const num = Number(value.trim());
    return Number.isSafeInteger(num) && num > 0 ? num : null;
  }
  return null;
}

/** Escapes SQLite LIKE wildcards (% _ \) for safe substring search. */
const escapeLike = (value) => String(value).replace(/[\\%_]/g, '\\$&');

/** Trims strings; returns '' for non-strings. */
const clean = (value) => (typeof value === 'string' ? value.trim() : '');

/** Parses pagination query values with safe bounds. */
function parsePagination(query, defaultLimit = 9, maxLimit = 100) {
  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || defaultLimit, 1), maxLimit);
  return { page, limit, skip: (page - 1) * limit };
}

module.exports = { isValidEmail, parsePositiveInt, escapeLike, clean, parsePagination };
