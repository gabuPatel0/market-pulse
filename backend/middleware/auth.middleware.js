const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const { sanitizeUser } = require('../utils/userSerializer');
const { traceSpan } = require('../utils/latencyLogger');

const protect = async (req, res, next) => {
  try {
    await traceSpan('auth', async () => {
      const authHeader = req.headers.authorization || '';
      if (!authHeader.startsWith('Bearer ')) {
        throw new AppError('Authentication required', 401);
      }

      const token = authHeader.slice(7).trim();
      if (!token) {
        throw new AppError('Authentication required', 401);
      }

      const secret = process.env.JWT_SECRET;
      if (!secret) {
        throw new AppError('JWT_SECRET is not configured', 500);
      }

      let decoded;
      try {
        decoded = jwt.verify(token, secret);
      } catch {
        throw new AppError('Invalid or expired token', 401);
      }

      const user = await User.findById(decoded.id).lean();
      if (!user || user.status !== 'active') {
        throw new AppError('Account is not active or no longer exists', 401);
      }

      req.user = sanitizeUser(user);
    });
    next();
  } catch (err) {
    next(err);
  }
};

const authorize =
  (...allowedRoles) =>
  (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return next(new AppError('Forbidden: insufficient permissions', 403));
    }
    return next();
  };

module.exports = { protect, authorize };
