const Event = require('../models/Event');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { clean } = require('../utils/helpers');

/** GET /api/events?category=&search=&when=upcoming|past — list events (public). */
const getEvents = asyncHandler(async (req, res) => {
  const events = Event.listEvents({
    search: clean(req.query.search),
    category: clean(req.query.category),
    when: clean(req.query.when),
  });
  res.status(200).json({ success: true, count: events.length, data: events });
});

/** GET /api/events/:id — single event (public). */
const getEventById = asyncHandler(async (req, res) => {
  const event = Event.findEventById(req.params.id);
  if (!event) throw new ApiError(404, 'Event not found.');
  res.status(200).json({ success: true, data: event });
});

/** POST /api/events — create an event (admin). */
const createEvent = asyncHandler(async (req, res) => {
  const event = Event.createEvent({ ...req.body, is_sample: 0 });
  res.status(201).json({ success: true, message: 'Event created successfully.', data: event });
});

/** PUT /api/events/:id — update an event (admin). */
const updateEvent = asyncHandler(async (req, res) => {
  const event = Event.updateEvent(req.params.id, req.body);
  if (!event) throw new ApiError(404, 'Event not found.');
  res.status(200).json({ success: true, message: 'Event updated successfully.', data: event });
});

/** DELETE /api/events/:id — delete an event and its feedback (admin). */
const deleteEvent = asyncHandler(async (req, res) => {
  const removed = Event.deleteEvent(req.params.id);
  if (!removed) throw new ApiError(404, 'Event not found.');
  res.status(200).json({
    success: true,
    message: 'Event deleted successfully.',
    deletedFeedbackCount: removed.deletedFeedbackCount,
  });
});

module.exports = { getEvents, getEventById, createEvent, updateEvent, deleteEvent };
