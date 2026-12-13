// The only server file that reads process.env (seed.js reuses this module).
// It reads the environment once, converts the values and exports a frozen object.

const REQUIRED = ['MONGODB_URI'];

const missing = REQUIRED.filter((name) => !process.env[name] || process.env[name].trim() === '');
if (missing.length > 0) {
  console.error(`Missing required environment variable(s): ${missing.join(', ')}`);
  console.error('Copy server/.env.example to server/.env (development) or set them in Compose.');
  process.exit(1);
}

function toPositiveInt(name, fallback) {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value <= 0) {
    console.error(`Environment variable ${name} must be a positive integer, got "${raw}"`);
    process.exit(1);
  }
  return value;
}

const port = toPositiveInt('PORT', 3000);
if (port > 65535) {
  console.error(`Environment variable PORT must be between 1 and 65535, got ${port}`);
  process.exit(1);
}

const nodeEnv = process.env.NODE_ENV || 'development';

const config = Object.freeze({
  port,
  nodeEnv,
  isProduction: nodeEnv === 'production',
  mongodbUri: process.env.MONGODB_URI.trim(),
  // How many times the API tries to reach MongoDB before giving up, and the pause between tries
  dbConnectRetries: toPositiveInt('DB_CONNECT_RETRIES', 10),
  dbRetryDelayMs: toPositiveInt('DB_RETRY_DELAY_MS', 3000),
});

export default config;
