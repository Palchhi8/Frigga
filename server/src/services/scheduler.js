const cron = require('node-cron');
const Monitor = require('../models/Monitor');
const { checkMonitor } = require('./checker');

const startScheduler = () => {
  cron.schedule('* * * * *', async () => {
    const now = new Date();
    const monitors = await Monitor.find({ isActive: true });

    const due = monitors.filter((monitor) => {
      if (!monitor.lastCheckedAt) return true;
      const dueAt = new Date(
        monitor.lastCheckedAt.getTime() + monitor.intervalMinutes * 60000
      );
      return dueAt <= now;
    });

    await Promise.allSettled(due.map((monitor) => checkMonitor(monitor)));
  });
};

module.exports = { startScheduler };
