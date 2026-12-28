const mongoose = require('mongoose');
const { Schema } = mongoose;

const neighbourhoodSchema = new Schema({
  city: {
    type: Schema.ObjectId,
    ref: 'City',
    required: true,
  },
  name: {
    type: String,
    required: true,
    trim: true,
  },
  slug: {
    type: String,
    required: true,
    trim: true,
    lowercase: true,
  },
  district: {
    type: String,
    trim: true,
  },
  areaKm2: {
    type: Number,
    min: 0,
  },

  geometry: {
    type: new Schema(
      {
        type: {
          type: String,
          enum: ['Polygon', 'MultiPolygon'],
          required: true,
        },
        coordinates: {
          type: Schema.Types.Mixed,
          required: true,
        },
      },
      { _id: false }
    ),
    required: true,
  },

  longTermRentEurM2: {
    type: Number,
    min: 0,
  },

  latestStats: {
    type: new Schema(
      {
        period: { type: String, trim: true },
        totalListings: { type: Number, default: 0, min: 0 },
        densityPerKm2: { type: Number, default: 0, min: 0 },
        entireHomeCount: { type: Number, default: 0, min: 0 },
        privateRoomCount: { type: Number, default: 0, min: 0 },
        sharedRoomCount: { type: Number, default: 0, min: 0 },
        hotelRoomCount: { type: Number, default: 0, min: 0 },
        entireHomePct: { type: Number, default: 0, min: 0, max: 100 },
        multiHostPct: { type: Number, default: 0, min: 0, max: 100 },
        avgPrice: { type: Number, default: 0, min: 0 },
        avgEstimatedOccupancy: { type: Number, default: 0, min: 0, max: 365 },
        turistificationIndex: { type: Number, default: 0, min: 0, max: 100 },
      },
      { _id: false }
    ),
    default: () => ({}),
  },
});


neighbourhoodSchema.index({ city: 1, name: 1 }, { unique: true });
neighbourhoodSchema.index({ city: 1, slug: 1 });

module.exports = mongoose.model('Neighbourhood', neighbourhoodSchema);