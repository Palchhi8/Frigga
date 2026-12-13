const mongoose = require('mongoose');

const monitorSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  name: {
    type: String,
    required: true,
  },
  url: {
    type: String,
    required: true,
  },
  intervalMinutes: {
    type: Number,
    default: 5,
    min: 1,
    max: 60,
  },
  status: {
    type: String,
    enum: ['up', 'down', 'unknown'],
    default: 'unknown',
  },
  lastCheckedAt: {
    type: Date,
    required: true,
  },
  isActive: {
    type: Boolean,
    default: true,
  },
}, { timestamps: true });

module.exports = mongoose.model('Monitor', monitorSchema);
