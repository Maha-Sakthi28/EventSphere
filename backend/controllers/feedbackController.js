const Event = require('../models/Event');
const Feedback = require('../models/Feedback');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { parsePositiveInt } = require('../utils/helpers');

/**
 * GET /api/feedback — list feedback with search, filters, sorting and pagination.
 * Email addresses are omitted for public visitors and included only for authenticated admins.
 */
const getFeedback = asyncHandler(async (req, res) => {
  const rawEventFilter = req.query.event_id || req.query.event;
  if (rawEventFilter !== undefined && String(rawEventFilter).trim() !== '') {
    const parsedEventId = parsePositiveInt(rawEventFilter);
    if (!parsedEventId) {
      throw new ApiError(400, 'Invalid event filter.');
    }
  }

  const result = Feedback.listFeedback(req.query, Boolean(req.admin));
  res.status(200).json({
    success: true,
    count: result.data.length,
    total: result.total,
    page: result.page,
    pages: result.pages,
    data: result.data,
  });
});

/** GET /api/feedback/:id — single feedback entry. */
const getFeedbackById = asyncHandler(async (req, res) => {
  const item = Feedback.findFeedbackById(req.params.id, Boolean(req.admin));
  if (!item) throw new ApiError(404, 'Feedback not found.');
  res.status(200).json({ success: true, data: item });
});

/** POST /api/feedback — public feedback submission. */
const createFeedback = asyncHandler(async (req, res) => {
  const event = Event.findEventById(req.body.event_id);
  if (!event) throw new ApiError(404, 'The selected event does not exist.');

  const saved = Feedback.createFeedback(req.body);
  res.status(201).json({
    success: true,
    message: 'Thank you! Your feedback has been saved successfully.',
    data: saved,
  });
});

/** DELETE /api/feedback/:id — remove a feedback entry (admin). */
const deleteFeedback = asyncHandler(async (req, res) => {
  const deleted = Feedback.deleteFeedback(req.params.id);
  if (!deleted) throw new ApiError(404, 'Feedback not found.');
  res.status(200).json({ success: true, message: 'Feedback deleted successfully.' });
});

module.exports = { getFeedback, getFeedbackById, createFeedback, deleteFeedback };
