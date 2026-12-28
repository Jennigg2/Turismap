const mongoose = require('mongoose');
const { Schema } = mongoose;

const commentSchema = new Schema(
  {
    neighbourhood: {
      type: Schema.ObjectId,
      ref: 'Neighbourhood',
      required: true,
    },
    user: {
      type: Schema.ObjectId,
      ref: 'User',
      required: true,
    },
    text: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 1000,
    },
    rating: {
      type: Number,
      min: 1,
      max: 5,
      validate: {
        validator: (value) =>
          value === null || value === undefined || Number.isInteger(value),
        message: 'La valoración debe ser un número entero entre 1 y 5',
      },
    },
  },
  { timestamps: true }
);

commentSchema.index({ neighbourhood: 1, createdAt: -1 });

module.exports = mongoose.model('Comment', commentSchema);