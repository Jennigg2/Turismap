const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const debug = require('debug')('turismap:app');

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

app.use((req, res, next) => {
  debug(`${req.method} ${req.originalUrl}`);
  next();
});

app.get('/', (req, res) => {
  res.json({
    message: 'API de TurisMap en marcha',
    health: '/health',
  });
});

app.get('/health', (req, res) => {
  const dbConnected = mongoose.connection.readyState === 1;

  if (!dbConnected) {
    return res.status(503).json({
      status: 'error',
      service: 'turismap-api',
      database: 'disconnected',
    });
  }

  res.status(200).json({
    status: 'ok',
    service: 'turismap-api',
    database: 'connected',
  });
});


app.use((req, res) => {
  res.status(404).json({
    error: `Ruta no encontrada: ${req.method} ${req.originalUrl}`,
  });
});

app.use((err, req, res, next) => {
  debug('Error:', err.message);
  const status = err.status || 500;
  const message =
    process.env.NODE_ENV === 'production' && status === 500
      ? 'Error interno del servidor'
      : err.message;

  res.status(status).json({ error: message });
});

module.exports = app;