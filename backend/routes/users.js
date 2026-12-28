const express = require('express');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const User = require('../models/User');
const tokenVerify = require('../middleware/tokenVerify');
const mongoose = require('mongoose');
const Neighbourhood = require('../models/Neighbourhood');

const router = express.Router();

const USERNAME_REGEX = /^[a-z0-9_]{3,30}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TOKEN_EXPIRES_IN = 3600; 

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, 
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Demasiados intentos. Espera unos minutos antes de volver a probar.',
  },
});

function validateRegister(req, res, next) {
  const body = req.body || {};
  const username =
    typeof body.username === 'string' ? body.username.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const email =
    typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const hasFullname = body.fullname !== undefined && body.fullname !== null;
  const fullname = hasFullname
    ? typeof body.fullname === 'string'
      ? body.fullname.trim()
      : null
    : undefined;

  if (!USERNAME_REGEX.test(username)) {
    return res.status(400).json({
      error:
        'El nombre de usuario debe tener entre 3 y 30 caracteres (solo letras minúsculas, números y guión bajo).',
    });
  }

  if (password.length < 8) {
    return res.status(400).json({
      error: 'La contraseña debe tener al menos 8 caracteres.',
    });
  }

  if (Buffer.byteLength(password, 'utf8') > 72) {
    return res.status(400).json({
      error: 'La contraseña no puede superar los 72 bytes.',
    });
  }

  if (!EMAIL_REGEX.test(email) || email.length > 254) {
    return res.status(400).json({
      error: 'Introduce un correo electrónico válido.',
    });
  }

  if (fullname === null || (fullname && fullname.length > 100)) {
    return res.status(400).json({
      error: 'El nombre completo debe ser texto de hasta 100 caracteres.',
    });
  }

  req.validatedUser = { username, password, email };
  if (fullname !== undefined) {
    req.validatedUser.fullname = fullname;
  }

  next();
}

function validateSignin(req, res, next) {
  const body = req.body || {};
  const username =
    typeof body.username === 'string' ? body.username.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (!username || !password) {
    return res.status(400).json({
      error: 'Debes indicar username y password.',
    });
  }

  req.credentials = { username, password };
  next();
}
router.post('/', authLimiter, validateRegister, (req, res, next) => {
  User.create(req.validatedUser)
    .then((user) =>
      res.status(201).json({
        message: 'Usuario registrado',
        data: user,
      })
    )
    .catch(next);
});

router.post(
  '/signin',
  authLimiter,
  validateSignin,
  (req, res, next) => {
    const { username, password } = req.credentials;

    User.findOne({ username })
      .select('+password')
      .then(async (user) => {
        if (!user || !(await user.comparePassword(password))) {
          return res.status(401).json({ message: 'Credenciales incorrectas' });
        }
        req.authenticatedUser = user;
        next();
      })
      .catch(next);
  },
  (req, res, next) => {
    const secret = process.env.TOKEN_SECRET;
    if (!secret) {
      return next(new Error('Falta la variable de entorno TOKEN_SECRET'));
    }

    const user = req.authenticatedUser;

    jwt.sign(
      { username: user.username },
      secret,
      {
        subject: user.id,
        algorithm: 'HS256',
        expiresIn: TOKEN_EXPIRES_IN,
      },
      (err, token) => {
        if (err) return next(err);

        res.set('Cache-Control', 'no-store').json({
          token,
          tokenType: 'Bearer',
          expiresIn: TOKEN_EXPIRES_IN,
          user: user.toJSON(),
        });
      }
    );
  }
);

router.get('/secure', tokenVerify, async (req, res, next) => {
  try {
    const user = await User.findById(req.user.sub);
    if (!user) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }
    res.json({ data: user });
  } catch (err) {
    next(err);
  }
});

router.get('/favorites', tokenVerify, async (req, res, next) => {
  try {
    const user = await User.findById(req.user.sub)
      .populate({
        path: 'favorites',
        select: '-geometry',
        populate: {
          path: 'city',
          select: 'slug name latestPeriod',
        },
      })
      .lean();

    if (!user) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    const favorites = (user.favorites || []).filter(Boolean);
    res.json({ count: favorites.length, data: favorites });
  } catch (err) {
    next(err);
  }
});

router.post('/favorites/:neighbourhoodId', tokenVerify, async (req, res, next) => {
  try {
    const { neighbourhoodId } = req.params;
    if (!mongoose.isValidObjectId(neighbourhoodId)) {
      return res.status(400).json({ error: 'Identificador de barrio no válido' });
    }

    const exists = await Neighbourhood.exists({ _id: neighbourhoodId });
    if (!exists) {
      return res.status(404).json({ error: 'Barrio no encontrado' });
    }

    const user = await User.findByIdAndUpdate(
      req.user.sub,
      { $addToSet: { favorites: neighbourhoodId } },
      { returnDocument: 'after' }
    );

    if (!user) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    res.json({
      message: 'Barrio añadido a favoritos',
      favorites: user.favorites,
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/favorites/:neighbourhoodId', tokenVerify, async (req, res, next) => {
  try {
    const { neighbourhoodId } = req.params;
    if (!mongoose.isValidObjectId(neighbourhoodId)) {
      return res.status(400).json({ error: 'Identificador de barrio no válido' });
    }

    const user = await User.findByIdAndUpdate(
      req.user.sub,
      { $pull: { favorites: neighbourhoodId } },
      { returnDocument: 'after' }
    );

    if (!user) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    res.json({
      message: 'Barrio eliminado de favoritos',
      favorites: user.favorites,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;