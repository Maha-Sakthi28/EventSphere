# EventSphere – Full Stack Event Feedback Management System

**Intern:** Mahasakthi Manikandan  
**Organization:** Sysslan IT Solutions · Full Stack Development Internship  
**Stack:** HTML5 · CSS3 · Vanilla JavaScript · Node.js · Express.js · SQLite (`node:sqlite`)

---

## Project Overview

**EventSphere** is a production-quality full-stack web application built to collect, store, manage, and analyze participant feedback for events. It replaces scattered paper forms and manual spreadsheets with a centralized SQLite-backed platform featuring an intuitive public interface, validated feedback submission, live rating analytics, and an optional JWT-protected administrator portal.

## Objectives

1. Present a clear, SaaS-grade web interface explaining event feedback collection and live platform metrics.
2. Provide an Event Directory listing realistic sample events (clearly labeled) and organizer-created events with search and filtering.
3. Collect participant feedback (name, email, event, 1–5 star rating, focus category, message, and optional suggestions) with full client-side and server-side validation.
4. Persist all events and feedback in a relational SQLite database with foreign-key constraints and parameterized queries.
5. Display live database statistics, 5-star rating distributions, and searchable/filterable feedback records while keeping participant email addresses private on public views.

## Features

- **Home Page (`index.html`):** Hero showcase, live SQLite KPI strip, featured events, "How It Works" workflow, platform benefits, and responsive footer.
- **Events Page (`events.html`):** 6 seeded sample events clearly marked with a `Sample Event` badge, live review count and average rating per event, keyword search, category filter, date status filter (Upcoming/Completed), and deep links to submit or inspect feedback.
- **Feedback Page (`feedback.html`):** Interactive 1–5 star selector, event preselection via `?event=<id>`, required-field and email validation, character counters (`message` 10–1000 chars, optional `suggestions` up to 500 chars), loading state, inline error feedback, success alert + toast, and automatic form reset.
- **Feedback Dashboard (`dashboard.html`):** Live total feedback count, average rating, 5-star count, 5-star distribution bars, feedback breakdown by event, keyword search, event filter, rating filter, sorting (newest, oldest, highest, lowest), pagination, empty/loading/error states, and zero public email exposure.
- **Admin Portal (`login.html`, `admin.html`):** Optional bcrypt-hashed admin login, JWT session protection, full event CRUD, and feedback moderation (view participant email and delete entries).
- **Security Hardening:** Parameterized SQLite queries, HTML escaping (`escapeHtml`) against XSS, HTTP security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`), CORS allowlist, 50 KB request payload limit, and IP rate limiting on feedback submissions and logins.

## Technology Stack

- **Frontend:** HTML5, CSS3 (`style.css`, `responsive.css`), Vanilla JavaScript (`api.js`, `app.js`, `events.js`, `feedback.js`, `dashboard.js`, `admin.js`)
- **Backend:** Node.js (`>=22.5.0`, verified on `v26.14.0`), Express.js (`^4.19.2`), `cors`, `dotenv`, `bcryptjs`, `jsonwebtoken`
- **Database:** SQLite via Node's built-in `node:sqlite` (`DatabaseSync`, SQLite `3.54.1`) with WAL mode and foreign keys enabled
- **Testing:** Node built-in test runner (`node --test`) + live HTTP/browser verification

## Architecture

```
Browser (HTML5 / CSS3 / Vanilla JS)
   │  fetch() JSON over HTTP
   ▼
Express.js REST API (backend/app.js)
   ├── Security headers, CORS, JSON body limit (50kb), Rate limiter
   ├── Validation middleware (backend/middleware/validate.js)
   ├── JWT Auth middleware (backend/middleware/auth.js)
   ├── Controllers (eventController, feedbackController, statsController, authController)
   └── Models / Repositories (Event.js, Feedback.js, Admin.js)
          │  Parameterized SQLite prepared statements
          ▼
SQLite Database (database/eventsphere.db)
   ├── events   (id, name, description, date, category, location, is_sample, created_at, updated_at)
   ├── feedback (id, name, email, event_id, rating, category, message, suggestions, created_at)
   └── admins   (id, username, email, password_hash, role, created_at)
```

## Project Structure

```
Event-Feedback-Management/
├── frontend/
│   ├── index.html
│   ├── events.html
│   ├── feedback.html
│   ├── dashboard.html
│   ├── feedback-list.html
│   ├── login.html
│   ├── admin.html
│   ├── assets/
│   │   └── favicon.svg
│   ├── css/
│   │   ├── style.css
│   │   └── responsive.css
│   └── js/
│       ├── api.js
│       ├── app.js
│       ├── events.js
│       ├── feedback.js
│       ├── dashboard.js
│       └── admin.js
├── backend/
│   ├── server.js
│   ├── app.js
│   ├── package.json
│   ├── config/
│   │   └── env.js
│   ├── database/
│   │   ├── db.js
│   │   ├── schema.sql
│   │   └── seed.js
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── utils/
│   └── tests/
│       ├── api.test.js
│       ├── persistence.test.js
│       └── e2e.test.js
├── database/                # Created automatically at runtime (eventsphere.db)
├── docs/
│   ├── PROJECT_DOCUMENTATION.md
│   ├── API_DOCUMENTATION.md
│   ├── TESTING_REPORT.md
│   └── USER_GUIDE.md
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

## Installation Instructions

1. **Prerequisites:** Install Node.js `22.5+` (tested with `v26.14.0` and `npm 11.21.3`). No separate database server installation is required because SQLite runs embedded via `node:sqlite`.
2. **Install dependencies:**
   ```bash
   cd Event-Feedback-Management
   npm run install:all
   ```
3. **Configure environment (optional for local development):**
   ```bash
   cp .env.example .env
   ```
   *(On Windows PowerShell: `Copy-Item .env.example .env`)*

## Dependencies

Defined in `backend/package.json`:
- `express` (`^4.19.2`) — REST API server & static frontend hosting
- `cors` (`^2.8.5`) — Configurable Cross-Origin Resource Sharing
- `dotenv` (`^16.4.5`) — `.env` configuration loader
- `bcryptjs` (`^2.4.3`) — Secure password hashing for admin accounts
- `jsonwebtoken` (`^9.0.2`) — Signed JWT admin sessions
- `node:sqlite` (built into Node.js) — Persistent local SQLite engine

## Database Setup

Initialize the SQLite schema and seed the 6 sample events:

```bash
npm run seed
```

To reset events and feedback and re-seed only the 6 sample events:

```bash
npm run seed:reset
```

> **Note:** By design, `seed.js` does **not** seed fake user feedback. Every feedback record displayed in the Feedback Dashboard comes from genuine form or API submissions.

## How to Run the Application

```bash
npm start
```

Open **http://localhost:5000/** in your browser:
- Home: `http://localhost:5000/index.html`
- Events: `http://localhost:5000/events.html`
- Submit Feedback: `http://localhost:5000/feedback.html`
- Feedback Dashboard: `http://localhost:5000/dashboard.html`

## API Endpoint Documentation

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api` | Public | Welcome metadata for EventSphere API |
| `GET` | `/api/health` | Public | Server & SQLite database health check |
| `GET` | `/api/events` | Public | List events (`search`, `category`, `when`) |
| `GET` | `/api/events/:id` | Public | Get single event details |
| `POST` | `/api/events` | Admin | Create an official event |
| `PUT` | `/api/events/:id` | Admin | Update an existing event |
| `DELETE` | `/api/events/:id` | Admin | Delete an event and its feedback |
| `GET` | `/api/feedback` | Public* | List feedback (`search`, `event_id`, `rating`, `sort`, `page`, `limit`) |
| `GET` | `/api/feedback/:id` | Public* | Get single feedback record |
| `POST` | `/api/feedback` | Public | Validate and store new feedback in SQLite |
| `DELETE` | `/api/feedback/:id` | Admin | Delete a feedback record |
| `GET` | `/api/statistics` | Public | Aggregated totals, average rating, 5-star distribution, counts by event |
| `POST` | `/api/auth/login` | Public | Authenticate admin and issue JWT |
| `GET` | `/api/auth/me` | Admin | Retrieve current admin profile |

\*Email addresses are omitted from public responses and returned only to authenticated admins. See [docs/API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md).

## Testing Instructions

Run syntax checks across all 34 JS files and execute the automated backend + persistence + E2E test suite:

```bash
npm run check
npm test
```

See [docs/TESTING_REPORT.md](docs/TESTING_REPORT.md) for the complete list of executed automated and live browser tests.

## Screenshots

Verified live in headless Chromium across desktop and mobile (`375x812`) viewports against the running Express + SQLite server (`http://localhost:5000`), confirming EventSphere hero/KPI strip, Events directory search/filtering, Feedback validation & submission, and Feedback Dashboard analytics with zero console errors.

## Future Enhancements

- CSV and PDF feedback export from the Feedback Dashboard
- Time-series trend charts across recurring event series
- Automated email confirmations upon feedback submission
- Multi-organizer role-based access control

## Conclusion

EventSphere fulfills all five levels of the Sysslan IT Solutions Full Stack Development Internship with a clean relational SQLite backend, RESTful Express API, privacy-preserving analytics dashboard, responsive SaaS frontend, automated test coverage, and complete project documentation.
