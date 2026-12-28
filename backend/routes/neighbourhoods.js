const express = require('express');
const mongoose = require('mongoose');
const Neighbourhood = require('../models/Neighbourhood');
const Snapshot = require('../models/Snapshot');
const Comment = require('../models/Comment');
const tokenVerify = require('../middleware/tokenVerify');

const router = express.Router();

function round2(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

function parseQueryNumber(raw, defaultValue, min, max, label) {
  if (raw === undefined || raw === null || raw === '') {
    return { value: defaultValue, usedDefault: true };
  }
  const num = Number(raw);
  if (!Number.isFinite(num) || num < min || num > max) {
    return {
      error: `El parámetro ${label} debe ser un número entre ${min} y ${max}.`,
    };
  }
  return { value: num, usedDefault: false };
}

async function getCommentStats(neighbourhoodId) {
  const agg = await Comment.aggregate([
    { $match: { neighbourhood: new mongoose.Types.ObjectId(neighbourhoodId) } },
    {
      $group: {
        _id: null,
        count: { $sum: 1 },
        avgRating: { $avg: '$rating' },
      },
    },
  ]);

  if (!agg.length) {
    return { count: 0, avgRating: null };
  }

  return {
    count: agg[0].count,
    avgRating:
      agg[0].avgRating !== null && agg[0].avgRating !== undefined
        ? round2(agg[0].avgRating)
        : null,
  };
}

router.get('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: 'Identificador de barrio no válido' });
    }

    const neighbourhood = await Neighbourhood.findById(id)
      .populate(
        'city',
        'slug name country center zoom defaultLongTermRentEurM2 latestPeriod'
      )
      .lean();

    if (!neighbourhood) {
      return res.status(404).json({ error: 'Barrio no encontrado' });
    }

    const [snapshots, commentStats] = await Promise.all([
      Snapshot.find({ neighbourhood: id }).sort({ period: 1 }).lean(),
      getCommentStats(id),
    ]);

    res.json({
      data: {
        ...neighbourhood,
        snapshots,
        commentStats,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/snapshots', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: 'Identificador de barrio no válido' });
    }

    const exists = await Neighbourhood.exists({ _id: id });
    if (!exists) {
      return res.status(404).json({ error: 'Barrio no encontrado' });
    }

    const snapshots = await Snapshot.find({ neighbourhood: id })
      .sort({ period: 1 })
      .lean();

    res.json({
      neighbourhoodId: id,
      count: snapshots.length,
      data: snapshots,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/calculator', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: 'Identificador de barrio no válido' });
    }

    const neighbourhood = await Neighbourhood.findById(id)
      .populate('city', 'slug name defaultLongTermRentEurM2')
      .lean();

    if (!neighbourhood) {
      return res.status(404).json({ error: 'Barrio no encontrado' });
    }

    const stats = neighbourhood.latestStats || {};
    const defaultNightly = stats.avgPrice > 0 ? stats.avgPrice : 0;
    const defaultOccupancy =
      stats.avgEstimatedOccupancy > 0 ? stats.avgEstimatedOccupancy : 150;
    const defaultRent =
      neighbourhood.longTermRentEurM2 > 0
        ? neighbourhood.longTermRentEurM2
        : neighbourhood.city?.defaultLongTermRentEurM2 || 15;

    const sqmRes = parseQueryNumber(req.query.sqm, 65, 15, 500, 'sqm');
    const nightlyRes = parseQueryNumber(
      req.query.nightlyPrice,
      defaultNightly,
      1,
      20000,
      'nightlyPrice'
    );
    const occRes = parseQueryNumber(
      req.query.occupancyDays,
      defaultOccupancy,
      0,
      365,
      'occupancyDays'
    );
    const rentRes = parseQueryNumber(
      req.query.rentEurM2,
      defaultRent,
      1,
      200,
      'rentEurM2'
    );
    const expRes = parseQueryNumber(
      req.query.expensesPct,
      25,
      0,
      80,
      'expensesPct'
    );
    const ltExpRes = parseQueryNumber(
      req.query.longTermExpensesPct,
      10,
      0,
      50,
      'longTermExpensesPct'
    );

    const firstError = [sqmRes, nightlyRes, occRes, rentRes, expRes, ltExpRes].find(
      (r) => r.error
    );
    if (firstError) {
      return res.status(400).json({ error: firstError.error });
    }

    const sqm = sqmRes.value;
    const nightlyPrice = nightlyRes.value;
    const occupancyDays = occRes.value;
    const rentEurM2 = rentRes.value;
    const expensesPct = expRes.value;
    const longTermExpensesPct = ltExpRes.value;

    const airbnbGrossAnnual = round2(nightlyPrice * occupancyDays);
    const airbnbExpensesAnnual = round2(airbnbGrossAnnual * (expensesPct / 100));
    const airbnbNetAnnual = round2(airbnbGrossAnnual - airbnbExpensesAnnual);
    const airbnbNetMonthly = round2(airbnbNetAnnual / 12);

    const longTermMonthly = round2(sqm * rentEurM2);
    const longTermGrossAnnual = round2(longTermMonthly * 12);
    const longTermExpensesAnnual = round2(
      longTermGrossAnnual * (longTermExpensesPct / 100)
    );
    const longTermNetAnnual = round2(
      longTermGrossAnnual - longTermExpensesAnnual
    );
    const longTermNetMonthly = round2(longTermNetAnnual / 12);

    const diffAnnual = round2(airbnbNetAnnual - longTermNetAnnual);
    const diffMonthly = round2(airbnbNetMonthly - longTermNetMonthly);
    const diffPct =
      longTermNetAnnual > 0 ? round2((diffAnnual / longTermNetAnnual) * 100) : 0;

    const netPerNight = nightlyPrice * (1 - expensesPct / 100);
    const breakEvenOccupancyDays =
      netPerNight > 0 ? Math.ceil(longTermNetAnnual / netPerNight) : null;

    const betterOption =
      diffAnnual > 0
        ? 'airbnb'
        : diffAnnual < 0
          ? 'alquiler_largo_plazo'
          : 'empate';

    res.json({
      neighbourhood: {
        _id: neighbourhood._id,
        name: neighbourhood.name,
        slug: neighbourhood.slug,
        citySlug: neighbourhood.city?.slug || '',
        cityName: neighbourhood.city?.name || '',
        period: stats.period || '',
      },
      inputs: {
        sqm,
        nightlyPrice,
        occupancyDays,
        rentEurM2,
        expensesPct,
        longTermExpensesPct,
      },
      usedDefaults: {
        sqm: sqmRes.usedDefault,
        nightlyPrice: nightlyRes.usedDefault,
        occupancyDays: occRes.usedDefault,
        rentEurM2: rentRes.usedDefault,
        expensesPct: expRes.usedDefault,
        longTermExpensesPct: ltExpRes.usedDefault,
      },
      results: {
        airbnb: {
          grossAnnual: airbnbGrossAnnual,
          expensesAnnual: airbnbExpensesAnnual,
          netAnnual: airbnbNetAnnual,
          netMonthly: airbnbNetMonthly,
        },
        longTerm: {
          grossMonthly: longTermMonthly,
          grossAnnual: longTermGrossAnnual,
          expensesAnnual: longTermExpensesAnnual,
          netAnnual: longTermNetAnnual,
          netMonthly: longTermNetMonthly,
        },
        comparison: {
          diffAnnual,
          diffMonthly,
          diffPct,
          betterOption,
          breakEvenOccupancyDays,
        },
      },
      note: 'Estimación orientativa antes de impuestos (IRPF) y sujeta a normativa local y licencias turísticas. El alquiler residencial parte de un valor editable de referencia.',
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/comments', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: 'Identificador de barrio no válido' });
    }

    const exists = await Neighbourhood.exists({ _id: id });
    if (!exists) {
      return res.status(404).json({ error: 'Barrio no encontrado' });
    }

    const [comments, stats] = await Promise.all([
      Comment.find({ neighbourhood: id })
        .populate('user', 'username fullname')
        .sort({ createdAt: -1 })
        .lean(),
      getCommentStats(id),
    ]);

    res.json({
      neighbourhoodId: id,
      count: stats.count,
      avgRating: stats.avgRating,
      data: comments,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/comments', tokenVerify, async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: 'Identificador de barrio no válido' });
    }

    const exists = await Neighbourhood.exists({ _id: id });
    if (!exists) {
      return res.status(404).json({ error: 'Barrio no encontrado' });
    }

    const body = req.body || {};
    const text = typeof body.text === 'string' ? body.text.trim() : '';
    if (text.length < 3 || text.length > 1000) {
      return res.status(400).json({
        error: 'El comentario debe tener entre 3 y 1000 caracteres.',
      });
    }

    let rating;
    if (body.rating !== undefined && body.rating !== null && body.rating !== '') {
      if (
        typeof body.rating !== 'number' ||
        !Number.isInteger(body.rating) ||
        body.rating < 1 ||
        body.rating > 5
      ) {
        return res.status(400).json({
          error: 'La valoración debe ser un número entero entre 1 y 5.',
        });
      }
      rating = body.rating;
    }

    const commentData = {
      neighbourhood: id,
      user: req.user.sub,
      text,
    };
    if (rating !== undefined) {
      commentData.rating = rating;
    }

    const created = await Comment.create(commentData);
    await created.populate('user', 'username fullname');

    res.status(201).json({
      message: 'Comentario publicado',
      data: created,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;