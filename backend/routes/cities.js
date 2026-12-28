const express = require('express');
const City = require('../models/City');
const Neighbourhood = require('../models/Neighbourhood');
const Host = require('../models/Host');

const router = express.Router();

const ALLOWED_NEIGH_SORTS = {
  turistificationIndex: 'latestStats.turistificationIndex',
  totalListings: 'latestStats.totalListings',
  densityPerKm2: 'latestStats.densityPerKm2',
  avgPrice: 'latestStats.avgPrice',
  entireHomePct: 'latestStats.entireHomePct',
  multiHostPct: 'latestStats.multiHostPct',
  name: 'name',
};

function escapeRegex(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

router.get('/', async (req, res, next) => {
  try {
    const cities = await City.find().sort({ name: 1 }).lean();
    res.json({ count: cities.length, data: cities });
  } catch (err) {
    next(err);
  }
});

router.get('/compare', async (req, res, next) => {
  try {
    const rawSlugs =
      typeof req.query.slugs === 'string' ? req.query.slugs : '';
    const slugs = rawSlugs
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    const filter = slugs.length ? { slug: { $in: slugs } } : {};
    const cities = await City.find(filter).sort({ name: 1 }).lean();

    if (!cities.length) {
      return res.status(404).json({
        error: 'No se encontraron ciudades para comparar',
      });
    }

    const comparison = await Promise.all(
      cities.map(async (city) => {
        const topNeighbourhoods = await Neighbourhood.find({ city: city._id })
          .select('name slug district areaKm2 latestStats')
          .sort({ 'latestStats.turistificationIndex': -1 })
          .limit(3)
          .lean();

        return {
          _id: city._id,
          slug: city.slug,
          name: city.name,
          country: city.country,
          center: city.center,
          latestPeriod: city.latestPeriod,
          defaultLongTermRentEurM2: city.defaultLongTermRentEurM2,
          summary: city.summary,
          topNeighbourhoods,
        };
      })
    );

    res.json({ count: comparison.length, data: comparison });
  } catch (err) {
    next(err);
  }
});

router.get('/:slug', async (req, res, next) => {
  try {
    const slug = req.params.slug.trim().toLowerCase();
    const city = await City.findOne({ slug }).lean();

    if (!city) {
      return res.status(404).json({ error: 'Ciudad no encontrada' });
    }

    res.json({ data: city });
  } catch (err) {
    next(err);
  }
});

router.get('/:slug/geojson', async (req, res, next) => {
  try {
    const slug = req.params.slug.trim().toLowerCase();
    const city = await City.findOne({ slug }).lean();

    if (!city) {
      return res.status(404).json({ error: 'Ciudad no encontrada' });
    }

    const neighbourhoods = await Neighbourhood.find({ city: city._id }).lean();

    const features = neighbourhoods.map((n) => {
      const stats = n.latestStats || {};
      return {
        type: 'Feature',
        id: String(n._id),
        geometry: n.geometry,
        properties: {
          _id: String(n._id),
          name: n.name,
          slug: n.slug,
          district: n.district || '',
          areaKm2: n.areaKm2 || 0,
          longTermRentEurM2:
            n.longTermRentEurM2 ?? city.defaultLongTermRentEurM2,
          citySlug: city.slug,
          cityName: city.name,
          period: stats.period || city.latestPeriod || '',
          totalListings: stats.totalListings || 0,
          densityPerKm2: stats.densityPerKm2 || 0,
          entireHomeCount: stats.entireHomeCount || 0,
          privateRoomCount: stats.privateRoomCount || 0,
          sharedRoomCount: stats.sharedRoomCount || 0,
          hotelRoomCount: stats.hotelRoomCount || 0,
          entireHomePct: stats.entireHomePct || 0,
          multiHostPct: stats.multiHostPct || 0,
          avgPrice: stats.avgPrice || 0,
          avgEstimatedOccupancy: stats.avgEstimatedOccupancy || 0,
          turistificationIndex: stats.turistificationIndex || 0,
        },
      };
    });

    res.json({
      type: 'FeatureCollection',
      city: {
        _id: city._id,
        slug: city.slug,
        name: city.name,
        center: city.center,
        zoom: city.zoom,
        latestPeriod: city.latestPeriod,
        defaultLongTermRentEurM2: city.defaultLongTermRentEurM2,
        summary: city.summary,
      },
      features,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:slug/neighbourhoods', async (req, res, next) => {
  try {
    const slug = req.params.slug.trim().toLowerCase();
    const city = await City.findOne({ slug }).lean();

    if (!city) {
      return res.status(404).json({ error: 'Ciudad no encontrada' });
    }

    const filter = { city: city._id };
    const search =
      typeof req.query.search === 'string' ? req.query.search.trim() : '';
    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ name: regex }, { district: regex }];
    }

    const sortKey =
      typeof req.query.sort === 'string' && ALLOWED_NEIGH_SORTS[req.query.sort]
        ? req.query.sort
        : 'turistificationIndex';
    const orderParam =
      typeof req.query.order === 'string'
        ? req.query.order.toLowerCase()
        : sortKey === 'name'
          ? 'asc'
          : 'desc';
    const sortDir = orderParam === 'asc' ? 1 : -1;

    const neighbourhoods = await Neighbourhood.find(filter)
      .select('-geometry')
      .sort({ [ALLOWED_NEIGH_SORTS[sortKey]]: sortDir, name: 1 })
      .lean();

    res.json({
      city: {
        _id: city._id,
        slug: city.slug,
        name: city.name,
        latestPeriod: city.latestPeriod,
      },
      count: neighbourhoods.length,
      data: neighbourhoods,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:slug/hosts', async (req, res, next) => {
  try {
    const slug = req.params.slug.trim().toLowerCase();
    const city = await City.findOne({ slug }).lean();

    if (!city) {
      return res.status(404).json({ error: 'Ciudad no encontrada' });
    }

    const filter = { city: city._id };

    const typeParam =
      typeof req.query.type === 'string'
        ? req.query.type.trim().toLowerCase()
        : '';
    if (typeParam) {
      if (typeParam !== 'particular' && typeParam !== 'empresa') {
        return res.status(400).json({
          error: 'El filtro type debe ser "particular" o "empresa".',
        });
      }
      filter.hostType = typeParam;
    }

    const search =
      typeof req.query.search === 'string' ? req.query.search.trim() : '';
    if (search) {
      filter.name = new RegExp(escapeRegex(search), 'i');
    }

    const rawLimit = Number.parseInt(req.query.limit, 10);
    const limit = Number.isFinite(rawLimit)
      ? Math.min(100, Math.max(1, rawLimit))
      : 20;

    const rawPage = Number.parseInt(req.query.page, 10);
    const page = Number.isFinite(rawPage) ? Math.max(1, rawPage) : 1;
    const skip = (page - 1) * limit;

    const [hosts, total, breakdown] = await Promise.all([
      Host.find(filter)
        .sort({ totalListings: -1, name: 1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Host.countDocuments(filter),
      Host.aggregate([
        { $match: { city: city._id } },
        {
          $group: {
            _id: '$hostType',
            count: { $sum: 1 },
            listings: { $sum: '$totalListings' },
          },
        },
      ]),
    ]);

    let topParticularCount = 0;
    let topCorporateCount = 0;
    let topParticularListings = 0;
    let topCorporateListings = 0;

    for (const row of breakdown) {
      if (row._id === 'particular') {
        topParticularCount = row.count;
        topParticularListings = row.listings;
      } else if (row._id === 'empresa') {
        topCorporateCount = row.count;
        topCorporateListings = row.listings;
      }
    }

    res.json({
      city: {
        _id: city._id,
        slug: city.slug,
        name: city.name,
        latestPeriod: city.latestPeriod,
      },
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
      stats: {
        totalHostsInCity: city.summary?.totalHosts || 0,
        corporateHostsPctInCity: city.summary?.corporateHostsPct || 0,
        topTotal: topParticularCount + topCorporateCount,
        topParticularCount,
        topCorporateCount,
        topParticularListings,
        topCorporateListings,
      },
      data: hosts,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;