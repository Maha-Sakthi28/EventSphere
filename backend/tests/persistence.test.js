const { describe, it, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.NODE_ENV = 'test';

const { initDb, closeDb } = require('../database/db');
const { seedSampleEvents } = require('../database/seed');
const Event = require('../models/Event');
const Feedback = require('../models/Feedback');

describe('SQLite Persistence Across Server Restarts', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'eventsphere-persist-'));
  const dbPath = path.join(tmpDir, 'persistent.db');

  after(() => {
    closeDb();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('persists events and submitted feedback after closing and reopening the SQLite file', () => {
    // Boot #1: initialize, seed sample events (0 fake feedback), submit 1 real feedback entry
    const db1 = initDb(dbPath);
    seedSampleEvents(db1);
    const eventsBefore = Event.listEvents();
    assert.equal(eventsBefore.length, 6);
    assert.equal(Feedback.listFeedback().total, 0);

    const saved = Feedback.createFeedback({
      name: 'Kavya Nair',
      email: 'kavya@example.com',
      event_id: eventsBefore[0].id,
      rating: 5,
      category: 'Organization',
      message: 'Smooth registration and strong hands-on guidance.',
      suggestions: 'Share slide deck beforehand.',
    });
    assert.ok(saved.id > 0);

    // Simulate full server shutdown
    closeDb();
    assert.equal(fs.existsSync(dbPath), true);

    // Boot #2: reopen the same SQLite file and verify data remains intact
    initDb(dbPath);
    const eventsAfter = Event.listEvents();
    assert.equal(eventsAfter.length, 6);

    const feedbackAfter = Feedback.listFeedback();
    assert.equal(feedbackAfter.total, 1);
    assert.equal(feedbackAfter.data[0].name, 'Kavya Nair');
    assert.equal(feedbackAfter.data[0].rating, 5);
    assert.equal(feedbackAfter.data[0].suggestions, 'Share slide deck beforehand.');
    assert.equal(feedbackAfter.data[0].email, undefined);
  });
});
