const mongoose = require('mongoose');

const incidentSchema = new mongoose.Schema({
  monitor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Monitor',
    required: true,
  },
  startedAt: {
    type: Date,
    required: true,
  },
  resolvedAt: {
    type: Date,
  },
  reason: {
    type: String,
  },
}, { timestamps: true });

module.exports = mongoose.model('Incident', incidentSchema);
