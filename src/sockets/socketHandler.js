const jwt = require('jsonwebtoken');
const config = require('../config');
const User = require('../models/User');

/**
 * Initializes Socket.io real-time functionality.
 *
 * Clients authenticate by passing their JWT in the connection handshake:
 *   io("http://localhost:5000", { auth: { token: "<jwt>" } })
 *
 * Each user is placed in a private room "user:<id>" so server-side code
 * (see utils/notify.js) can push events to exactly that user across all
 * of their open tabs/devices.
 */
function initSocket(io) {
  io.use(async (socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        socket.handshake.headers?.authorization?.split(' ')[1];

      if (!token) return next(new Error('Authentication required'));

      const decoded = jwt.verify(token, config.jwt.secret);
      const user = await User.findById(decoded.id).select('_id name email');
      if (!user) return next(new Error('User not found'));

      socket.user = user;
      next();
    } catch (err) {
      next(new Error('Invalid or expired token'));
    }
  });

  io.on('connection', (socket) => {
    const room = `user:${socket.user._id.toString()}`;
    socket.join(room);

    // eslint-disable-next-line no-console
    console.log(`[Socket] ${socket.user.email} connected (${socket.id})`);

    socket.on('disconnect', () => {
      // eslint-disable-next-line no-console
      console.log(`[Socket] ${socket.user.email} disconnected (${socket.id})`);
    });
  });
}

module.exports = initSocket;
