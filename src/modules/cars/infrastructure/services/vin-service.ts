import type { VinProvider } from '../../domain/services/vin-provider.interface.js';
import type { VinDecodeResult } from '../../domain/value-objects/vin-decode-result.vo.js';
import { VinCacheModel } from '../models/vin-cache.model.js';
import { logger } from '../../../../infrastructure/logging/logger.js';

export class VinService {
  private readonly providers: VinProvider[];

  constructor(...providers: VinProvider[]) {
    this.providers = providers.filter((p) => p.isAvailable());
  }

  async decode(vin: string): Promise<VinDecodeResult> {
    const normalized = vin.trim().toUpperCase();

    const cached = await this.getCached(normalized);
    if (cached) {
      return cached;
    }

    for (const provider of this.providers) {
      try {
        const result = await provider.decode(normalized);
        if (result) {
          await this.cache(normalized, result, provider.name);
          return result;
        }
      } catch (err) {
        logger.warn(`VIN provider "${provider.name}" failed for ${normalized}`, { error: err });
      }
    }

    const { AppError } = await import('../../../../shared/errors/app-error.js');
    throw new AppError(
      'Could not decode this VIN. Please check and try again.',
      422,
      'VIN_DECODE_FAILED',
    );
  }

  private async getCached(vin: string): Promise<VinDecodeResult | null> {
    try {
      const doc = await VinCacheModel.findOne({ vin }).lean();
      if (doc) {
        return doc.result as unknown as VinDecodeResult;
      }
    } catch {
      // Cache read failure is non-fatal
    }
    return null;
  }

  private async cache(vin: string, result: VinDecodeResult, source: string): Promise<void> {
    try {
      await VinCacheModel.findOneAndUpdate(
        { vin },
        { vin, result, source },
        { upsert: true, new: true },
      );
    } catch {
      // Cache write failure is non-fatal
    }
  }
}
