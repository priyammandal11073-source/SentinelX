import mongoose from 'mongoose';
import { env } from './env.js';
import '../models/index.js';

let isConnected = false;
let listenersRegistered = false;
let reconnectTimer: NodeJS.Timeout | null = null;

export async function connectDatabase(): Promise<void> {
  if (mongoose.connection.readyState === 1) {
    isConnected = true;
    return;
  }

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
    });
  }

  try {
    await mongoose.connect(env.MONGO_URI, {
      serverSelectionTimeoutMS: 5000,
    });
  } catch (error: any) {
    isConnected = false;
    console.error(`[Database] Initial MongoDB connection failed: ${error.message}`);
    console.warn('[Database] Will retry connection in 5 seconds...');
    if (!reconnectTimer) {
      reconnectTimer = setTimeout(() => {
        reconnectTimer = null;
        if (mongoose.connection.readyState !== 1) {
          connectDatabase().catch(() => {});
        }
      }, 5000);
    }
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
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    console.log('[Database] MongoDB disconnected cleanly.');
  }
}
