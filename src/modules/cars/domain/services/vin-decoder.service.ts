import type { VinDecodeResult } from '../value-objects/vin-decode-result.vo.js';

export interface VinDecoderService {
  decode(vin: string): Promise<VinDecodeResult>;
}
