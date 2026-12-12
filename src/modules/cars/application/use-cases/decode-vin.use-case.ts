import { AppError } from '../../../../shared/errors/app-error.js';
import type { VinService } from '../../infrastructure/services/vin-service.js';
import type { VinDecodeResult } from '../../domain/value-objects/vin-decode-result.vo.js';

const VIN_LENGTH = 17;
const VIN_INVALID_CHARS = /[IOQ]/;

export class DecodeVinUseCase {
  constructor(private readonly vinService: VinService) {}

  async execute(vin: string): Promise<VinDecodeResult> {
    const normalized = vin.trim().toUpperCase();

    if (normalized.length !== VIN_LENGTH) {
      throw new AppError(
        `VIN must be exactly ${VIN_LENGTH} characters`,
        422,
        'INVALID_VIN_FORMAT',
        [{ field: 'vin', message: `VIN must be exactly ${VIN_LENGTH} characters` }],
      );
    }

    if (!/^[A-Z0-9]+$/.test(normalized)) {
      throw new AppError(
        'VIN must contain only letters and numbers',
        422,
        'INVALID_VIN_FORMAT',
        [{ field: 'vin', message: 'VIN must contain only letters and numbers' }],
      );
    }

    if (VIN_INVALID_CHARS.test(normalized)) {
      throw new AppError(
        'VIN cannot contain the letters I, O, or Q',
        422,
        'INVALID_VIN_FORMAT',
        [{ field: 'vin', message: 'VIN cannot contain the letters I, O, or Q' }],
      );
    }

    return this.vinService.decode(normalized);
  }
}
