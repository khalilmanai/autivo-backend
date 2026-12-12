import type { Request, Response } from 'express';

import type { DecodeVinUseCase } from '../../application/use-cases/decode-vin.use-case.js';
import { sendSuccess } from '../../../../shared/utils/api-response.util.js';

interface VinDecodeControllerDeps {
  decodeVinUseCase: DecodeVinUseCase;
}

export class VinDecodeController {
  constructor(private readonly deps: VinDecodeControllerDeps) {}

  decode = async (req: Request, res: Response): Promise<void> => {
    const vin = (req.body?.vin ?? req.params?.vin) as string;
    const result = await this.deps.decodeVinUseCase.execute(vin);
    sendSuccess(res, {
      vin: result.vin,
      decoded: {
        make: result.make,
        model: result.model,
        year: result.year,
        fuelType: result.fuelType,
        fuelLabel: result.fuelLabel,
        transmission: result.transmission,
        bodyClass: result.bodyClass,
        trim: result.trim,
        drivetrain: result.drivetrain,
        plantCountry: result.plantCountry,
        engineCylinders: result.engineCylinders,
        engineHP: result.engineHP,
        doors: result.doors,
        engineConfiguration: result.engineConfiguration,
        engineDisplacementL: result.engineDisplacementL,
        transmissionSpeeds: result.transmissionSpeeds,
        valveTrainDesign: result.valveTrainDesign,
        plantCity: result.plantCity,
        plantState: result.plantState,
        manufacturer: result.manufacturer,
        vehicleType: result.vehicleType,
        batteryKWh: result.batteryKWh,
        electrificationLevel: result.electrificationLevel,
        engineKw: result.engineKw ?? 0,
        displacementCc: result.displacementCc ?? 0,
      },
      missingFields: result.missingFields,
      suggestions: result.suggestions,
      source: result.source,
      confidence: result.confidence,
    });
  };
}
