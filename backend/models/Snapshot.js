const mongoose = require('mongoose');
const { Schema } = mongoose;

const snapshotSchema = new Schema({
  city: {
    type: Schema.ObjectId,
    ref: 'City',
    required: true,
  },
  neighbourhood: {
    type: Schema.ObjectId,
    ref: 'Neighbourhood',
    required: true,
  },
  period: {
    type: String,
    required: true,
    trim: true,
    match: /^\d{4}-Q[1-4]$/,
  },
  snapshotDate: {
    type: Date,
    required: true,
  },
  totalListings: {
    type: Number,
    required: true,
    min: 0,
  },
  avgPrice: {
    type: Number,
    required: true,
    min: 0,
  },
  medianPrice: {
    type: Number,
    default: 0,
    min: 0,
  },
  roomTypes: {
    type: new Schema(
      {
        entireHome: { type: Number, default: 0, min: 0 },
        privateRoom: { type: Number, default: 0, min: 0 },
        sharedRoom: { type: Number, default: 0, min: 0 },
        hotelRoom: { type: Number, default: 0, min: 0 },
      },
      { _id: false }
    ),
    default: () => ({}),
  },
  entireHomePct: {
    type: Number,
    default: 0,
    min: 0,
    max: 100,
  },
  multiHostPct: {
    type: Number,
    default: 0,
    min: 0,
    max: 100,
  },
  densityPerKm2: {
    type: Number,
    default: 0,
    min: 0,
  },
  avgEstimatedOccupancy: {
    type: Number,
    default: 0,
    min: 0,
    max: 365,
  },
  turistificationIndex: {
    type: Number,
    default: 0,
    min: 0,
    max: 100,
  },
});

snapshotSchema.index({ neighbourhood: 1, period: 1 }, { unique: true });
snapshotSchema.index({ city: 1, period: 1 });

module.exports = mongoose.model('Snapshot', snapshotSchema);