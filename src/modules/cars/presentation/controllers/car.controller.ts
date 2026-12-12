import type { Request, Response } from 'express';

import type { CreateCarUseCase } from '../../application/use-cases/create-car.use-case.js';
import type { GetCarUseCase } from '../../application/use-cases/get-car.use-case.js';
import type { ListCarsUseCase } from '../../application/use-cases/list-cars.use-case.js';
import type { UpdateCarUseCase } from '../../application/use-cases/update-car.use-case.js';
import type { DeleteCarUseCase } from '../../application/use-cases/delete-car.use-case.js';
import type { CreateCarInput, UpdateCarInput } from '../../application/dto/car-create.schema.js';
import { UnauthorizedError, ValidationError } from '../../../../shared/errors/index.js';
import { sendSuccess } from '../../../../shared/utils/api-response.util.js';
import {
  deleteLocalMedia,
  publicMediaPath,
} from '../../../../shared/storage/local-media.storage.js';

interface CarControllerDeps {
  createCarUseCase: CreateCarUseCase;
  getCarUseCase: GetCarUseCase;
  listCarsUseCase: ListCarsUseCase;
  updateCarUseCase: UpdateCarUseCase;
  deleteCarUseCase: DeleteCarUseCase;
}

/**
 * Thin HTTP adapter for the Cars module.
 * Translates requests into use-case commands and wraps results in the standard envelope.
 */
export class CarController {
  constructor(private readonly deps: CarControllerDeps) {}

  create = async (req: Request, res: Response): Promise<void> => {
    const userId = this.requireUserId(req);
    const body = req.body as CreateCarInput;
    const car = await this.deps.createCarUseCase.execute({ ...body, ownerId: userId });
    sendSuccess(res, { car }, 201);
  };

  getCar = async (req: Request, res: Response): Promise<void> => {
    const userId = this.requireUserId(req);
    const id = req.params.id as string;
    const car = await this.deps.getCarUseCase.execute(id, userId);
    sendSuccess(res, { car });
  };

  listMyCars = async (req: Request, res: Response): Promise<void> => {
    const userId = this.requireUserId(req);
    const cars = await this.deps.listCarsUseCase.execute(userId);
    sendSuccess(res, { cars });
  };

  updateCar = async (req: Request, res: Response): Promise<void> => {
    const userId = this.requireUserId(req);
    const id = req.params.id as string;
    const body = req.body as UpdateCarInput;
    const car = await this.deps.updateCarUseCase.execute(id, userId, body);
    sendSuccess(res, { car });
  };

  uploadImage = async (req: Request, res: Response): Promise<void> => {
    const userId = this.requireUserId(req);
    const id = req.params.id as string;

    if (!req.file) {
      throw new ValidationError('Car image is required', [
        { field: 'image', message: 'Attach an image using the "image" field' },
      ]);
    }

    // Resolve first so ownership is enforced before anything is written.
    const current = await this.deps.getCarUseCase.execute(id, userId);
    const imagePath = publicMediaPath('cars', req.file.filename);
    const car = await this.deps.updateCarUseCase.execute(id, userId, {
      image: imagePath,
    });

    await deleteLocalMedia(current.image);
    sendSuccess(res, { car });
  };

  removeImage = async (req: Request, res: Response): Promise<void> => {
    const userId = this.requireUserId(req);
    const id = req.params.id as string;

    const current = await this.deps.getCarUseCase.execute(id, userId);
    const car = await this.deps.updateCarUseCase.execute(id, userId, {
      image: null,
    });

    await deleteLocalMedia(current.image);
    sendSuccess(res, { car });
  };

  deleteCar = async (req: Request, res: Response): Promise<void> => {
    const userId = this.requireUserId(req);
    const id = req.params.id as string;
    await this.deps.deleteCarUseCase.execute(id, userId);
    sendSuccess(res, { message: 'Car deleted successfully' });
  };

  private requireUserId(req: Request): string {
    const userId = req.user?.id;
    if (!userId) {
      throw new UnauthorizedError('Authentication required', 'AUTHENTICATION_REQUIRED');
    }
    return userId;
  }
}
