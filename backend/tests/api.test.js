const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_secret_key_for_eventsphere_12345';
process.env.FEEDBACK_RATE_LIMIT_MAX = '1000';

const { initDb, closeDb } = require('../database/db');
const { seedSampleEvents } = require('../database/seed');
const Admin = require('../models/Admin');
const app = require('../app');

describe('EventSphere API & SQLite Integration Tests', () => {
  let server;
  let baseUrl;
  let tmpDir;
  let dbPath;
  let seededEvents = [];

  before(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'eventsphere-api-'));
    dbPath = path.join(tmpDir, 'test.db');
    const db = initDb(dbPath);
    seedSampleEvents(db);

    const passwordHash = await Admin.hashPassword('AdminPass123!');
    db.prepare('INSERT INTO admins (username, email, password_hash, role) VALUES (?, ?, ?, ?)').run(
      'testadmin',
      'admin@eventsphere.local',
      passwordHash,
      'admin'
    );

    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}/api`;
        resolve();
      });
    });

    const evRes = await fetch(`${baseUrl}/events`);
    const evJson = await evRes.json();
    seededEvents = evJson.data;
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    closeDb();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('GET /api returns EventSphere welcome payload and security headers', async () => {
    const res = await fetch(`${baseUrl}`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('x-frame-options'), 'DENY');
    assert.equal(res.headers.get('x-powered-by'), null);

    const body = await res.json();
    assert.equal(body.success, true);
    assert.equal(body.product, 'EventSphere');
  });

  it('GET /api/health confirms SQLite connection', async () => {
    const res = await fetch(`${baseUrl}/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'ok');
    assert.equal(body.database, 'connected');
    assert.equal(body.engine, 'sqlite');
  });

  it('GET /api/events returns 6 seeded sample events and supports filtering', async () => {
    assert.equal(seededEvents.length, 6);
    assert.ok(seededEvents.every((ev) => ev.is_sample === true));

    const filteredRes = await fetch(`${baseUrl}/events?category=Workshop`);
    const filtered = await filteredRes.json();
    assert.equal(filteredRes.status, 200);
    assert.ok(filtered.data.length >= 2);
    assert.ok(filtered.data.every((ev) => ev.category === 'Workshop'));

    const badIdRes = await fetch(`${baseUrl}/events/abc`);
    assert.equal(badIdRes.status, 400);

    const missingRes = await fetch(`${baseUrl}/events/99999`);
    assert.equal(missingRes.status, 404);
  });

  it('POST /api/feedback rejects empty, invalid email, bad rating, and unknown event', async () => {
    const emptyRes = await fetch(`${baseUrl}/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(emptyRes.status, 400);
    const emptyJson = await emptyRes.json();
    assert.equal(emptyJson.success, false);
    assert.ok(Array.isArray(emptyJson.details) && emptyJson.details.length >= 4);

    const badEmailRes = await fetch(`${baseUrl}/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Asha Patel',
        email: 'not-an-email',
        event_id: seededEvents[0].id,
        rating: 5,
        message: 'Great session with practical demos.',
      }),
    });
    assert.equal(badEmailRes.status, 400);

    const badRatingRes = await fetch(`${baseUrl}/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Asha Patel',
        email: 'asha@example.com',
        event_id: seededEvents[0].id,
        rating: 6,
        message: 'Great session with practical demos.',
      }),
    });
    assert.equal(badRatingRes.status, 400);

    const missingEventRes = await fetch(`${baseUrl}/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Asha Patel',
        email: 'asha@example.com',
        event_id: 999999,
        rating: 5,
        message: 'Great session with practical demos.',
      }),
    });
    assert.equal(missingEventRes.status, 404);
  });

  it('POST /api/feedback stores feedback, hides emails publicly, and updates GET /api/statistics', async () => {
    const eventA = seededEvents[0];
    const eventB = seededEvents[1];

    const res1 = await fetch(`${baseUrl}/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Priya Sharma',
        email: 'priya@example.com',
        event_id: eventA.id,
        rating: 5,
        category: 'Content',
        message: 'Hands-on SQLite and Express walkthrough was crystal clear.',
        suggestions: 'Add a short Q&A segment at the end.',
      }),
    });
    assert.equal(res1.status, 201);
    const created1 = await res1.json();
    assert.equal(created1.success, true);
    assert.equal(created1.data.email, undefined);
    assert.equal(created1.data.suggestions, 'Add a short Q&A segment at the end.');

    const res2 = await fetch(`${baseUrl}/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Rohan Mehta',
        email: 'rohan@example.com',
        event_id: eventB.id,
        rating: 3,
        category: 'Venue',
        message: 'Good speaker insights, though seating near the back felt crowded.',
      }),
    });
    assert.equal(res2.status, 201);

    // Public feedback list must hide email addresses and support search/filtering/sorting
    const listRes = await fetch(`${baseUrl}/feedback?sort=newest`);
    const listJson = await listRes.json();
    assert.equal(listRes.status, 200);
    assert.equal(listJson.total, 2);
    assert.ok(listJson.data.every((item) => item.email === undefined));

    const filterRatingRes = await fetch(`${baseUrl}/feedback?rating=5`);
    const filterRatingJson = await filterRatingRes.json();
    assert.equal(filterRatingJson.total, 1);
    assert.equal(filterRatingJson.data[0].name, 'Priya Sharma');

    // SQL injection attempt in search is harmlessly treated as literal text
    const sqliRes = await fetch(`${baseUrl}/feedback?search=${encodeURIComponent("' OR 1=1 --")}`);
    const sqliJson = await sqliRes.json();
    assert.equal(sqliRes.status, 200);
    assert.equal(sqliJson.total, 0);

    // Statistics reflect real database values
    const statsRes = await fetch(`${baseUrl}/statistics`);
    const statsJson = await statsRes.json();
    assert.equal(statsRes.status, 200);
    assert.equal(statsJson.data.totalFeedback, 2);
    assert.equal(statsJson.data.averageRating, 4);
    assert.equal(statsJson.data.fiveStarCount, 1);
    assert.equal(statsJson.data.totalEvents, 6);
    assert.equal(statsJson.data.ratingDistribution.length, 5);
    assert.ok(statsJson.data.recentFeedback.every((item) => item.email === undefined));
  });

  it('Protects admin endpoints and allows authenticated admin CRUD + moderation', async () => {
    const unauthRes = await fetch(`${baseUrl}/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Unauthorized Event',
        description: 'Should not be created without a token.',
        date: '2026-12-30',
        category: 'Technical',
        location: 'Hall B',
      }),
    });
    assert.equal(unauthRes.status, 401);

    const loginRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'testadmin', password: 'AdminPass123!' }),
    });
    assert.equal(loginRes.status, 200);
    const { token } = await loginRes.json();
    assert.ok(token);

    // Admin sees email addresses on GET /api/feedback
    const adminFbRes = await fetch(`${baseUrl}/feedback`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const adminFbJson = await adminFbRes.json();
    assert.ok(adminFbJson.data.some((item) => item.email === 'priya@example.com'));

    // Admin creates official event (is_sample = false)
    const createEvRes = await fetch(`${baseUrl}/events`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        name: 'Live Sysslan Demo Day',
        description: 'Official live project presentation and engineering review.',
        date: '2026-12-29',
        category: 'Technical',
        location: 'Sysslan HQ',
      }),
    });
    assert.equal(createEvRes.status, 201);
    const createdEvent = (await createEvRes.json()).data;
    assert.equal(createdEvent.is_sample, false);

    // Clean up created event
    const delEvRes = await fetch(`${baseUrl}/events/${createdEvent.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(delEvRes.status, 200);
  });

  it('Handles malformed JSON and unknown routes cleanly', async () => {
    const badJsonRes = await fetch(`${baseUrl}/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{bad json',
    });
    assert.equal(badJsonRes.status, 400);

    const notFoundRes = await fetch(`${baseUrl}/does-not-exist`);
    assert.equal(notFoundRes.status, 404);
  });
});
