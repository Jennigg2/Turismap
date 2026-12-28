const mongoose = require('mongoose');
const { Schema } = mongoose;

const citySchema = new Schema({
  slug: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    lowercase: true,
    match: /^[a-z0-9-]+$/,
  },
  name: {
    type: String,
    required: true,
    trim: true,
  },
  country: {
    type: String,
    default: 'España',
    trim: true,
  },
  center: {
    type: new Schema(
      {
        lat: { type: Number, required: true },
        lng: { type: Number, required: true },
      },
      { _id: false }
    ),
    required: true,
  },
  zoom: {
    type: Number,
    default: 12,
    min: 1,
    max: 20,
  },
  // Alquiler residencial de referencia (€/m²/mes) para la calculadora
  defaultLongTermRentEurM2: {
    type: Number,
    required: true,
    min: 0,
  },
  latestPeriod: {
    type: String,
    trim: true,
  },

  summary: {
    type: new Schema(
      {
        totalListings: { type: Number, default: 0, min: 0 },
        entireHomePct: { type: Number, default: 0, min: 0, max: 100 },
        avgPrice: { type: Number, default: 0, min: 0 },
        multiHostPct: { type: Number, default: 0, min: 0, max: 100 },
        avgTuristificationIndex: { type: Number, default: 0, min: 0, max: 100 },
        totalNeighbourhoods: { type: Number, default: 0, min: 0 },
        totalHosts: { type: Number, default: 0, min: 0 },
        corporateHostsPct: { type: Number, default: 0, min: 0, max: 100 },
      },
      { _id: false }
    ),
    default: () => ({}),
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('City', citySchema);