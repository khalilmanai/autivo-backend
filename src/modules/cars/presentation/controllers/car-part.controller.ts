import type { Request, Response } from 'express';

import type { GetCarPartsUseCase } from '../../application/use-cases/get-car-parts.use-case.js';
import type { GetCarPartStatusUseCase } from '../../application/use-cases/get-car-part-status.use-case.js';
import type { UpsertCarPartStatusUseCase } from '../../application/use-cases/upsert-car-part-status.use-case.js';
import type { DeleteCarPartStatusUseCase } from '../../application/use-cases/delete-car-part-status.use-case.js';
import type { UpsertCarPartInput } from '../../application/dto/car-part.schema.js';
import { UnauthorizedError } from '../../../../shared/errors/index.js';
import { sendSuccess } from '../../../../shared/utils/api-response.util.js';

interface CarPartControllerDeps {
  getCarPartsUseCase: GetCarPartsUseCase;
  getCarPartStatusUseCase: GetCarPartStatusUseCase;
  upsertCarPartStatusUseCase: UpsertCarPartStatusUseCase;
  deleteCarPartStatusUseCase: DeleteCarPartStatusUseCase;
}

/**
 * Thin HTTP adapter for the CarPart sub-module.
 * Nested under /cars/:carId/parts — carId comes from parent router params.
 */
export class CarPartController {
  constructor(private readonly deps: CarPartControllerDeps) {}

  listByCar = async (req: Request, res: Response): Promise<void> => {
    const userId = this.requireUserId(req);
    const carId = req.params.carId as string;
    const parts = await this.deps.getCarPartsUseCase.execute(carId, userId);
    sendSuccess(res, { parts });
  };

  getPartStatus = async (req: Request, res: Response): Promise<void> => {
    const userId = this.requireUserId(req);
    const carId = req.params.carId as string;
    const partId = req.params.partId as string;
    const part = await this.deps.getCarPartStatusUseCase.execute(carId, partId, userId);
    sendSuccess(res, { part });
  };

  upsert = async (req: Request, res: Response): Promise<void> => {
    const userId = this.requireUserId(req);
    const carId = req.params.carId as string;
    const partId = req.params.partId as string;
    const body = req.body as UpsertCarPartInput;
    const part = await this.deps.upsertCarPartStatusUseCase.execute(carId, partId, userId, body);
    sendSuccess(res, { part });
  };

  delete = async (req: Request, res: Response): Promise<void> => {
    const userId = this.requireUserId(req);
    const carId = req.params.carId as string;
    const partId = req.params.partId as string;
    await this.deps.deleteCarPartStatusUseCase.execute(carId, partId, userId);
    sendSuccess(res, { message: 'Part status deleted successfully' });
  };

  private requireUserId(req: Request): string {
    const userId = req.user?.id;
    if (!userId) {
      throw new UnauthorizedError('Authentication required', 'AUTHENTICATION_REQUIRED');
    }
    return userId;
  }
}
