const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const debug = require('debug')('turismap:app');

const usersRouter = require('./routes/users');
const citiesRouter = require('./routes/cities');
const neighbourhoodsRouter = require('./routes/neighbourhoods');
const commentsRouter = require('./routes/comments');

const app = express();

if (process.env.NODE_ENV === 'production'){
    app.set('trust proxy', 1);
}

const allowedOrigins = (process.env.FRONTEND_URL || '')
  .split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || !allowedOrigins.length) {
        return callback(null, true);
      }
      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
  })
);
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

app.use('/api/users', usersRouter);
app.use('/api/cities', citiesRouter);
app.use('/api/neighbourhoods', neighbourhoodsRouter);
app.use('/api/comments', commentsRouter);

app.use((req, res) => {
  res.status(404).json({
    error: `Ruta no encontrada: ${req.method} ${req.originalUrl}`,
  });
});

app.use((err, req, res, next) => {
  debug('Error:', err.message);

  if(err instanceof SyntaxError && err.status === 400 && 'body' in err){
    return res.status(400).json({error: 'El JSON enviado no es válido' });
  }
  if(err.code ===11000){
    const field = Object.keys(err.keyPattern || {})[0] || 'campo';
    const label = 
        field === 'username' ? 'nombre de usuario' : field === 'email' ? 'correo electronico' : field;
    return res.status(409).json({
        error: 'Ya existe una cuenta con ese ${label}',
    });
  }
  if(err.name === 'ValidationError' || err.name === 'CastError'){
    return res.status(400).json({ error: err.message });
  }
  
  const status = err.status || 500;
  const message =
    process.env.NODE_ENV === 'production' && status === 500
      ? 'Error interno del servidor'
      : err.message;

  res.status(status).json({ error: message });
});

module.exports = app;