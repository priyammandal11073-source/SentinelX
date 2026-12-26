import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { env } from './env.js';
import '../models/index.js';

let isConnected = false;
let listenersRegistered = false;
let isShuttingDown = false;
let reconnectTimer: NodeJS.Timeout | null = null;
let memoryServer: any = null;

export async function connectDatabase(): Promise<void> {
  isShuttingDown = false;
  if (mongoose.connection.readyState === 1) {
    isConnected = true;
    return;
  }

  // Set Mongoose buffer timeout to 2 seconds and disable buffering hangs
  mongoose.set('bufferTimeoutMS', 2000);
  mongoose.set('bufferCommands', false);

  if (!listenersRegistered) {
    listenersRegistered = true;
    mongoose.connection.on('connected', () => {
      isConnected = true;
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      console.log('[Database] MongoDB connection established successfully.');
    });

    mongoose.connection.on('error', (err) => {
      isConnected = false;
      console.error('[Database] MongoDB connection error:', err.message);
    });

    mongoose.connection.on('disconnected', () => {
      isConnected = false;
      console.warn('[Database] MongoDB disconnected.');
      if (!isShuttingDown && !reconnectTimer) {
        reconnectTimer = setTimeout(() => {
          reconnectTimer = null;
          if (!isShuttingDown && mongoose.connection.readyState !== 1) {
            connectDatabase().catch((err) => console.warn('[Database] Reconnect attempt failed:', err.message));
          }
        }, 5000);
      }
    });
  }

  let lastError: Error | null = null;

  try {
    console.log(`[Database] Attempting connection to MongoDB at ${env.MONGO_URI.replace(/:[^:]*@/, ':****@')}...`);
    await mongoose.connect(env.MONGO_URI, {
      serverSelectionTimeoutMS: 2500,
    });
    isConnected = true;
    return;
  } catch (error: any) {
    lastError = error;
    isConnected = false;
    console.warn(`[Database] Primary MongoDB URI connection failed: ${error.message}`);

    // Disconnect any active/stalled state before attempting fallback connection
    try {
      await mongoose.disconnect();
    } catch {}

    // Fallback 1 (Non-production only): Try unauthenticated local MongoDB at mongodb://127.0.0.1:27017/sentinelx
    if (env.NODE_ENV !== 'production') {
      try {
        console.log('[Database] Attempting connection to local standalone MongoDB at mongodb://127.0.0.1:27017/sentinelx...');
        await mongoose.connect('mongodb://127.0.0.1:27017/sentinelx', {
          serverSelectionTimeoutMS: 2000,
        });
        isConnected = true;
        console.log('[Database] Connected to local standalone MongoDB at mongodb://127.0.0.1:27017/sentinelx');

        // Seed default accounts if database is fresh
        const { runSeed } = await import('../scripts/seed.js');
        await runSeed();
        return;
      } catch (localErr: any) {
        lastError = localErr;
        console.warn(`[Database] Local standalone MongoDB connection failed: ${localErr.message}`);
        try {
          await mongoose.disconnect();
        } catch {}
      }
    }

    // Fallback 2: In development or test, spawn a local MongoMemoryServer
    if (env.NODE_ENV === 'development' || env.NODE_ENV === 'test') {
      try {
        console.log('[Database] Spawning local development MongoDB server (MongoMemoryServer)...');
        const { MongoMemoryServer } = await import('mongodb-memory-server');
        if (!memoryServer) {
          const memDbPath = path.resolve(process.cwd(), '.mongo_data', `mem-dev-${process.pid}-${Date.now()}`);
          fs.mkdirSync(memDbPath, { recursive: true });
          memoryServer = await MongoMemoryServer.create({
            instance: {
              dbName: 'sentinelx',
              dbPath: memDbPath,
            },
          });
        }
        const fallbackUri = memoryServer.getUri();
        await mongoose.connect(fallbackUri, {
          serverSelectionTimeoutMS: 3000,
        });
        isConnected = true;
        console.log(`[Database] Local development MongoDB active and connected at ${fallbackUri}`);

        // Seed initial roles, administrator accounts ('admin' and configured ADMIN_INITIAL_USERNAME)
        const { runSeed } = await import('../scripts/seed.js');
        await runSeed();
        console.log('[Database] Database automatically seeded with administrative credentials.');
        return;
      } catch (memErr: any) {
        lastError = memErr;
        console.error('[Database] Failed to initialize local development MongoDB:', memErr.message);
        try {
          await mongoose.disconnect();
        } catch {}
      }
    }
  }

  if ((mongoose.connection.readyState as number) !== 1) {
    throw new Error(
      `Failed to initialize MongoDB connection: ${lastError?.message || 'Connection could not be established'}`
    );
  }
}

export function getDatabaseHealth(): { status: 'connected' | 'disconnected' | 'connecting'; readyState: number } {
  const readyState = mongoose.connection.readyState;
  let status: 'connected' | 'disconnected' | 'connecting' = 'disconnected';

  if (readyState === 1) {
    status = 'connected';
  } else if (readyState === 2) {
    status = 'connecting';
  }

  return { status, readyState };
}

export async function disconnectDatabase(): Promise<void> {
  isShuttingDown = true;
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    console.log('[Database] MongoDB disconnected cleanly.');
  }
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
    console.log('[Database] Local development MongoDB stopped.');
  }
}
