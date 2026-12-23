# Testing Report – EventSphere

**Test Environment:** Windows · Node.js `v26.14.0` · npm `11.21.3` · SQLite `3.54.1` (`node:sqlite`)  
**Execution Date:** 2026-12-21  

All results below were directly executed and observed after the final implementation edits.

---

## 1. Automated Static & Backend Test Suite

Commands executed:
- `npm run check` (`node utils/checkSyntax.js`) → **34 files checked, 0 failure(s)**
- `npm test` (`node --test tests/*.test.js`) → **10 / 10 tests passed across 3 suites, 0 failed, 0 skipped**

| Suite | Test Case | Status |
|---|---|---|
| `api.test.js` | `GET /api` returns EventSphere welcome payload and security headers (`nosniff`, `DENY`, no `x-powered-by`) | **Pass** |
| `api.test.js` | `GET /api/health` confirms live SQLite database connection | **Pass** |
| `api.test.js` | `GET /api/events` returns 6 seeded sample events, filters by category, validates `:id` format (`400`/`404`) | **Pass** |
| `api.test.js` | `POST /api/feedback` rejects empty payload (`400`), invalid email (`400`), out-of-range rating (`400`), unknown event (`404`) | **Pass** |
| `api.test.js` | `POST /api/feedback` saves feedback + suggestions, strips `email` on public `GET /api/feedback`, resists SQL injection search strings, updates `GET /api/statistics` | **Pass** |
| `api.test.js` | Admin JWT protection (`401` unauthenticated) and authenticated event CRUD + email visibility | **Pass** |
| `api.test.js` | Malformed JSON (`400`) and unknown API routes (`404`) handled centrally | **Pass** |
| `e2e.test.js` | Every `href`/`src` across all 7 HTML files resolves to an existing asset/page | **Pass** |
| `e2e.test.js` | Live HTTP server serves all HTML pages (`200`), saves feedback (`201`), and retains feedback + statistics across full process restart | **Pass** |
| `persistence.test.js` | SQLite `.db` file retains events and feedback after `closeDb()` and `initDb()` reopen | **Pass** |

---

## 2. Live Browser End-to-End Verification

Executed against the live Express + SQLite server on `http://localhost:5000` using a dedicated browser QA run:

1. **Homepage (`/`):** Rendered EventSphere branding, hero section, live KPI metrics strip, 3 featured event cards with `Sample Event` badges, and footer with HTTP `200`.
2. **Events Page (`/events.html`):** Listed all 6 seeded sample events, verified live keyword search (`"Hackathon"` → 1 result) and category filter (`"Workshop"` → 2 results), verified Reset restored all 6 events, and clicked `Submit Feedback` to verify `?event=1` preselection on `/feedback.html`.
3. **Feedback Form (`/feedback.html`):**
   - Empty submission triggered inline field errors and sent zero API requests.
   - Invalid email (`"bad-email"`) was rejected client-side with `"Please enter a valid email address."` and zero API requests.
   - Valid submission (`"Ananya Rao"`, `"ananya@example.com"`, 5 stars, message, optional suggestion `"Include downloadable cheat sheets."`) returned `POST /api/feedback` HTTP `201`, showed success notification + toast, and reset all fields.
4. **Feedback Dashboard (`/dashboard.html`):**
   - KPI cards updated from SQLite (`Total Feedback: 1`, `Average Rating: 5.00`, `5-Star Reviews: 1`, `Total Events: 6`).
   - Five-Star Rating Distribution displayed `5 ★` at `1 (100%)`.
   - Feedback card displayed name, event name, 5 stars, message, and optional suggestion while hiding the participant's email address.
   - Search (`"Ananya"` / `"ZZZZZ"`), rating filter (`5 stars`), and sorting (`Newest first` / `Oldest first`) worked cleanly.
5. **Mobile Responsiveness (`375x812`):** Verified zero horizontal overflow (`360px <= 375px`) across `/`, `/events.html`, `/feedback.html`, and `/dashboard.html`, and confirmed the mobile navigation drawer toggles open and closed properly.
6. **Console & Network Health:** Zero console errors and zero failed (`>= 400`) network responses across all visited pages.
