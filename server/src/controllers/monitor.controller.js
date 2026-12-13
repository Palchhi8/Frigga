const Monitor = require('../models/Monitor');
const Check = require('../models/Check');
const Incident = require('../models/Incident');

const MAX_MONITORS_PER_USER = 10;

const getMonitors = async (req, res, next) => {
  try {
    const monitors = await Monitor.find({ user: req.userId }).sort({ createdAt: -1 });
    res.json(monitors);
  } catch (err) {
    next(err);
  }
};

const createMonitor = async (req, res, next) => {
  try {
    const count = await Monitor.countDocuments({ user: req.userId });
    if (count >= MAX_MONITORS_PER_USER) {
      return res.status(400).json({ message: 'Maximum 10 monitors per user' });
    }

    const { name, url, intervalMinutes } = req.body;

    const monitor = new Monitor({
      user: req.userId,
      name,
      url,
      intervalMinutes: intervalMinutes === undefined ? 5 : intervalMinutes,
    });
    await monitor.save();

    res.status(201).json(monitor);
  } catch (err) {
    next(err);
  }
};

const updateMonitor = async (req, res, next) => {
  try {
    const monitor = await Monitor.findOne({ _id: req.params.id, user: req.userId });
    if (!monitor) {
      return res.status(404).json({ message: 'Monitor not found' });
    }

    const { name, url, intervalMinutes, isActive } = req.body;

    if (name !== undefined) monitor.name = name;
    if (url !== undefined) monitor.url = url;
    if (intervalMinutes !== undefined) monitor.intervalMinutes = intervalMinutes;
    if (isActive !== undefined) monitor.isActive = isActive;

    await monitor.save();
    res.json(monitor);
  } catch (err) {
    next(err);
  }
};

const deleteMonitor = async (req, res, next) => {
  try {
    const monitor = await Monitor.findOneAndDelete({ _id: req.params.id, user: req.userId });
    if (!monitor) {
      return res.status(404).json({ message: 'Monitor not found' });
    }

    await Promise.all([
      Check.deleteMany({ monitor: monitor._id }),
      Incident.deleteMany({ monitor: monitor._id }),
    ]);

    res.json({ message: 'Monitor deleted' });
  } catch (err) {
    next(err);
  }
};

const getMonitorChecks = async (req, res, next) => {
  try {
    const monitor = await Monitor.findOne({ _id: req.params.id, user: req.userId });
    if (!monitor) {
      return res.status(404).json({ message: 'Monitor not found' });
    }

    const checks = await Check.find({ monitor: monitor._id })
      .sort({ createdAt: -1 })
      .limit(50);
    res.json(checks);
  } catch (err) {
    next(err);
  }
};

const getMonitorIncidents = async (req, res, next) => {
  try {
    const monitor = await Monitor.findOne({ _id: req.params.id, user: req.userId });
    if (!monitor) {
      return res.status(404).json({ message: 'Monitor not found' });
    }

    const incidents = await Incident.find({ monitor: monitor._id }).sort({ startedAt: -1 });
    res.json(incidents);
  } catch (err) {
    next(err);
  }
};

const getMonitorStats = async (req, res, next) => {
  try {
    const monitor = await Monitor.findOne({ _id: req.params.id, user: req.userId });
    if (!monitor) {
      return res.status(404).json({ message: 'Monitor not found' });
    }

    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const checks = await Check.find({ monitor: monitor._id, createdAt: { $gte: since } });

    const total = checks.length;
    const upCount = checks.filter((check) => check.isUp).length;
    const uptimePercentage = total > 0 ? (upCount / total) * 100 : 0;

    const times = checks
      .map((check) => check.responseTimeMs)
      .filter((ms) => typeof ms === 'number');
    const avgResponseTimeMs =
      times.length > 0 ? times.reduce((sum, ms) => sum + ms, 0) / times.length : 0;

    const totalIncidents = await Incident.countDocuments({ monitor: monitor._id });

    res.json({ uptimePercentage, avgResponseTimeMs, totalIncidents });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getMonitors,
  createMonitor,
  updateMonitor,
  deleteMonitor,
  getMonitorChecks,
  getMonitorIncidents,
  getMonitorStats,
};
