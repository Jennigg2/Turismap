const mongoose = require('mongoose');
const { Schema } = mongoose;

const hostSchema = new Schema({
  city: {
    type: Schema.ObjectId,
    ref: 'City',
    required: true,
  },
  airbnbHostId: {
    type: String,
    required: true,
    trim: true,
  },
  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 150,
  },
  totalListings: {
    type: Number,
    required: true,
    min: 1,
  },
  entireHomesCount: {
    type: Number,
    default: 0,
    min: 0,
  },
  privateRoomsCount: {
    type: Number,
    default: 0,
    min: 0,
  },
  avgPrice: {
    type: Number,
    default: 0,
    min: 0,
  },
  isSuperhost: {
    type: Boolean,
    default: false,
  },
  hostType: {
    type: String,
    enum: ['particular', 'empresa'],
    required: true,
  },
  neighbourhoodNames: {
    type: [String],
    default: [],
  },
  period: {
    type: String,
    required: true,
    trim: true,
    match: /^\d{4}-Q[1-4]$/,
  },
});

hostSchema.index({ city: 1, airbnbHostId: 1 }, { unique: true });
hostSchema.index({ city: 1, totalListings: -1 });

module.exports = mongoose.model('Host', hostSchema);