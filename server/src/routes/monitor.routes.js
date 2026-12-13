const express = require('express');
const mongoose = require('mongoose');
const { z } = require('zod');
const validate = require('../middleware/validate');
const monitorSchema = require('../validators/monitor.schema');
const {
  getMonitors,
  createMonitor,
  updateMonitor,
  deleteMonitor,
  getMonitorChecks,
  getMonitorIncidents,
  getMonitorStats,
} = require('../controllers/monitor.controller');

const updateMonitorSchema = monitorSchema.partial().extend({
  isActive: z.boolean().optional(),
});

const router = express.Router();

router.param('id', (req, res, next, id) => {
  if (!mongoose.isValidObjectId(id)) {
    return res.status(404).json({ message: 'Monitor not found' });
  }
  next();
});

router.get('/', getMonitors);
router.post('/', validate(monitorSchema), createMonitor);
router.put('/:id', validate(updateMonitorSchema), updateMonitor);
router.delete('/:id', deleteMonitor);
router.get('/:id/checks', getMonitorChecks);
router.get('/:id/incidents', getMonitorIncidents);
router.get('/:id/stats', getMonitorStats);

module.exports = router;
