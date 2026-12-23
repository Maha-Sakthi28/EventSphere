const ApiError = require('../utils/ApiError');
const { EVENT_CATEGORIES } = require('../models/Event');
const { FEEDBACK_CATEGORIES } = require('../models/Feedback');
const { isValidEmail, parsePositiveInt, clean } = require('../utils/helpers');

/** Rejects requests whose :id param is not a positive integer. */
function validateIdParam(req, res, next) {
  const parsed = parsePositiveInt(req.params.id);
  if (!parsed) {
    return next(new ApiError(400, 'Invalid ID format. Expected a positive integer.'));
  }
  req.params.id = parsed;
  return next();
}

/** Validates a login request body. */
function validateLogin(req, res, next) {
  const body = req.body || {};
  const identifier = clean(body.identifier || body.username || body.email);
  const password = typeof body.password === 'string' ? body.password : '';
  const details = [];
  if (!identifier) details.push({ field: 'identifier', message: 'Username or email is required' });
  if (!password) details.push({ field: 'password', message: 'Password is required' });
  if (details.length) return next(new ApiError(400, 'Validation failed', details));
  req.body.identifier = identifier;
  return next();
}

/** Validates and sanitizes the event body (create + update). */
function validateEvent(req, res, next) {
  const body = req.body || {};
  const details = [];
  const name = clean(body.name);
  const description = clean(body.description);
  const location = clean(body.location);
  const category = clean(body.category);
  const parsedDate = body.date ? new Date(body.date) : null;

  if (name.length < 3 || name.length > 120) {
    details.push({ field: 'name', message: 'Event name must be 3-120 characters' });
  }
  if (description.length < 10 || description.length > 1000) {
    details.push({ field: 'description', message: 'Description must be 10-1000 characters' });
  }
  if (!location || location.length > 150) {
    details.push({ field: 'location', message: 'Location is required (max 150 characters)' });
  }
  if (!EVENT_CATEGORIES.includes(category)) {
    details.push({ field: 'category', message: 'Invalid event category' });
  }
  if (!parsedDate || Number.isNaN(parsedDate.getTime())) {
    details.push({ field: 'date', message: 'A valid event date is required' });
  }

  if (details.length) return next(new ApiError(400, 'Validation failed', details));

  req.body = {
    name,
    description,
    location,
    category,
    date: parsedDate.toISOString(),
  };
  return next();
}

/**
 * Validates and sanitizes the feedback submission body.
 * Accepts canonical SQLite field names (name, event_id, message, suggestions)
 * as well as legacy aliases (fullName, event, comments) for compatibility.
 */
function validateFeedback(req, res, next) {
  const body = req.body || {};
  const details = [];

  const name = clean(body.name !== undefined ? body.name : body.fullName);
  const email = clean(body.email).toLowerCase();
  const rawEventId = body.event_id !== undefined ? body.event_id : body.event;
  const eventId = parsePositiveInt(rawEventId);
  const rating = Number(body.rating);
  const category = clean(body.category) || 'General';
  const message = clean(body.message !== undefined ? body.message : body.comments);
  const suggestions = clean(body.suggestions || '');

  if (name.length < 2 || name.length > 80) {
    details.push({ field: 'name', message: 'Full name must be 2-80 characters' });
  }
  if (!isValidEmail(email) || email.length > 150) {
    details.push({ field: 'email', message: 'A valid email address is required' });
  }
  if (!eventId) {
    details.push({ field: 'event_id', message: 'Please select a valid event' });
  }
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    details.push({ field: 'rating', message: 'Rating must be a whole number from 1 to 5' });
  }
  if (!FEEDBACK_CATEGORIES.includes(category)) {
    details.push({ field: 'category', message: 'Invalid feedback category' });
  }
  if (message.length < 10 || message.length > 1000) {
    details.push({ field: 'message', message: 'Feedback message must be 10-1000 characters' });
  }
  if (suggestions.length > 500) {
    details.push({ field: 'suggestions', message: 'Suggestions cannot exceed 500 characters' });
  }

  if (details.length) return next(new ApiError(400, 'Validation failed', details));

  req.body = {
    name,
    email,
    event_id: eventId,
    rating,
    category,
    message,
    suggestions,
  };
  return next();
}

module.exports = { validateIdParam, validateLogin, validateEvent, validateFeedback };
