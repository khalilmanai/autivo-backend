import mongoose from 'mongoose';

import { logger } from '../infrastructure/logging/logger.js';

export async function connectDatabase(uri: string): Promise<void> {
  try {
    await mongoose.connect(uri);
    logger.info(`MongoDB connected [db=${mongoose.connection.name}]`);
    await dropLegacyCarIndex();
  } catch (error) {
    logger.error('MongoDB connection failed', error);
    throw error;
  }
}

async function dropLegacyCarIndex(): Promise<void> {
  try {
    await mongoose.connection.collection('cars').dropIndex('vin_1_ownerId_1');
    logger.info('Dropped legacy sparse index vin_1_ownerId_1 on cars');
  } catch {
    // Index does not exist (fresh DB or already migrated) — nothing to do.
  }
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    logger.info('MongoDB disconnected');
  }
}
