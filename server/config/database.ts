import mongoose from 'mongoose';
import { env } from './env.ts';

export type DatabaseMode = 'external' | 'embedded';

export interface DatabaseConnectionInfo {
  uri: string;
  mode: DatabaseMode;
  name: string;
}

let memoryServer: { getUri: (dbName?: string) => string; stop: () => Promise<unknown> } | null = null;
let connectionPromise: Promise<DatabaseConnectionInfo> | null = null;
let activeMode: DatabaseMode = 'external';

export function getDatabaseMode(): DatabaseMode {
  return activeMode;
}

export async function connectMongoDB(): Promise<DatabaseConnectionInfo> {
  if (connectionPromise) return connectionPromise;

  connectionPromise = (async () => {
    const externalUri = env.mongodbUri;

    if (externalUri) {
      try {
        await mongoose.connect(externalUri, {
          dbName: env.mongodbDbName,
          serverSelectionTimeoutMS: env.isProduction ? 10000 : 3000,
          maxPoolSize: 10,
        });
        activeMode = 'external';
        return {
          uri: externalUri,
          mode: 'external' as const,
          name: mongoose.connection.name || env.mongodbDbName,
        };
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (env.isProduction && !env.allowEmbeddedDbFallback) {
          throw new Error(
            `Failed to connect to MongoDB (MONGODB_URI). Verify your MongoDB Atlas connection string and IP network access list: ${msg}`,
          );
        }
        console.warn(
          `External MONGODB_URI unreachable (${msg}); falling back to embedded development MongoDB.`,
        );
        try {
          await mongoose.disconnect();
        } catch {
          // ignore cleanup error
        }
      }
    } else if (env.isProduction && !env.allowEmbeddedDbFallback) {
      console.warn(
        'MONGODB_URI is not set in production; starting embedded MongoDB fallback. Configure MONGODB_URI for persistent cloud storage.',
      );
    }

    const { MongoMemoryServer } = await import('mongodb-memory-server');
    const createdServer = await MongoMemoryServer.create();
    memoryServer = createdServer;
    const uri = createdServer.getUri(env.mongodbDbName);
    await mongoose.connect(uri);
    activeMode = 'embedded';
    return {
      uri,
      mode: 'embedded' as const,
      name: mongoose.connection.name || env.mongodbDbName,
    };
  })().catch((err) => {
    connectionPromise = null;
    throw err;
  });

  return connectionPromise;
}

export async function disconnectMongoDB(): Promise<void> {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
  connectionPromise = null;
}
