import mongoose from 'mongoose';
import { env } from './env.js';
import '../models/index.js';

let isConnected = false;

export async function connectDatabase(): Promise<void> {
  if (isConnected) {
    return;
  }

  try {
    mongoose.connection.on('connected', () => {
      isConnected = true;
      console.log('[Database] MongoDB connection established successfully.');
    });

    mongoose.connection.on('error', (err) => {
      isConnected = false;
      console.error('[Database] MongoDB connection error:', err.message);
    });

    mongoose.connection.on('disconnected', () => {
      isConnected = false;
      console.warn('[Database] MongoDB disconnected.');
    });

    await mongoose.connect(env.MONGO_URI, {
      serverSelectionTimeoutMS: 5000,
    });
  } catch (error: any) {
    isConnected = false;
    console.error(`[Database] Initial MongoDB connection failed: ${error.message}`);
    console.warn('[Database] Running in disconnected state. Ensure MongoDB container is running via docker compose.');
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
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    console.log('[Database] MongoDB disconnected cleanly.');
  }
}
