const { config, validateConfig } = require('./config/env');
const { initDb, closeDb } = require('./database/db');
const { seedSampleEvents } = require('./database/seed');
const app = require('./app');

function start() {
  validateConfig();
  const db = initDb();
  const seeded = seedSampleEvents(db);
  if (seeded.inserted > 0) {
    console.log(`Initialized SQLite with ${seeded.inserted} sample events.`);
  }

  const server = app.listen(config.port, () => {
    console.log(`EventSphere server running in ${config.nodeEnv} mode on http://localhost:${config.port}`);
    console.log(`API:      http://localhost:${config.port}/api`);
    console.log(`Frontend: http://localhost:${config.port}/`);
  });

  const shutdown = (signal) => {
    console.log(`${signal} received. Shutting down gracefully...`);
    server.close(() => {
      closeDb();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  return server;
}

if (require.main === module) {
  try {
    start();
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
}

module.exports = { start };
