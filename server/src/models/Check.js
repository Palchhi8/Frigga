const mongoose = require('mongoose');

const checkSchema = new mongoose.Schema({
  monitor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Monitor',
    required: true,
  },
  isUp: {
    type: Boolean,
    required: true,
  },
  statusCode: {
    type: Number,
  },
  responseTimeMs: {
    type: Number,
  },
  error: {
    type: String,
  },
}, { timestamps: true });

checkSchema.index({ monitor: 1, createdAt: -1 });
checkSchema.index({ createdAt: 1 }, { expireAfterSeconds: 30 * 24 * 60 * 60 });

module.exports = mongoose.model('Check', checkSchema);
