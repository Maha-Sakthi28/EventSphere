# User Guide – EventSphere

Welcome to **EventSphere**, the Event Feedback Management System built for the Sysslan IT Solutions Full Stack Development Internship.

---

## 1. Starting the Application

1. Open a terminal in the `Event-Feedback-Management` folder.
2. Install dependencies (first time only):
   ```bash
   npm run install:all
   ```
3. Initialize and seed the SQLite database with the 6 sample events:
   ```bash
   npm run seed
   ```
4. Start the server:
   ```bash
   npm start
   ```
5. Open **http://localhost:5000/** in your web browser.

---

## 2. Navigating EventSphere

- **Home (`index.html`):** Overview of EventSphere, live feedback statistics from SQLite, featured events, and quick links.
- **Events (`events.html`):** Browse all available events.
  - Events marked **Sample Event** are seeded demonstration events.
  - Use the search box, category dropdown, and schedule filter (Upcoming / Completed) to find an event.
  - Click **Submit Feedback** on any event card to jump straight to the feedback form with that event preselected, or click **View Reviews** to inspect existing feedback for that event.
- **Feedback (`feedback.html`):** Submit your rating and review.
  1. Enter your **Full Name** and **Email Address** (your email is validated and stored securely, never shown on the public dashboard).
  2. Choose the **Event** you attended.
  3. Click a **1 to 5 Star Rating** and select an optional **Focus Area**.
  4. Write your **Feedback Message** (10–1000 characters) and add **Suggestions for Improvement** (optional, up to 500 characters).
  5. Click **Submit Feedback**. A confirmation banner and toast notification appear, and the form resets automatically.
- **Dashboard (`dashboard.html`):** Explore live feedback analytics.
  - View **Total Feedback**, **Average Rating**, **5-Star Reviews**, and **Total Events** calculated directly from SQLite.
  - Inspect the **Five-Star Rating Distribution** and **Feedback Counts by Event** (click any event name to filter the feedback cards below).
  - Search by keyword, filter by event or star rating, or sort by **Newest first**, **Oldest first**, **Highest rated**, or **Lowest rated**.

---

## 3. Optional Admin Portal

If you configure `ADMIN_USERNAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `JWT_SECRET` in `.env` and run `npm run seed`, an organizer can sign in at **http://localhost:5000/login.html** to create/edit/delete official events and moderate feedback entries in **admin.html**.
