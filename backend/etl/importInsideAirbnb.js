const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const mongoose = require('mongoose');
const { parse } = require('csv-parse');

const citiesConfig = require('./citiesConfig');
const City = require('../models/City');
const Neighbourhood = require('../models/Neighbourhood');
const Snapshot = require('../models/Snapshot');
const Host = require('../models/Host');

const RAW_DIR = path.join(__dirname, 'raw');
const TOP_HOSTS_LIMIT = 100;
const DENSITY_REF_MAX = 1500; 
const MULTI_HOST_THRESHOLD = 2; 
const CORPORATE_HOST_THRESHOLD = 3; 

function round2(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

function normalizeKey(text) {
  return String(text || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function slugify(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function parsePrice(rawPrice) {
  if (rawPrice === null || rawPrice === undefined || rawPrice === '') {
    return null;
  }
  const cleaned = String(rawPrice).replace(/[$,€\s]/g, '');
  const value = Number.parseFloat(cleaned);
  if (!Number.isFinite(value) || value <= 0 || value > 20000) {
    return null;
  }
  return value;
}

function calculateMedian(values) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? round2((sorted[mid - 1] + sorted[mid]) / 2)
    : round2(sorted[mid]);
}

function toRad(deg) {
  return (deg * Math.PI) / 180;
}

function ringAreaKm2(ring) {
  if (!Array.isArray(ring) || ring.length < 3) return 0;
  const R = 6371.0088;
  let sum = 0;
  for (let i = 0; i < ring.length; i++) {
    const [lon1, lat1] = ring[i];
    const [lon2, lat2] = ring[(i + 1) % ring.length];
    if (
      !Number.isFinite(lon1) ||
      !Number.isFinite(lat1) ||
      !Number.isFinite(lon2) ||
      !Number.isFinite(lat2)
    ) {
      continue;
    }
    sum +=
      toRad(lon2 - lon1) * (2 + Math.sin(toRad(lat1)) + Math.sin(toRad(lat2)));
  }
  return Math.abs((sum * R * R) / 2);
}

function calculateGeometryAreaKm2(geometry) {
  if (!geometry || !geometry.coordinates) return 0.01;
  let total = 0;

  if (geometry.type === 'Polygon') {
    const [outer, ...holes] = geometry.coordinates;
    total = ringAreaKm2(outer);
    for (const hole of holes) {
      total -= ringAreaKm2(hole);
    }
  } else if (geometry.type === 'MultiPolygon') {
    for (const polygon of geometry.coordinates) {
      const [outer, ...holes] = polygon;
      let polyArea = ringAreaKm2(outer);
      for (const hole of holes) {
        polyArea -= ringAreaKm2(hole);
      }
      total += Math.max(0, polyArea);
    }
  }

  return round2(Math.max(0.01, total));
}

function calculateTuristificationIndex(densityPerKm2, entireHomePct, multiHostPct) {
  const densityScore = Math.min(
    100,
    (Math.log1p(Math.max(0, densityPerKm2)) / Math.log1p(DENSITY_REF_MAX)) * 100
  );
  const raw = 0.4 * densityScore + 0.3 * entireHomePct + 0.3 * multiHostPct;
  return round2(Math.min(100, Math.max(0, raw)));
}

function quarterFromMonth(month) {
  return Math.ceil(month / 3);
}

function dateFromPeriod(period) {
  const [yearStr, qStr] = period.split('-Q');
  const year = Number(yearStr);
  const q = Number(qStr);
  const midMonth = String(q * 3).padStart(2, '0');
  return new Date(`${year}-${midMonth}-15T00:00:00.000Z`);
}

function parsePeriodFromFilename(filename) {

  const quarterMatch = filename.match(/(\d{4})[-_]?Q([1-4])/i);
  if (quarterMatch) {
    const period = `${quarterMatch[1]}-Q${quarterMatch[2]}`;
    return { period, snapshotDate: dateFromPeriod(period) };
  }

  const dateMatch = filename.match(/(\d{4})[-_](\d{2})(?:[-_](\d{2}))?/);
  if (dateMatch) {
    const year = Number(dateMatch[1]);
    const month = Number(dateMatch[2]);
    const day = Number(dateMatch[3] || 15);
    if (month >= 1 && month <= 12) {
      const q = quarterFromMonth(month);
      const period = `${year}-Q${q}`;
      const snapshotDate = new Date(
        `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}T00:00:00.000Z`
      );
      return { period, snapshotDate };
    }
  }

  return null;
}

function discoverListingFiles(cityDir) {
  const entries = fs.readdirSync(cityDir);
  return entries
    .filter((name) => /^listings.*\.(csv|csv\.gz)$/i.test(name))
    .map((filename) => ({
      filename,
      fullPath: path.join(cityDir, filename),
      detected: parsePeriodFromFilename(filename),
    }))
    .sort((a, b) => a.filename.localeCompare(b.filename));
}

function loadGeoJsonNeighbourhoods(geoJsonPath) {
  const raw = JSON.parse(fs.readFileSync(geoJsonPath, 'utf8'));
  const features = Array.isArray(raw.features) ? raw.features : [];
  const neighbourhoods = [];

  for (const feature of features) {
    const geom = feature && feature.geometry;
    if (!geom || (geom.type !== 'Polygon' && geom.type !== 'MultiPolygon')) {
      continue;
    }

    const props = feature.properties || {};
    const name = String(props.neighbourhood || props.name || '').trim();
    if (!name) continue;

    const district = String(props.neighbourhood_group || '').trim();
    neighbourhoods.push({
      name,
      key: normalizeKey(name),
      slug: slugify(name) || `barrio-${neighbourhoods.length + 1}`,
      district,
      areaKm2: calculateGeometryAreaKm2(geom),
      geometry: {
        type: geom.type,
        coordinates: geom.coordinates,
      },
    });
  }

  return neighbourhoods;
}

async function parseListingsFile(filePath, neighbourhoodByKey) {
  const rawStream = fs.createReadStream(filePath);
  const inputStream = filePath.toLowerCase().endsWith('.gz')
    ? rawStream.pipe(zlib.createGunzip())
    : rawStream;

  const parser = inputStream.pipe(
    parse({
      columns: true,
      skip_empty_lines: true,
      bom: true,
      relax_quotes: true,
      relax_column_count: true,
    })
  );

  const listings = [];
  let skippedNoMatch = 0;
  let maxLastReview = null;

  for await (const row of parser) {
    const rawName = String(
      row.neighbourhood_cleansed || row.neighbourhood || ''
    ).trim();
    const key = normalizeKey(rawName);
    const neighbourhood = neighbourhoodByKey.get(key);

    if (!neighbourhood) {
      skippedNoMatch++;
      continue;
    }

    const hostId = String(row.host_id || '').trim();
    const hostName =
      String(row.host_name || '').trim().slice(0, 150) || 'Anfitrión sin nombre';
    const roomType = String(row.room_type || '').trim();
    const price = parsePrice(row.price);

    let estimatedOccupancy = null;
    const estOccRaw = Number.parseFloat(row.estimated_occupancy_l365d);
    if (Number.isFinite(estOccRaw) && estOccRaw >= 0) {
      estimatedOccupancy = Math.min(365, estOccRaw);
    } else {
      const reviewsLtm = Number.parseFloat(row.number_of_reviews_ltm);
      if (Number.isFinite(reviewsLtm) && reviewsLtm >= 0) {
        estimatedOccupancy = Math.min(255, reviewsLtm * 6);
      }
    }

    const isSuperhostRaw = String(row.host_is_superhost || '')
      .trim()
      .toLowerCase();
    const isSuperhost = isSuperhostRaw === 't' || isSuperhostRaw === 'true';

    const lastReviewStr = String(row.last_review || '').trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(lastReviewStr)) {
      if (!maxLastReview || lastReviewStr > maxLastReview) {
        maxLastReview = lastReviewStr;
      }
    }

    listings.push({
      neighbourhoodKey: key,
      neighbourhoodName: neighbourhood.name,
      hostId,
      hostName,
      roomType,
      price,
      estimatedOccupancy,
      isSuperhost,
    });
  }

  return { listings, skippedNoMatch, maxLastReview };
}

function aggregatePeriod(listings, neighbourhoods, period, snapshotDate) {
  //Conteo real de anuncios por anfitrión en la ciudad
  const hostStatsMap = new Map();
  for (const item of listings) {
    if (!item.hostId) continue;
    let host = hostStatsMap.get(item.hostId);
    if (!host) {
      host = {
        airbnbHostId: item.hostId,
        name: item.hostName,
        totalListings: 0,
        entireHomesCount: 0,
        privateRoomsCount: 0,
        priceSum: 0,
        priceCount: 0,
        isSuperhost: false,
        neighbourhoodSet: new Set(),
      };
      hostStatsMap.set(item.hostId, host);
    }

    host.totalListings++;
    if (item.roomType === 'Entire home/apt') host.entireHomesCount++;
    if (item.roomType === 'Private room') host.privateRoomsCount++;
    if (item.price !== null) {
      host.priceSum += item.price;
      host.priceCount++;
    }
    if (item.isSuperhost) host.isSuperhost = true;
    if (host.neighbourhoodSet.size < 5) {
      host.neighbourhoodSet.add(item.neighbourhoodName);
    }
  }

  //Acumuladores por barrio
  const byNeighbourhood = new Map();
  for (const n of neighbourhoods) {
    byNeighbourhood.set(n.key, {
      totalListings: 0,
      entireHomeCount: 0,
      privateRoomCount: 0,
      sharedRoomCount: 0,
      hotelRoomCount: 0,
      multiHostListings: 0,
      prices: [],
      occSum: 0,
      occCount: 0,
    });
  }

  let cityTotalListings = 0;
  let cityEntireHomes = 0;
  let cityMultiHostListings = 0;
  let cityPriceSum = 0;
  let cityPriceCount = 0;

  for (const item of listings) {
    const acc = byNeighbourhood.get(item.neighbourhoodKey);
    if (!acc) continue;

    acc.totalListings++;
    cityTotalListings++;

    if (item.roomType === 'Entire home/apt') {
      acc.entireHomeCount++;
      cityEntireHomes++;
    } else if (item.roomType === 'Private room') {
      acc.privateRoomCount++;
    } else if (item.roomType === 'Shared room') {
      acc.sharedRoomCount++;
    } else if (item.roomType === 'Hotel room') {
      acc.hotelRoomCount++;
    }

    const host = item.hostId ? hostStatsMap.get(item.hostId) : null;
    if (host && host.totalListings >= MULTI_HOST_THRESHOLD) {
      acc.multiHostListings++;
      cityMultiHostListings++;
    }

    if (item.price !== null) {
      acc.prices.push(item.price);
      cityPriceSum += item.price;
      cityPriceCount++;
    }

    if (item.estimatedOccupancy !== null) {
      acc.occSum += item.estimatedOccupancy;
      acc.occCount++;
    }
  }

  //Métricas finales por barrio
  const neighbourhoodMetrics = new Map();
  let indexSumWithListings = 0;
  let countWithListings = 0;

  for (const n of neighbourhoods) {
    const acc = byNeighbourhood.get(n.key);
    const total = acc.totalListings;
    const densityPerKm2 = round2(total / n.areaKm2);
    const entireHomePct = total > 0 ? round2((acc.entireHomeCount / total) * 100) : 0;
    const multiHostPct = total > 0 ? round2((acc.multiHostListings / total) * 100) : 0;
    const avgPrice = acc.prices.length
      ? round2(acc.prices.reduce((s, p) => s + p, 0) / acc.prices.length)
      : 0;
    const medianPrice = calculateMedian(acc.prices);
    const avgEstimatedOccupancy =
      acc.occCount > 0 ? round2(Math.min(365, acc.occSum / acc.occCount)) : 0;
    const turistificationIndex =
      total > 0
        ? calculateTuristificationIndex(densityPerKm2, entireHomePct, multiHostPct)
        : 0;

    if (total > 0) {
      indexSumWithListings += turistificationIndex;
      countWithListings++;
    }

    neighbourhoodMetrics.set(n.key, {
      period,
      snapshotDate,
      totalListings: total,
      densityPerKm2,
      entireHomeCount: acc.entireHomeCount,
      privateRoomCount: acc.privateRoomCount,
      sharedRoomCount: acc.sharedRoomCount,
      hotelRoomCount: acc.hotelRoomCount,
      entireHomePct,
      multiHostPct,
      avgPrice,
      medianPrice,
      avgEstimatedOccupancy,
      turistificationIndex,
    });
  }

  //Resumen global de la ciudad y top anfitriones
  const totalHosts = hostStatsMap.size;
  let corporateHostsCount = 0;
  const allHosts = [];

  for (const h of hostStatsMap.values()) {
    const hostType =
      h.totalListings >= CORPORATE_HOST_THRESHOLD ? 'empresa' : 'particular';
    if (hostType === 'empresa') corporateHostsCount++;

    allHosts.push({
      airbnbHostId: h.airbnbHostId,
      name: h.name,
      totalListings: h.totalListings,
      entireHomesCount: h.entireHomesCount,
      privateRoomsCount: h.privateRoomsCount,
      avgPrice: h.priceCount > 0 ? round2(h.priceSum / h.priceCount) : 0,
      isSuperhost: h.isSuperhost,
      hostType,
      neighbourhoodNames: Array.from(h.neighbourhoodSet),
      period,
    });
  }

  allHosts.sort((a, b) => b.totalListings - a.totalListings);
  const topHosts = allHosts.slice(0, TOP_HOSTS_LIMIT);

  const citySummary = {
    totalListings: cityTotalListings,
    entireHomePct:
      cityTotalListings > 0
        ? round2((cityEntireHomes / cityTotalListings) * 100)
        : 0,
    avgPrice: cityPriceCount > 0 ? round2(cityPriceSum / cityPriceCount) : 0,
    multiHostPct:
      cityTotalListings > 0
        ? round2((cityMultiHostListings / cityTotalListings) * 100)
        : 0,
    avgTuristificationIndex:
      countWithListings > 0 ? round2(indexSumWithListings / countWithListings) : 0,
    totalNeighbourhoods: neighbourhoods.length,
    totalHosts,
    corporateHostsPct:
      totalHosts > 0 ? round2((corporateHostsCount / totalHosts) * 100) : 0,
  };

  return { neighbourhoodMetrics, topHosts, citySummary };
}

async function processCity(cityConfig) {
  const cityDir = path.join(RAW_DIR, cityConfig.slug);
  if (!fs.existsSync(cityDir)) {
    console.log(`[${cityConfig.name}] Carpeta no encontrada (${cityDir}). Se omite.`);
    return;
  }

  const geoJsonPath = path.join(cityDir, 'neighbourhoods.geojson');
  if (!fs.existsSync(geoJsonPath)) {
    console.log(`[${cityConfig.name}] Falta neighbourhoods.geojson. Se omite.`);
    return;
  }

  const listingFiles = discoverListingFiles(cityDir);
  if (!listingFiles.length) {
    console.log(
      `[${cityConfig.name}] No hay ficheros listings*.csv(.gz) en ${cityDir}. Se omite.`
    );
    return;
  }

  console.log(`\n=== Procesando ${cityConfig.name} (${listingFiles.length} fichero/s) ===`);

  const neighbourhoods = loadGeoJsonNeighbourhoods(geoJsonPath);
  const neighbourhoodByKey = new Map(neighbourhoods.map((n) => [n.key, n]));
  console.log(`Barrios válidos en GeoJSON: ${neighbourhoods.length}`);

  //Upsert de la ciudad
  const cityDoc = await City.findOneAndUpdate(
    { slug: cityConfig.slug },
    {
      $set: {
        name: cityConfig.name,
        country: cityConfig.country,
        center: cityConfig.center,
        zoom: cityConfig.zoom,
        defaultLongTermRentEurM2: cityConfig.defaultLongTermRentEurM2,
        updatedAt: new Date(),
      },
    },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
  );

  //Upsert de los barrios (polígonos y área)
  const neighIdByKey = new Map();
  for (const n of neighbourhoods) {
    const doc = await Neighbourhood.findOneAndUpdate(
      { city: cityDoc._id, name: n.name },
      {
        $set: {
          slug: n.slug,
          district: n.district,
          areaKm2: n.areaKm2,
          geometry: n.geometry,
          longTermRentEurM2: cityConfig.defaultLongTermRentEurM2,
        },
      },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
    );
    neighIdByKey.set(n.key, doc._id);
  }

  //Procesar cada trimestre detectado
  const processedPeriods = [];

  for (const file of listingFiles) {
    const { listings, skippedNoMatch, maxLastReview } = await parseListingsFile(
      file.fullPath,
      neighbourhoodByKey
    );

    let period;
    let snapshotDate;

    if (file.detected) {
      period = file.detected.period;
      snapshotDate = file.detected.snapshotDate;
    } else if (maxLastReview) {
      const [y, m] = maxLastReview.split('-').map(Number);
      period = `${y}-Q${quarterFromMonth(m)}`;
      snapshotDate = new Date(`${maxLastReview}T00:00:00.000Z`);
    } else {
      const now = new Date();
      period = `${now.getUTCFullYear()}-Q${quarterFromMonth(now.getUTCMonth() + 1)}`;
      snapshotDate = now;
    }

    const { neighbourhoodMetrics, topHosts, citySummary } = aggregatePeriod(
      listings,
      neighbourhoods,
      period,
      snapshotDate
    );

    const snapshotOps = [];
    for (const [key, m] of neighbourhoodMetrics.entries()) {
      snapshotOps.push({
        updateOne: {
          filter: {
            neighbourhood: neighIdByKey.get(key),
            period: m.period,
          },
          update: {
            $set: {
              city: cityDoc._id,
              neighbourhood: neighIdByKey.get(key),
              period: m.period,
              snapshotDate: m.snapshotDate,
              totalListings: m.totalListings,
              avgPrice: m.avgPrice,
              medianPrice: m.medianPrice,
              roomTypes: {
                entireHome: m.entireHomeCount,
                privateRoom: m.privateRoomCount,
                sharedRoom: m.sharedRoomCount,
                hotelRoom: m.hotelRoomCount,
              },
              entireHomePct: m.entireHomePct,
              multiHostPct: m.multiHostPct,
              densityPerKm2: m.densityPerKm2,
              avgEstimatedOccupancy: m.avgEstimatedOccupancy,
              turistificationIndex: m.turistificationIndex,
            },
          },
          upsert: true,
        },
      });
    }

    if (snapshotOps.length) {
      await Snapshot.bulkWrite(snapshotOps);
    }

    console.log(
      `  • ${file.filename} -> ${period}: ${listings.length} anuncios válidos` +
        (skippedNoMatch ? ` (${skippedNoMatch} omitidos sin barrio coincidente)` : '')
    );

    processedPeriods.push({
      period,
      neighbourhoodMetrics,
      topHosts,
      citySummary,
    });
  }

  processedPeriods.sort((a, b) => a.period.localeCompare(b.period));
  const importedPeriods = processedPeriods.map((p) => p.period);
  await Snapshot.deleteMany({
    city: cityDoc._id,
    period: { $nin: importedPeriods },
  });
  
  const latest = processedPeriods[processedPeriods.length - 1];

  const neighUpdateOps = [];
  for (const [key, m] of latest.neighbourhoodMetrics.entries()) {
    neighUpdateOps.push({
      updateOne: {
        filter: { _id: neighIdByKey.get(key) },
        update: {
          $set: {
            latestStats: {
              period: m.period,
              totalListings: m.totalListings,
              densityPerKm2: m.densityPerKm2,
              entireHomeCount: m.entireHomeCount,
              privateRoomCount: m.privateRoomCount,
              sharedRoomCount: m.sharedRoomCount,
              hotelRoomCount: m.hotelRoomCount,
              entireHomePct: m.entireHomePct,
              multiHostPct: m.multiHostPct,
              avgPrice: m.avgPrice,
              avgEstimatedOccupancy: m.avgEstimatedOccupancy,
              turistificationIndex: m.turistificationIndex,
            },
          },
        },
      },
    });
  }

  if (neighUpdateOps.length) {
    await Neighbourhood.bulkWrite(neighUpdateOps);
  }

  await Host.deleteMany({ city: cityDoc._id });
  if (latest.topHosts.length) {
    await Host.insertMany(
      latest.topHosts.map((h) => ({ ...h, city: cityDoc._id }))
    );
  }

  await City.updateOne(
    { _id: cityDoc._id },
    {
      $set: {
        latestPeriod: latest.period,
        summary: latest.citySummary,
        updatedAt: new Date(),
      },
    }
  );

  console.log(
    `[${cityConfig.name}] OK -> último periodo ${latest.period}, ` +
      `${latest.citySummary.totalListings} anuncios, ` +
      `${latest.citySummary.avgPrice} €/noche, ` +
      `índice medio ${latest.citySummary.avgTuristificationIndex}, ` +
      `top ${latest.topHosts.length} anfitriones guardados.`
  );
}

async function main() {
  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    console.error('Error: falta la variable de entorno MONGODB_URI en backend/.env');
    process.exit(1);
  }

  const requestedSlugs = process.argv
    .slice(2)
    .map((s) => s.toLowerCase().trim())
    .filter(Boolean);

  const selectedCities = requestedSlugs.length
    ? citiesConfig.filter((c) => requestedSlugs.includes(c.slug))
    : citiesConfig;

  if (!selectedCities.length) {
    console.error(
      `Ciudad no reconocida. Opciones válidas: ${citiesConfig.map((c) => c.slug).join(', ')}`
    );
    process.exit(1);
  }

  try {
    await mongoose.connect(mongoUri);
    console.log('Conectado a MongoDB Atlas. Iniciando ETL de TurisMap...');

    for (const cityConfig of selectedCities) {
      await processCity(cityConfig);
    }

    console.log('\nETL finalizado correctamente.');
  } catch (err) {
    console.error('Error durante el ETL:', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

main();