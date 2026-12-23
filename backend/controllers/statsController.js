const { getDb, toPlainList } = require('../database/db');
const { presentFeedbackRow } = require('../models/Feedback');
const asyncHandler = require('../utils/asyncHandler');

/**
 * GET /api/statistics (and /api/stats)
 * Returns live database statistics:
 * - totalEvents, totalFeedback, averageRating, totalParticipants, fiveStarCount
 * - ratingDistribution (5 stars down to 1 star)
 * - feedbackByEvent (counts and avg rating per event)
 * - recentFeedback (latest 5 public feedback entries without emails)
 */
const getStatistics = asyncHandler(async (req, res) => {
  const db = getDb();

  const eventCountRow = db.prepare('SELECT COUNT(*) AS count FROM events').get();
  const feedbackAggRow = db
    .prepare(
      `SELECT
         COUNT(*) AS totalFeedback,
         COALESCE(ROUND(AVG(rating), 2), 0) AS averageRating,
         COUNT(DISTINCT email) AS totalParticipants,
         COALESCE(SUM(CASE WHEN rating = 5 THEN 1 ELSE 0 END), 0) AS fiveStarCount
       FROM feedback`
    )
    .get();

  const totalEvents = Number(eventCountRow ? eventCountRow.count : 0);
  const totalFeedback = Number(feedbackAggRow ? feedbackAggRow.totalFeedback : 0);
  const averageRating = Number(feedbackAggRow ? feedbackAggRow.averageRating : 0);
  const totalParticipants = Number(feedbackAggRow ? feedbackAggRow.totalParticipants : 0);
  const fiveStarCount = Number(feedbackAggRow ? feedbackAggRow.fiveStarCount : 0);

  const distRows = toPlainList(
    db.prepare('SELECT rating, COUNT(*) AS count FROM feedback GROUP BY rating').all()
  );

  const ratingDistribution = [5, 4, 3, 2, 1].map((star) => {
    const match = distRows.find((r) => Number(r.rating) === star);
    const count = match ? Number(match.count) : 0;
    const percentage = totalFeedback > 0 ? Math.round((count / totalFeedback) * 100) : 0;
    return { rating: star, count, percentage };
  });

  const feedbackByEvent = toPlainList(
    db
      .prepare(
        `SELECT
           e.id AS event_id,
           e.name,
           e.category,
           e.is_sample,
           COUNT(f.id) AS count,
           COALESCE(ROUND(AVG(f.rating), 2), 0) AS averageRating
         FROM events e
         LEFT JOIN feedback f ON f.event_id = e.id
         GROUP BY e.id
         ORDER BY count DESC, averageRating DESC, e.id ASC`
      )
      .all()
  ).map((row) => ({
    event_id: row.event_id,
    name: row.name,
    category: row.category,
    is_sample: Boolean(row.is_sample),
    count: Number(row.count),
    averageRating: Number(row.averageRating),
  }));

  const recentRows = toPlainList(
    db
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
         ORDER BY f.created_at DESC, f.id DESC
         LIMIT 5`
      )
      .all()
  );

  const isAdmin = Boolean(req.admin);
  const recentFeedback = recentRows.map((row) => presentFeedbackRow(row, isAdmin));

  res.status(200).json({
    success: true,
    data: {
      totalEvents,
      totalFeedback,
      averageRating,
      totalParticipants,
      fiveStarCount,
      ratingDistribution,
      feedbackByEvent,
      topEvents: feedbackByEvent.filter((e) => e.count > 0).slice(0, 5),
      recentFeedback,
    },
  });
});

module.exports = { getStatistics };
