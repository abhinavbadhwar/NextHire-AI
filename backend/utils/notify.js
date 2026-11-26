const Notification = require('../models/Notification');
// Saves a notification (so it shows in the bell) and pushes it live over Socket.io.
module.exports = async function notify(io, userId, message, link = '') {
  try { await Notification.create({ user: userId, message, link }); } catch { /* ignore */ }
  io?.to(`user:${userId}`).emit('notify', { message, link });
};
