import type { VinDecodeResult } from '../value-objects/vin-decode-result.vo.js';

export interface VinProvider {
  readonly name: string;
  decode(vin: string): Promise<VinDecodeResult | null>;
  isAvailable(): boolean;
}
