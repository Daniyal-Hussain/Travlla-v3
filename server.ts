import { createApp } from './server/app.ts';
import { connectMongoDB, disconnectMongoDB } from './server/config/database.ts';
import { env } from './server/config/env.ts';
import { seedDatabase } from './server/seeds/seedDatabase.ts';

let dbInitPromise: Promise<{ uri: string; mode: 'external' | 'embedded'; name: string }> | null = null;

function ensureDatabaseReady() {
  if (!dbInitPromise) {
    dbInitPromise = (async () => {
      const conn = await connectMongoDB();
      await seedDatabase();
      console.log(`TourNaure MongoDB connected (${conn.mode} • db: ${conn.name}) & seeded`);
      return conn;
    })().catch((err) => {
      dbInitPromise = null;
      throw err;
    });
  }
  return dbInitPromise;
}

async function startServer() {
  ensureDatabaseReady().catch((err) => {
    console.error('MongoDB startup error:', err);
  });

  const app = await createApp({ ensureDatabaseReady });

  const server = app.listen(env.port, env.host, () => {
    console.log(
      `TourNaure MERN server (${env.nodeEnv}) listening on http://${env.host}:${env.port}`,
    );
  });

  const shutdown = async () => {
    server.close();
    await disconnectMongoDB().catch(() => {});
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startServer().catch((err) => {
  console.error('Failed to start TourNaure server:', err);
  process.exit(1);
});
