import type { Request, Response } from 'express';
import type { VehicleConfigRepository } from '../../domain/repositories/vehicle-config.repository.js';
import type { VehdbCatalogService } from '../../infrastructure/services/vehdb-catalog.service.js';
import { sendSuccess } from '../../../../shared/utils/api-response.util.js';
import { AppError } from '../../../../shared/errors/app-error.js';

interface VehicleCatalogControllerDeps {
  vehicleConfigRepository: VehicleConfigRepository;
  vehdbService: VehdbCatalogService | null;
}

export class VehicleCatalogController {
  constructor(private readonly deps: VehicleCatalogControllerDeps) {}

  getMakes = async (_req: Request, res: Response): Promise<void> => {
    const makes = await this.deps.vehicleConfigRepository.findDistinctMakes();
    sendSuccess(res, { makes });
  };

  getModels = async (req: Request, res: Response): Promise<void> => {
    const make = req.query.make as string;
    if (!make) {
      throw new AppError('Make parameter is required', 422, 'MISSING_PARAMETER');
    }
    const models = await this.deps.vehicleConfigRepository.findModelsByMake(make);
    sendSuccess(res, { models });
  };

  getYears = async (req: Request, res: Response): Promise<void> => {
    const make = req.query.make as string | undefined;
    const model = req.query.model as string | undefined;

    if (!make || !model) {
      throw new AppError(
        'Make and model parameters are required',
        422,
        'MISSING_PARAMETER',
      );
    }

    const years = await this.deps.vehicleConfigRepository.findYears(make, model);
    sendSuccess(res, { years });
  };

  getConfigurations = async (req: Request, res: Response): Promise<void> => {
    const make = req.query.make as string;
    const model = req.query.model as string;
    const year = Number(req.query.year);

    if (!make || !model || !year) {
      throw new AppError('Make, model, and year parameters are required', 422, 'MISSING_PARAMETER');
    }

    const configs = await this.deps.vehicleConfigRepository.findByMakeModelYear(make, model, year);
    sendSuccess(res, { configurations: configs });
  };

  getEngines = async (req: Request, res: Response): Promise<void> => {
    const make = req.query.make as string;
    const model = req.query.model as string;
    const year = Number(req.query.year);

    if (!make || !model || !year) {
      throw new AppError('Make, model, and year parameters are required', 422, 'MISSING_PARAMETER');
    }

    const engines = await this.deps.vehicleConfigRepository.findEngines(make, model, year);
    sendSuccess(res, { engines });
  };

  getTransmissions = async (req: Request, res: Response): Promise<void> => {
    const make = req.query.make as string;
    const model = req.query.model as string;
    const year = Number(req.query.year);

    if (!make || !model || !year) {
      throw new AppError('Make, model, and year parameters are required', 422, 'MISSING_PARAMETER');
    }

    const transmissions = await this.deps.vehicleConfigRepository.findTransmissions(make, model, year);
    sendSuccess(res, { transmissions });
  };

  getVehicleSpecs = async (req: Request, res: Response): Promise<void> => {
    const make = req.query.make as string;
    const model = req.query.model as string | undefined;
    const year = req.query.year ? Number(req.query.year) : undefined;

    if (!make) {
      throw new AppError('Make parameter is required', 422, 'MISSING_PARAMETER');
    }

    if (!this.deps.vehdbService || !this.deps.vehdbService.isAvailable()) {
      sendSuccess(res, { specs: [] });
      return;
    }

    const specs = await this.deps.vehdbService.searchVehicles({ make, model, year });
    sendSuccess(res, { specs });
  };
}
