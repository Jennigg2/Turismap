const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { Schema } = mongoose;

const userSchema = new Schema({
  username: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    lowercase: true,
    match: /^[a-z0-9_]{3,30}$/,
  },
  password: {
    type: String,
    required: true,
    select: false,
  },
  fullname: {
    type: String,
    trim: true,
    maxlength: 100,
  },
  email: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    lowercase: true,
    maxlength: 254,
    match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  },
  favorites: {
    type: [{ type: Schema.ObjectId, ref: 'Neighbourhood' }],
    default: [],
  },
  creationdate: {
    type: Date,
    default: Date.now,
  },
});

function hidePassword(doc, ret) {
  delete ret.password;
  return ret;
}
userSchema.set('toJSON', { transform: hidePassword });
userSchema.set('toObject', { transform: hidePassword });

userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;

  if (this.password.length < 8) {
    const err = new Error('La contraseña debe tener al menos 8 caracteres');
    err.name = 'ValidationError';
    err.status = 400;
    throw err;
  }

  if (Buffer.byteLength(this.password, 'utf8') > 72) {
    const err = new Error('La contraseña no puede superar los 72 bytes');
    err.name = 'ValidationError';
    err.status = 400;
    throw err;
  }

  this.password = await bcrypt.hash(this.password, 10);
});

userSchema.methods.comparePassword = function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

module.exports = mongoose.model('User', userSchema);