const dns = require('dns');
dns.setServers(['8.8.8.8', '1.1.1.1']); // use Google/Cloudflare DNS so the Atlas SRV lookup works

require('dotenv').config();
if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET environment variable is required');
  process.exit(1);
}
const app = require('./app');
const mongoose = require('./config/db');
const { startScheduler } = require('./services/scheduler');

const PORT = process.env.PORT || 5000;

mongoose.connection.once('open', () => {
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
  startScheduler();
});

mongoose.connection.on('error', err => {
  console.error('MongoDB error:', err);
  process.exit(1);
});

process.on('unhandledRejection', (err) => {
  console.error('Unhandled rejection:', err);
  process.exit(1);
});

process.on('uncaughtException', (err) => {
  console.error('Uncaught exception:', err);
  process.exit(1);
});