const http = require('http');
const { Server } = require('socket.io');

const app = require('./app');
const config = require('./config');
const connectDB = require('./config/db');
const initSocket = require('./sockets/socketHandler');

async function start() {
  await connectDB();

  const server = http.createServer(app);

  // --- Real-time layer (Socket.io) ---
  const io = new Server(server, {
    cors: {
      origin: config.clientUrl,
      credentials: true,
    },
  });
  initSocket(io);

  // Make io accessible to controllers via req.app.get('io') (see utils/notify.js)
  app.set('io', io);

  server.listen(config.port, () => {
    // eslint-disable-next-line no-console
    console.log(`[Server] TaskFlow API running in ${config.env} mode on port ${config.port}`);
  });

  // --- Graceful shutdown & crash safety ---
  const shutdown = (signal) => {
    // eslint-disable-next-line no-console
    console.log(`\n[Server] ${signal} received. Shutting down gracefully...`);
    server.close(() => {
      // eslint-disable-next-line no-console
      console.log('[Server] HTTP server closed.');
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  process.on('unhandledRejection', (err) => {
    // eslint-disable-next-line no-console
    console.error('[UNHANDLED REJECTION] Shutting down...', err);
    server.close(() => process.exit(1));
  });
}

start();
