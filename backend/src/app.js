/**
 * app.js
 * ------
 * Express application: middleware, routes, error handling.
 * Kept separate from server.js so the app can be imported by tests.
 */
require('dotenv').config();

const express = require('express');
const cors = require('cors');
const morgan = require('morgan');

const routes = require('./routes');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();

// The React dev server runs on a different port, so CORS is required.
app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN ? process.env.CLIENT_ORIGIN.split(',') : true,
    credentials: true,
  })
);
app.use(express.json());
app.use(morgan('dev'));

app.get('/', (req, res) =>
  res.json({ name: 'XAI Sprint Risk API', version: '1.0.0', docs: 'All endpoints live under /api' })
);

app.use('/api', routes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
