import type { Request, Response } from 'express';

import type { CreateMaintenanceUseCase } from '../../application/use-cases/create-maintenance.use-case.js';
import type { GetMaintenanceUseCase } from '../../application/use-cases/get-maintenance.use-case.js';
import type { ListMaintenanceUseCase } from '../../application/use-cases/list-maintenance.use-case.js';
import type { UpdateMaintenanceUseCase } from '../../application/use-cases/update-maintenance.use-case.js';
import type { DeleteMaintenanceUseCase } from '../../application/use-cases/delete-maintenance.use-case.js';
import type { CreateMaintenanceInput, UpdateMaintenanceInput } from '../../application/dto/maintenance-create.schema.js';
import { UnauthorizedError } from '../../../../shared/errors/index.js';
import { sendSuccess } from '../../../../shared/utils/api-response.util.js';

interface MaintenanceControllerDeps {
  createMaintenanceUseCase: CreateMaintenanceUseCase;
  getMaintenanceUseCase: GetMaintenanceUseCase;
  listMaintenanceUseCase: ListMaintenanceUseCase;
  updateMaintenanceUseCase: UpdateMaintenanceUseCase;
  deleteMaintenanceUseCase: DeleteMaintenanceUseCase;
}

/**
 * Thin HTTP adapter for the Maintenance sub-module.
 * Translates requests into use-case commands and wraps results in the standard envelope.
 */
export class MaintenanceController {
  constructor(private readonly deps: MaintenanceControllerDeps) {}

  listByCar = async (req: Request, res: Response): Promise<void> => {
    const userId = this.requireUserId(req);
    const carId = req.params.carId as string;
    const records = await this.deps.listMaintenanceUseCase.execute(carId, userId);
    sendSuccess(res, { records });
  };

  create = async (req: Request, res: Response): Promise<void> => {
    const userId = this.requireUserId(req);
    const carId = req.params.carId as string;
    const body = req.body as CreateMaintenanceInput;
    const record = await this.deps.createMaintenanceUseCase.execute({ ...body, carId, ownerId: userId });
    sendSuccess(res, { record }, 201);
  };

  getOne = async (req: Request, res: Response): Promise<void> => {
    const userId = this.requireUserId(req);
    const carId = req.params.carId as string;
    const id = req.params.id as string;
    const record = await this.deps.getMaintenanceUseCase.execute(carId, id, userId);
    sendSuccess(res, { record });
  };

  update = async (req: Request, res: Response): Promise<void> => {
    const userId = this.requireUserId(req);
    const carId = req.params.carId as string;
    const id = req.params.id as string;
    const body = req.body as UpdateMaintenanceInput;
    const record = await this.deps.updateMaintenanceUseCase.execute(carId, id, userId, body);
    sendSuccess(res, { record });
  };

  delete = async (req: Request, res: Response): Promise<void> => {
    const userId = this.requireUserId(req);
    const carId = req.params.carId as string;
    const id = req.params.id as string;
    await this.deps.deleteMaintenanceUseCase.execute(carId, id, userId);
    sendSuccess(res, { message: 'Maintenance record deleted successfully' });
  };

  private requireUserId(req: Request): string {
    const userId = req.user?.id;
    if (!userId) {
      throw new UnauthorizedError('Authentication required', 'AUTHENTICATION_REQUIRED');
    }
    return userId;
  }
}
