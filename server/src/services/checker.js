const axios = require('axios');
const Check = require('../models/Check');
const Incident = require('../models/Incident');

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

const checkMonitor = async (monitor) => {
  try {
    let isUp = false;
    let statusCode = null;
    let error = null;
    let responseTimeMs = null;

    const start = Date.now();
    try {
      const response = await axios.get(monitor.url, {
        timeout: 10000,
        headers: { 'User-Agent': USER_AGENT },
        validateStatus: () => true,
      });
      responseTimeMs = Date.now() - start;
      statusCode = response.status;
      isUp = statusCode >= 200 && statusCode <= 399;
      if (!isUp) {
        error = `Received status ${statusCode}`;
      }
    } catch (err) {
      responseTimeMs = Date.now() - start;
      error = err.message;
    }

    await Check.create({
      monitor: monitor._id,
      isUp,
      statusCode,
      responseTimeMs,
      error,
    });

    const openIncident = await Incident.findOne({
      monitor: monitor._id,
      resolvedAt: null,
    });

    if (!isUp && !openIncident) {
      await Incident.create({
        monitor: monitor._id,
        startedAt: new Date(),
        resolvedAt: null,
        reason: error,
      });
    }

    if (isUp && openIncident) {
      openIncident.resolvedAt = new Date();
      await openIncident.save();
    }

    monitor.status = isUp ? 'up' : 'down';
    monitor.lastCheckedAt = new Date();
    await monitor.save();
  } catch (err) {
    console.error('checkMonitor error:', err.message);
  }
};

module.exports = { checkMonitor };
