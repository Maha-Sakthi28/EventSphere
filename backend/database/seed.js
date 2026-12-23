/**
 * Database seed script for EventSphere.
 *
 *   npm run seed        -> initializes SQLite schema and seeds 6 sample events if none exist
 *   npm run seed:reset  -> clears events & feedback and re-seeds the 6 sample events
 *
 * Note: Intentionally does NOT seed fake user feedback so that all feedback entries
 * shown in the dashboard come strictly from real user submissions.
 */
const bcrypt = require('bcryptjs');
const { config } = require('../config/env');
const { initDb, getDb, closeDb } = require('./db');

const daysFromNow = (days) => new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

const SAMPLE_EVENTS = [
  {
    name: 'Full Stack Web Development Bootcamp',
    description:
      'A hands-on engineering workshop covering responsive HTML5/CSS3, RESTful Express APIs, and persistent SQLite databases end to end.',
    date: daysFromNow(-18),
    category: 'Workshop',
    location: 'Seminar Hall A, Sysslan Tech Campus',
    is_sample: 1,
  },
  {
    name: 'Cloud Architecture & DevOps Summit 2026',
    description:
      'Industry architects share practical insights on containerization, CI/CD pipelines, observability, and resilient cloud deployments.',
    date: daysFromNow(-7),
    category: 'Seminar',
    location: 'Main Auditorium, Innovation Block',
    is_sample: 1,
  },
  {
    name: 'National Innovation Hackathon: Build for Impact',
    description:
      'A 24-hour collaborative product sprint where cross-functional teams prototype civic and enterprise software solutions for live jury review.',
    date: daysFromNow(10),
    category: 'Technical',
    location: 'Innovation Lab, Block C',
    is_sample: 1,
  },
  {
    name: 'Annual Tech & Cultural Confluence 2026',
    description:
      'A vibrant showcase blending lightning tech talks, design exhibitions, music, and student stage performances.',
    date: daysFromNow(22),
    category: 'Cultural',
    location: 'Open Air Amphitheatre',
    is_sample: 1,
  },
  {
    name: 'Inter-Department Annual Sports Meet',
    description:
      'Track athletics, cricket, badminton, and relay championships celebrating teamwork, fitness, and sportsmanship.',
    date: daysFromNow(35),
    category: 'Sports',
    location: 'Central Sports Complex',
    is_sample: 1,
  },
  {
    name: 'UI/UX Design Systems & Accessibility Clinic',
    description:
      'Interactive portfolio and product critique covering SaaS design tokens, WCAG contrast standards, and responsive component patterns.',
    date: daysFromNow(-30),
    category: 'Workshop',
    location: 'Design Studio 204',
    is_sample: 1,
  },
];

/** Inserts sample events only if the events table is currently empty. */
function seedSampleEvents(db = getDb()) {
  const row = db.prepare('SELECT COUNT(*) AS count FROM events').get();
  if (row.count > 0) {
    return { inserted: 0, total: row.count };
  }

  const insert = db.prepare(`
    INSERT INTO events (name, description, date, category, location, is_sample)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  db.exec('BEGIN');
  try {
    for (const ev of SAMPLE_EVENTS) {
      insert.run(ev.name, ev.description, ev.date, ev.category, ev.location, ev.is_sample);
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return { inserted: SAMPLE_EVENTS.length, total: SAMPLE_EVENTS.length };
}

/** Seeds an admin user only when ADMIN_USERNAME, ADMIN_EMAIL and ADMIN_PASSWORD are provided via environment variables. */
async function seedAdminFromEnv(db = getDb()) {
  const { username, email, password } = config.admin;
  if (!username || !email || !password) {
    return { created: false, reason: 'Admin credentials not configured in .env (skipped).' };
  }
  if (password.length < 8) {
    throw new Error('ADMIN_PASSWORD must be at least 8 characters.');
  }

  const normalizedUser = username.trim().toLowerCase();
  const normalizedEmail = email.trim().toLowerCase();
  const existing = db.prepare('SELECT id, username FROM admins WHERE username = ? OR email = ?').get(normalizedUser, normalizedEmail);
  if (existing) {
    return { created: false, reason: `Admin "${existing.username}" already exists (skipped).` };
  }

  const hash = await bcrypt.hash(password, 12);
  db.prepare('INSERT INTO admins (username, email, password_hash, role) VALUES (?, ?, ?, ?)').run(
    normalizedUser,
    normalizedEmail,
    hash,
    'admin'
  );
  return { created: true, username: normalizedUser };
}

async function runCliSeed({ reset = false } = {}) {
  const db = initDb();
  if (reset) {
    db.exec('DELETE FROM feedback; DELETE FROM events;');
    console.log('Cleared existing events and feedback.');
  }
  const eventsResult = seedSampleEvents(db);
  if (eventsResult.inserted > 0) {
    console.log(`Inserted ${eventsResult.inserted} sample events into SQLite.`);
  } else {
    console.log(`${eventsResult.total} event(s) already exist — sample events skipped.`);
  }

  const adminResult = await seedAdminFromEnv(db);
  if (adminResult.created) {
    console.log(`Created admin "${adminResult.username}".`);
  } else {
    console.log(adminResult.reason);
  }
  console.log('SQLite seed complete.');
}

if (require.main === module) {
  const reset = process.argv.slice(2).includes('--reset');
  runCliSeed({ reset })
    .catch((err) => {
      console.error('Seed failed:', err.message);
      process.exitCode = 1;
    })
    .finally(() => closeDb());
}

module.exports = { SAMPLE_EVENTS, seedSampleEvents, seedAdminFromEnv, runCliSeed };
