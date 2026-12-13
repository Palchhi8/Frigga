const dns = require('dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('./models/User');
const Monitor = require('./models/Monitor');
const Check = require('./models/Check');
const Incident = require('./models/Incident');

const DEMO_USER = {
  name: 'Demo User',
  email: 'demo@example.com',
  password: 'demo1234',
};

const MONITOR_DEFS = [
  { name: 'Example Website', url: 'https://example.com', intervalMinutes: 5, status: 'up' },
  { name: 'GitHub', url: 'https://github.com', intervalMinutes: 10, status: 'up' },
  { name: 'Down Site', url: 'https://down.example.com', intervalMinutes: 5, status: 'down' },
];

const CHECKS_PER_MONITOR = 100;
const MINUTES_BETWEEN_CHECKS = 5;

const randomMs = (min, max) => Math.round(min + Math.random() * (max - min));

const buildChecks = (monitorId, isDown) => {
  const checks = [];

  for (let i = 0; i < CHECKS_PER_MONITOR; i++) {
    // Spread checks over the past: i = 99 is now, i = 0 is the oldest.
    const minutesAgo = (CHECKS_PER_MONITOR - 1 - i) * MINUTES_BETWEEN_CHECKS;
    const createdAt = new Date(Date.now() - minutesAgo * 60000);

    if (isDown) {
      checks.push({
        monitor: monitorId,
        isUp: false,
        statusCode: 500,
        responseTimeMs: randomMs(8000, 10000),
        error: 'Received status 500',
        createdAt,
        updatedAt: createdAt,
      });
    } else {
      const failed = i % 20 === 19; // every 20th check fails briefly
      checks.push({
        monitor: monitorId,
        isUp: !failed,
        statusCode: failed ? 503 : 200,
        responseTimeMs: failed ? randomMs(800, 2000) : randomMs(80, 450),
        error: failed ? 'Received status 503' : undefined,
        createdAt,
        updatedAt: createdAt,
      });
    }
  }

  return checks;
};

const seed = async () => {
  await mongoose.connect(process.env.MONGO_URI);

  // Only remove previous demo data so other users' monitors stay intact.
  const existingUser = await User.findOne({ email: DEMO_USER.email });
  if (existingUser) {
    const existingMonitors = await Monitor.find({ user: existingUser._id }).select('_id');
    const monitorIds = existingMonitors.map((m) => m._id);
    if (monitorIds.length > 0) {
      await Incident.deleteMany({ monitor: { $in: monitorIds } });
      await Check.deleteMany({ monitor: { $in: monitorIds } });
      await Monitor.deleteMany({ _id: { $in: monitorIds } });
    }
    await User.deleteOne({ _id: existingUser._id });
  }

  const passwordHash = await bcrypt.hash(DEMO_USER.password, 10);
  const user = await User.create({
    name: DEMO_USER.name,
    email: DEMO_USER.email,
    passwordHash,
  });

  const monitors = [];

  for (const def of MONITOR_DEFS) {
    const monitor = await Monitor.create({
      user: user._id,
      name: def.name,
      url: def.url,
      intervalMinutes: def.intervalMinutes,
      status: def.status,
      lastCheckedAt: new Date(),
      isActive: true,
    });
    monitors.push(monitor);

    await Check.insertMany(buildChecks(monitor._id, def.status === 'down'));
  }

  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;
  await Incident.insertMany([
    {
      monitor: monitors[0]._id,
      startedAt: new Date(now - 2 * day),
      resolvedAt: new Date(now - 2 * day + 18 * 60000),
      reason: 'Received status 503',
    },
    {
      monitor: monitors[2]._id,
      startedAt: new Date(now - 30 * 60000),
      resolvedAt: null,
      reason: 'Received status 500',
    },
  ]);

  console.log('Seed complete:');
  console.log(`  Demo user: ${DEMO_USER.email} / ${DEMO_USER.password}`);
  console.log(`  Monitors: ${MONITOR_DEFS.length}`);
  console.log(`  Checks: ${MONITOR_DEFS.length * CHECKS_PER_MONITOR}`);
  console.log('  Incidents: 2');

  await mongoose.connection.close();
};

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
