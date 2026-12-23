# API Documentation – EventSphere

**Base URL:** `http://localhost:5000/api`  
**Content-Type:** `application/json`

All successful responses include `"success": true`. Error responses follow:

```json
{
  "success": false,
  "message": "Validation failed",
  "details": [
    { "field": "email", "message": "A valid email address is required" }
  ]
}
```

---

## System Routes

### `GET /api`
Returns the EventSphere API welcome response.

**Response (`200 OK`):**
```json
{
  "success": true,
  "product": "EventSphere",
  "subtitle": "Event Feedback Management System",
  "message": "Welcome to the EventSphere Event Feedback Management System API",
  "version": "1.0.0"
}
```

### `GET /api/health`
Returns server liveness and SQLite database status.

**Response (`200 OK`):**
```json
{
  "success": true,
  "status": "ok",
  "database": "connected",
  "engine": "sqlite",
  "uptimeSeconds": 14,
  "timestamp": "2026-12-21T13:15:00.000Z"
}
```

---

## Events Routes

### `GET /api/events`
Lists all events with live `feedback_count` and `average_rating`.

**Query Parameters (optional):**
- `search` — substring match across `name`, `description`, `location`
- `category` — `Technical` | `Cultural` | `Workshop` | `Seminar` | `Sports` | `Other`
- `when` — `upcoming` | `past`

**Response (`200 OK`):**
```json
{
  "success": true,
  "count": 6,
  "data": [
    {
      "id": 1,
      "name": "Full Stack Web Development Bootcamp",
      "description": "A hands-on engineering workshop...",
      "date": "2026-12-03T13:00:00.000Z",
      "category": "Workshop",
      "location": "Seminar Hall A, Sysslan Tech Campus",
      "is_sample": true,
      "feedback_count": 1,
      "average_rating": 5,
      "created_at": "2026-12-21T13:00:00.000Z",
      "updated_at": "2026-12-21T13:00:00.000Z"
    }
  ]
}
```

### `GET /api/events/:id`
Returns a single event by numeric ID (`400` if invalid ID, `404` if not found).

### `POST /api/events` *(Admin JWT required)*
Creates an official event (`is_sample: false`). Returns `201 Created`.

### `PUT /api/events/:id` *(Admin JWT required)*
Updates an event by ID. Returns `200 OK`.

### `DELETE /api/events/:id` *(Admin JWT required)*
Deletes an event and cascades deletion to its feedback records. Returns `200 OK` with `deletedFeedbackCount`.

---

## Feedback Routes

### `POST /api/feedback`
Validates and persists a participant feedback submission in SQLite. Rate-limited per IP.

**Request Body:**
```json
{
  "name": "Priya Sharma",
  "email": "priya@example.com",
  "event_id": 1,
  "rating": 5,
  "category": "Content",
  "message": "The live coding walkthrough made Express and SQLite easy to follow.",
  "suggestions": "Share starter templates before the session."
}
```

**Validation Rules:**
- `name`: required, 2–80 characters
- `email`: required, valid email address (stored in SQLite, omitted from public responses)
- `event_id`: required positive integer referencing an existing event
- `rating`: required integer from `1` to `5`
- `category`: optional (defaults to `"General"`), one of `General`, `Content`, `Organization`, `Venue`, `Speakers`, `Food & Refreshments`, `Other`
- `message`: required, 10–1000 characters
- `suggestions`: optional, max 500 characters

**Response (`201 Created`):**
```json
{
  "success": true,
  "message": "Thank you! Your feedback has been saved successfully.",
  "data": {
    "id": 1,
    "name": "Priya Sharma",
    "event_id": 1,
    "rating": 5,
    "category": "Content",
    "message": "The live coding walkthrough made Express and SQLite easy to follow.",
    "suggestions": "Share starter templates before the session.",
    "created_at": "2026-12-21T13:20:00.000Z",
    "event": {
      "id": 1,
      "name": "Full Stack Web Development Bootcamp",
      "category": "Workshop",
      "date": "2026-12-03T13:00:00.000Z",
      "location": "Seminar Hall A, Sysslan Tech Campus",
      "is_sample": true
    }
  }
}
```

### `GET /api/feedback`
Returns paginated feedback records. **Public callers never receive `email`.**

**Query Parameters (optional):**
- `search` — matches `name`, `message`, `suggestions`, or `event.name`
- `event_id` — numeric event ID filter
- `rating` — `1` through `5`
- `category` — feedback category
- `sort` — `newest` (default) | `oldest` | `highest` | `lowest`
- `page` (default `1`), `limit` (default `9`, max `100`)

### `GET /api/feedback/:id`
Returns a single feedback record (`email` omitted for public callers).

### `DELETE /api/feedback/:id` *(Admin JWT required)*
Deletes a feedback record by ID.

---

## Statistics Route

### `GET /api/statistics` *(Public; also aliased at `GET /api/stats`)*
Returns live aggregated metrics computed from SQLite.

**Response (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "totalEvents": 6,
    "totalFeedback": 1,
    "averageRating": 5,
    "totalParticipants": 1,
    "fiveStarCount": 1,
    "ratingDistribution": [
      { "rating": 5, "count": 1, "percentage": 100 },
      { "rating": 4, "count": 0, "percentage": 0 },
      { "rating": 3, "count": 0, "percentage": 0 },
      { "rating": 2, "count": 0, "percentage": 0 },
      { "rating": 1, "count": 0, "percentage": 0 }
    ],
    "feedbackByEvent": [
      {
        "event_id": 1,
        "name": "Full Stack Web Development Bootcamp",
        "category": "Workshop",
        "is_sample": true,
        "count": 1,
        "averageRating": 5
      }
    ],
    "recentFeedback": []
  }
}
```

---

## Authentication Routes *(Admin)*

- `POST /api/auth/login` — Accepts `{ "identifier", "password" }`, verifies bcrypt hash, returns JWT (`8h` expiry). Rate-limited to 10 attempts / 15 min / IP.
- `GET /api/auth/me` — Requires `Authorization: Bearer <token>`, returns current admin profile.
