const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { AppError, asyncHandler } = require('../utils/errors');

function getJwtSecret() {
  return process.env.JWT_SECRET || 'dev-secret-change-in-production';
}

const requireAuth = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    throw new AppError(401, 'Authentication token required');
  }

  const token = header.slice(7).trim();
  if (!token) {
    throw new AppError(401, 'Authentication token required');
  }

  const payload = jwt.verify(token, getJwtSecret());
  const user = await User.findById(payload.sub);
  if (!user) {
    throw new AppError(401, 'User account no longer exists');
  }

  req.user = user;
  next();
});

module.exports = { requireAuth, getJwtSecret };
