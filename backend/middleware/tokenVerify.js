const jwt = require('jsonwebtoken');

function unauthorized(res) {
  return res
    .status(401)
    .set('WWW-Authenticate', 'Bearer')
    .json({ error: 'Token ausente o no válido' });
}

function tokenVerify(req, res, next) {
  const secret = process.env.TOKEN_SECRET;
  if (!secret) {
    return next(new Error('Falta la variable de entorno TOKEN_SECRET'));
  }

  const authHeader = req.get('authorization') || '';
  const match = /^Bearer ([^\s]+)$/i.exec(authHeader);
  if (!match) {
    return unauthorized(res);
  }

  const token = match[1];

  jwt.verify(token, secret, { algorithms: ['HS256'] }, (err, payload) => {
    if (err) {
      return unauthorized(res);
    }

    //Comprobar que el payload trae los campos esperados
    if (
      !payload ||
      typeof payload.sub !== 'string' ||
      !payload.sub ||
      typeof payload.username !== 'string' ||
      !payload.username ||
      typeof payload.exp !== 'number'
    ) {
      return unauthorized(res);
    }

    req.user = payload;
    next();
  });
}

module.exports = tokenVerify;