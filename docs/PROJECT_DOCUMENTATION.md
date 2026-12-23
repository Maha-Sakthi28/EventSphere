# Project Documentation – EventSphere

**Project Title:** EventSphere – Full Stack Event Feedback Management System  
**Organization:** Sysslan IT Solutions  
**Role:** Full Stack Development Intern (`Mahasakthi Manikandan`)  

---

## Architecture Summary

EventSphere follows a clean three-tier MVC/repository architecture:
1. **Presentation Layer (`frontend/`):** Responsive HTML5, CSS3, and modular Vanilla JavaScript pages served statically by Express or any local dev server.
2. **Application / API Layer (`backend/`):** Node.js and Express.js REST API implementing input validation, security headers, CORS control, rate limiting, JWT admin authentication, and centralized error handling.
3. **Persistence Layer (`backend/database/` & `database/`):** Embedded SQLite database (`node:sqlite`) initialized from `schema.sql`, enforced with foreign keys (`ON DELETE CASCADE`) and parameterized prepared statements.

---

## Implementation by Internship Level

### Level 1 — Frontend Pages
- **Homepage (`frontend/index.html`):** Built with EventSphere branding, hero overview of event feedback collection, CTA buttons, live database KPI strip, "How It Works", featured events, benefits section, and footer.
- **Navigation (`frontend/js/app.js`):** Consistent sticky navigation bar (`Home`, `Events`, `Dashboard`, `Admin`, `Feedback`) with active-page highlighting and responsive mobile drawer.
- **Events Page (`frontend/events.html`, `frontend/js/events.js`):** Lists 6 seeded sample events with clear `Sample Event` badges, event metadata (name, description, date, location, category), keyword search, category/date filters, and direct links to submit feedback (`feedback.html?event=<id>`).
- **Feedback Page (`frontend/feedback.html`, `frontend/js/feedback.js`):** Functional form collecting full name, email, event selection, 1–5 star rating, focus category, required feedback message, and optional suggestions.

### Level 2 — Backend Setup
- **Express Server (`backend/server.js`, `backend/app.js`):** Configured Express with JSON parsing (`50kb` limit), CORS, HTTP security headers, and static asset serving.
- **Welcome & Health Routes (`backend/routes/index.js`):** `GET /api` returns the EventSphere welcome payload; `GET /api/health` verifies live SQLite connectivity.
- **Feedback Submission Route (`backend/routes/feedbackRoutes.js`):** `POST /api/feedback` validates input and persists feedback.
- **Feedback Display Page (`frontend/dashboard.html`, `frontend/js/dashboard.js`):** Displays submitted feedback cards, live totals, average rating, 5-star distribution, and per-event breakdown.

### Level 3 — Database Basics
- **SQLite Setup (`backend/database/db.js`, `backend/database/schema.sql`):** Creates persistent `events`, `feedback`, and `admins` tables with `PRAGMA foreign_keys = ON`.
- **Feedback Schema:** Stores `id`, `name`, `email`, `event_id` (foreign key to `events.id`), `rating` (1–5 check constraint), `category`, `message`, `suggestions`, and `created_at`.
- **Seed Script (`backend/database/seed.js`):** Populates 6 sample events (`is_sample = 1`) without inserting fake user feedback.
- **Queries (`backend/models/Event.js`, `backend/models/Feedback.js`):** Parameterized prepared statements handle creation, filtering, sorting, pagination, and cascade deletion.

### Level 4 — Frontend & Backend Connection
- **API Client (`frontend/js/api.js`):** Centralized `fetch` wrapper (`window.EFM.api`) handling JSON serialization, error normalization, and bearer token attachment when signed in as admin.
- **Validation & UX (`frontend/js/feedback.js`):** Enforces required fields, email format, 1–5 star selection, and character bounds (`message` 10–1000, `suggestions` ≤ 500) before sending requests, maps server-side validation details onto form fields, shows loading spinners, displays success notifications, and resets the form after submission.
- **Live Dashboard Binding (`frontend/js/dashboard.js`):** Fetches `GET /api/statistics` and `GET /api/feedback` to populate KPI cards, 5-star distribution bars, event counts, and searchable feedback cards.

### Level 5 — Final Touch & Review
- **UI/UX Design (`frontend/css/style.css`, `frontend/css/responsive.css`):** Styled with the EventSphere palette (`#101828`, `#4968F5`, `#F59E42`, `#FFFFFF`, `#F7F8FC`, `#16A36A`), soft shadows, hover states, skeleton loaders, empty/error states, and mobile breakpoints (`1024px`, `820px`, `640px`).
- **Privacy & Security:** Strips `email` from all public feedback and statistics responses, escapes all rendered strings with `escapeHtml`, and rate-limits submissions.
- **Automated & Browser Verification:** All backend endpoints, SQLite persistence across restarts, and browser workflows were executed and verified (`backend/tests/`).
