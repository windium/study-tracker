import config from './config.js';
import app from './app.js';
import { connectWithRetry, disconnect } from './db.js';
import Course from './models/Course.js';
import Task from './models/Task.js';

async function start() {
  // Listen only after the database connection succeeds
  await connectWithRetry(config.mongodbUri, {
    retries: config.dbConnectRetries,
    delayMs: config.dbRetryDelayMs,
  });

  // Make sure the unique index on Course.code exists before the first request
  await Promise.all([Course.init(), Task.init()]);

  const server = app.listen(config.port, '0.0.0.0', (err) => {
    if (err) {
      console.error('Could not start the HTTP server:', err);
      process.exit(1);
    }
    console.log(`API listening on 0.0.0.0:${config.port} (${config.nodeEnv})`);
  });

  const shutdown = (signal) => {
    console.log(`${signal} received, shutting down`);
    server.close(async () => {
      await disconnect();
      process.exit(0);
    });
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

start().catch((err) => {
  console.error('Failed to start the API:', err.message);
  process.exit(1);
});
