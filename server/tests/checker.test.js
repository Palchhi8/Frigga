jest.mock('axios');

const axios = require('axios');
const mongoose = require('mongoose');
const { checkMonitor } = require('../src/services/checker');
const User = require('../src/models/User');
const Monitor = require('../src/models/Monitor');
const Incident = require('../src/models/Incident');

describe('checkMonitor', () => {
  let monitor;

  beforeEach(async () => {
    const user = await User.create({
      name: 'Test User',
      email: 'checker@example.com',
      passwordHash: 'not-used',
    });

    monitor = await Monitor.create({
      user: user._id,
      name: 'Example',
      url: 'https://example.com',
      intervalMinutes: 5,
      lastCheckedAt: new Date(),
    });
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('a failed check opens an incident and a later successful check closes it', async () => {
    axios.get.mockResolvedValueOnce({ status: 500 });

    await checkMonitor(monitor);

    let incidents = await Incident.find({ monitor: monitor._id });
    expect(incidents).toHaveLength(1);
    expect(incidents[0].resolvedAt).toBeNull();

    // Reload the monitor, as the scheduler would, before the next check.
    monitor = await Monitor.findById(monitor._id);

    axios.get.mockResolvedValueOnce({ status: 200 });

    await checkMonitor(monitor);

    incidents = await Incident.find({ monitor: monitor._id });
    expect(incidents).toHaveLength(1);
    expect(incidents[0].resolvedAt).not.toBeNull();
  });
});
