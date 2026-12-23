const path = require('path');
const express = require('express');
const cors = require('cors');
const { config } = require('./config/env');
const routes = require('./routes');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);

// HTTP security headers
app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  });
  next();
});

// CORS: allow configured browser origins
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || config.corsOrigins.includes(origin)) return callback(null, true);
      return callback(null, false);
    },
  })
);

app.use(express.json({ limit: '50kb' }));

// REST API routes
app.use('/api', routes);
app.use('/api', notFound);

// Serve static frontend files
const frontendDir = path.resolve(__dirname, '../frontend');
app.use(express.static(frontendDir));

app.use(errorHandler);

module.exports = app;
