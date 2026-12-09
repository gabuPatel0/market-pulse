const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const respond = (res, status, data, message) =>
  res.status(status).json({ success: true, data, message });

module.exports = { asyncHandler, respond };
