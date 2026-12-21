const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { getAllowedOrigins } = require('./cors');

let ioInstance = null;

const VALID_CACHE_RESOURCES = new Set([
  'leads',
  'companies',
  'contacts',
  'campaigns',
  'tasks',
  'activities',
  'teams',
  'users',
  'notes',
  'overview',
]);

const initSocket = (httpServer) => {
  const io = new Server(httpServer, {
    cors: {
      origin: getAllowedOrigins({ includeDemoSite: false }),
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) {
        return next(new Error('Authentication token required'));
      }

      const secret = process.env.JWT_SECRET;
      if (!secret) {
        return next(new Error('JWT_SECRET not configured'));
      }

      const decoded = jwt.verify(token, secret);
      const user = await User.findById(decoded.id).lean();
      if (!user || user.status !== 'active') {
        return next(new Error('Account is not active'));
      }

      socket.userId = String(user._id);
      return next();
    } catch {
      return next(new Error('Invalid or expired token'));
    }
  });

  io.on('connection', (socket) => {
    socket.join(`user:${socket.userId}`);
    socket.join('authenticated');
  });

  ioInstance = io;
  return io;
};

const emitToUser = (userId, event, payload) => {
  if (!ioInstance || !userId) return;
  ioInstance.to(`user:${String(userId)}`).emit(event, payload);
};

const emitCacheInvalidation = (resources, { entityId, userIds } = {}) => {
  if (!ioInstance || !Array.isArray(resources) || !resources.length) return;

  const uniqueResources = [
    ...new Set(
      resources
        .filter((item) => typeof item === 'string')
        .map((item) => item.trim())
        .filter((item) => item && VALID_CACHE_RESOURCES.has(item))
    ),
  ];
  if (!uniqueResources.length) return;

  const payload = {
    resources: uniqueResources,
    ...(entityId ? { entityId: String(entityId) } : {}),
    timestamp: new Date().toISOString(),
  };

  if (Array.isArray(userIds) && userIds.length > 0) {
    const uniqueUserIds = [
      ...new Set(
        userIds
          .filter(Boolean)
          .map((id) => String(id).trim())
          .filter(Boolean)
      ),
    ];
    if (!uniqueUserIds.length) return;
    for (const id of uniqueUserIds) {
      ioInstance.to(`user:${id}`).emit('cache:invalidate', payload);
    }
    return;
  }

  ioInstance.to('authenticated').emit('cache:invalidate', payload);
};

module.exports = { initSocket, emitToUser, emitCacheInvalidation };
