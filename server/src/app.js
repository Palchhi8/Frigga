const express = require('express');
const cors = require('cors');
const authRoutes = require('./routes/auth.routes');
const monitorRoutes = require('./routes/monitor.routes');
const auth = require('./middleware/auth');
const errorHandler = require('./middleware/errorHandler');

const app = express();
app.use(cors());
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api/auth', authRoutes);
app.use('/api/monitors', auth, monitorRoutes);

app.use('/api', (req, res) => {
  res.status(404).json({ message: 'Not found' });
});

app.use(errorHandler);

module.exports = app;
