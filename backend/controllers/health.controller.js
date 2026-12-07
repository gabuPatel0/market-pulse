const mongoose = require('mongoose');

const getHealth = (req, res) => {
  const db = mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
  res.status(200).json({
    success: true,
    data: {
      status: 'ok',
      db,
    },
    message: 'Service healthy',
  });
};

module.exports = { getHealth };
