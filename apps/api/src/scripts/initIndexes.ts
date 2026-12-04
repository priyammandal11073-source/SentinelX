/**
 * SentinelX Database Index Initialization & Synchronization Script
 *
 * Ensures all collection indexes (compound, unique, analytical, and TTL)
 * across all 23 platform schemas are explicitly built and synchronized in MongoDB.
 */

import mongoose from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { registerAllModels } from '../models/index.js';

export async function initializeIndexes(): Promise<{
  success: boolean;
  totalModels: number;
  syncedModels: number;
  failedModels: { name: string; error: string }[];
}> {
  console.log('[Indexes] Initializing SentinelX MongoDB schema indexes...');

  registerAllModels();

  const modelNames = mongoose.modelNames();
  console.log(`[Indexes] Discovered ${modelNames.length} registered models.`);

  let syncedModels = 0;
  const failedModels: { name: string; error: string }[] = [];

  for (const name of modelNames) {
    try {
      const model = mongoose.model(name);
      console.log(`[Indexes] Synchronizing indexes for collection '${model.collection.name}' (${name})...`);
      await model.syncIndexes();
      
      const indexes = await model.collection.indexes();
      const indexNames = indexes.map((idx: any) => idx.name || Object.keys(idx.key).join('_')).join(', ');
      console.log(`[Indexes]  ✓ '${model.collection.name}' has ${indexes.length} active index(es): [${indexNames}]`);
      syncedModels++;
    } catch (err: any) {
      console.error(`[Indexes]  ✗ Failed to synchronize indexes for '${name}':`, err.message);
      failedModels.push({ name, error: err.message });
    }
  }

  const isSuccess = failedModels.length === 0;
  console.log('\n================================================================================');
  console.log(`[Indexes] Summary: ${syncedModels}/${modelNames.length} models synchronized successfully.`);
  if (failedModels.length > 0) {
    console.warn(`[Indexes] Warnings/Failures: ${failedModels.length} models encountered errors.`);
  } else {
    console.log('[Indexes] All database indexes verified and consistent.');
  }
  console.log('================================================================================\n');

  return {
    success: isSuccess,
    totalModels: modelNames.length,
    syncedModels,
    failedModels,
  };
}

// Execute directly if run via CLI
if (process.argv[1]?.includes('initIndexes')) {
  (async () => {
    try {
      await connectDatabase();
      const result = await initializeIndexes();
      await disconnectDatabase();
      process.exit(result.success ? 0 : 1);
    } catch (err) {
      console.error('[Indexes] Fatal execution error:', err);
      process.exit(1);
    }
  })();
}
