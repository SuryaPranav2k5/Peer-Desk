const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const errorHandler = require('./middleware/errorHandler');
const authRoutes = require('./routes/auth');
const podRoutes = require('./routes/pods');
const resourceRoutes = require('./routes/resources');
const commentRoutes = require('./routes/comments');
const analyticsRoutes = require('./routes/analytics');

const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '1mb' }));

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  skip: () => process.env.NODE_ENV === 'test',
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts, please try again later' },
});

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'peerdesk-api' });
});

app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/pods', podRoutes);
app.use('/api/resources', resourceRoutes);
app.use('/api/resources/:id/comments', commentRoutes);
app.use('/api/analytics', analyticsRoutes);

app.use((_req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

app.use(errorHandler);

module.exports = app;
