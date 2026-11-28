import { app } from './app';
import { env } from './config/env';
import { pool } from './config/mysql';

const server = app.listen(env.PORT, () => {
  console.log(`Chat backend listening on http://localhost:${env.PORT}`);
  if (env.FIRESTORE_EMULATOR_HOST) console.log(`Using Firestore emulator at ${env.FIRESTORE_EMULATOR_HOST}`);
});

async function shutdown(signal: string) {
  console.log(`${signal} received, shutting down`);
  server.close();
  await pool.end();
  process.exit(0);
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
