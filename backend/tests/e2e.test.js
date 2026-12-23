const { describe, it, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const PROJECT_ROOT = path.resolve(__dirname, '../..');
const FRONTEND_DIR = path.join(PROJECT_ROOT, 'frontend');

describe('Frontend Static Consistency & Live Server Restart E2E', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'eventsphere-e2e-'));
  const tmpDb = path.join(tmpDir, 'e2e.db');
  let activeProc = null;

  after(() => {
    if (activeProc && !activeProc.killed) {
      activeProc.kill();
    }
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('verifies every HTML asset, stylesheet, script, and internal page link exists', () => {
    const htmlFiles = fs.readdirSync(FRONTEND_DIR).filter((f) => f.endsWith('.html'));
    assert.ok(htmlFiles.includes('index.html'));
    assert.ok(htmlFiles.includes('events.html'));
    assert.ok(htmlFiles.includes('feedback.html'));
    assert.ok(htmlFiles.includes('dashboard.html'));

    for (const file of htmlFiles) {
      const html = fs.readFileSync(path.join(FRONTEND_DIR, file), 'utf8');
      const refs = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map((m) => m[1]);
      for (const ref of refs) {
        if (ref.startsWith('http') || ref.startsWith('#')) continue;
        const cleanRef = ref.split('?')[0];
        assert.ok(
          fs.existsSync(path.join(FRONTEND_DIR, cleanRef)),
          `Missing target "${cleanRef}" referenced in ${file}`
        );
      }
    }
  });

  function startLiveServer(port) {
    return new Promise((resolve, reject) => {
      const proc = spawn(process.execPath, [path.join(PROJECT_ROOT, 'backend', 'server.js')], {
        env: { ...process.env, PORT: String(port), SQLITE_DB_PATH: tmpDb },
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      activeProc = proc;
      let logs = '';
      const timer = setTimeout(() => {
        proc.kill();
        reject(new Error(`Server start timeout:\n${logs}`));
      }, 10000);

      proc.stdout.on('data', (chunk) => {
        logs += chunk.toString();
        if (logs.includes('EventSphere server running')) {
          clearTimeout(timer);
          resolve(proc);
        }
      });
      proc.stderr.on('data', (chunk) => {
        logs += chunk.toString();
      });
    });
  }

  it('serves all pages, saves feedback, and retains data after server process restart', async () => {
    const port = 5058;
    const base = `http://127.0.0.1:${port}`;

    // Boot #1
    let proc = await startLiveServer(port);
    try {
      for (const page of ['/', '/events.html', '/feedback.html', '/dashboard.html', '/login.html', '/admin.html']) {
        const res = await fetch(`${base}${page}`);
        assert.equal(res.status, 200, `Expected 200 for ${page}`);
      }

      const evRes = await fetch(`${base}/api/events`);
      const evJson = await evRes.json();
      assert.equal(evJson.count, 6);

      const postRes = await fetch(`${base}/api/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'E2E Verifier',
          email: 'e2e@example.com',
          event_id: evJson.data[0].id,
          rating: 5,
          message: 'End-to-end live server submission verified.',
          suggestions: 'Keep running automated tests!',
        }),
      });
      assert.equal(postRes.status, 201);
    } finally {
      proc.kill();
      await new Promise((r) => setTimeout(r, 400));
    }

    // Boot #2 against same SQLite file
    proc = await startLiveServer(port);
    try {
      const fbRes = await fetch(`${base}/api/feedback`);
      const fbJson = await fbRes.json();
      assert.equal(fbJson.total, 1);
      assert.equal(fbJson.data[0].name, 'E2E Verifier');
      assert.equal(fbJson.data[0].email, undefined);

      const statsRes = await fetch(`${base}/api/statistics`);
      const statsJson = await statsRes.json();
      assert.equal(statsJson.data.totalFeedback, 1);
      assert.equal(statsJson.data.averageRating, 5);
    } finally {
      proc.kill();
      await new Promise((r) => setTimeout(r, 400));
    }
  });
});
