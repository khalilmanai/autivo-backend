import type { RequestHandler } from 'express';
import { Router } from 'express';

import type { CarController } from '../controllers/car.controller.js';
import { validate } from '../../../../shared/middleware/validate.middleware.js';
import { uploadCarImage } from '../../../../shared/middleware/upload.middleware.js';
import { asyncHandler } from '../../../../shared/utils/async-handler.util.js';
import { createCarSchema, updateCarSchema } from '../validators/car.validators.js';

interface CarRouterDeps {
  controller: CarController;
  authenticate: RequestHandler;
  rateLimiter: RequestHandler;
}

export function buildCarRouter(deps: CarRouterDeps): Router {
  const router = Router();

  /**
   * @swagger
   * /cars:
   *   post:
   *     tags: [Cars]
   *     summary: Create a new car
   *     description: Creates a new car for the authenticated user.
   *     operationId: createCar
   *     security:
   *       - bearerAuth: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/CreateCarBody'
   *     responses:
   *       201:
   *         description: Car created
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 success:
   *                   type: boolean
   *                 data:
   *                   type: object
   *                   properties:
   *                     car:
   *                       $ref: '#/components/schemas/CarProfile'
   *       401:
   *         $ref: '#/components/schemas/ErrorResponse'
   *       409:
   *         $ref: '#/components/schemas/ErrorResponse'
   *       422:
   *         $ref: '#/components/schemas/ErrorResponse'
   */
  router.post(
    '/',
    deps.authenticate,
    deps.rateLimiter,
    validate({ body: createCarSchema }),
    asyncHandler(deps.controller.create),
  );

  /**
   * @swagger
   * /cars:
   *   get:
   *     tags: [Cars]
   *     summary: List my cars
   *     description: Returns all cars belonging to the authenticated user.
   *     operationId: listMyCars
   *     security:
   *       - bearerAuth: []
   *     responses:
   *       200:
   *         description: List of cars
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 success:
   *                   type: boolean
   *                 data:
   *                   type: object
   *                   properties:
   *                     cars:
   *                       type: array
   *                       items:
   *                         $ref: '#/components/schemas/CarProfile'
   *       401:
   *         $ref: '#/components/schemas/ErrorResponse'
   */
  router.get('/', deps.authenticate, asyncHandler(deps.controller.listMyCars));

  /**
   * @swagger
   * /cars/{id}/image:
   *   post:
   *     tags: [Cars]
   *     summary: Upload a car photo
   *     description: Uploads a JPEG/PNG/WebP image (max 5 MB) for a car owned by the authenticated user.
   *     operationId: uploadCarImage
   *     security:
   *       - bearerAuth: []
   *     parameters:
   *       - in: path
   *         name: id
   *         required: true
   *         schema:
   *           type: string
   *     requestBody:
   *       required: true
   *       content:
   *         multipart/form-data:
   *           schema:
   *             type: object
   *             required: [image]
   *             properties:
   *               image:
   *                 type: string
   *                 format: binary
   *     responses:
   *       200:
   *         description: Updated car
   *       401:
   *         $ref: '#/components/schemas/ErrorResponse'
   *       403:
   *         $ref: '#/components/schemas/ErrorResponse'
   *       404:
   *         $ref: '#/components/schemas/ErrorResponse'
   *       422:
   *         $ref: '#/components/schemas/ErrorResponse'
   */
  router.post(
    '/:id/image',
    deps.authenticate,
    deps.rateLimiter,
    uploadCarImage,
    asyncHandler(deps.controller.uploadImage),
  );

  /**
   * @swagger
   * /cars/{id}/image:
   *   delete:
   *     tags: [Cars]
   *     summary: Remove a car photo
   *     operationId: removeCarImage
   *     security:
   *       - bearerAuth: []
   *     parameters:
   *       - in: path
   *         name: id
   *         required: true
   *         schema:
   *           type: string
   *     responses:
   *       200:
   *         description: Updated car
   *       401:
   *         $ref: '#/components/schemas/ErrorResponse'
   *       403:
   *         $ref: '#/components/schemas/ErrorResponse'
   *       404:
   *         $ref: '#/components/schemas/ErrorResponse'
   */
  router.delete(
    '/:id/image',
    deps.authenticate,
    deps.rateLimiter,
    asyncHandler(deps.controller.removeImage),
  );

  /**
   * @swagger
   * /cars/{id}:
   *   get:
   *     tags: [Cars]
   *     summary: Get car details
   *     description: Returns a single car by ID. The car must belong to the authenticated user.
   *     operationId: getCar
   *     security:
   *       - bearerAuth: []
   *     parameters:
   *       - in: path
   *         name: id
   *         required: true
   *         schema:
   *           type: string
   *         description: Car ID
   *     responses:
   *       200:
   *         description: Car details
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 success:
   *                   type: boolean
   *                 data:
   *                   type: object
   *                   properties:
   *                     car:
   *                       $ref: '#/components/schemas/CarProfile'
   *       401:
   *         $ref: '#/components/schemas/ErrorResponse'
   *       403:
   *         $ref: '#/components/schemas/ErrorResponse'
   *       404:
   *         $ref: '#/components/schemas/ErrorResponse'
   */
  router.get('/:id', deps.authenticate, asyncHandler(deps.controller.getCar));

  /**
   * @swagger
   * /cars/{id}:
   *   patch:
   *     tags: [Cars]
   *     summary: Update a car
   *     description: Partially updates a car. The car must belong to the authenticated user.
   *     operationId: updateCar
   *     security:
   *       - bearerAuth: []
   *     parameters:
   *       - in: path
   *         name: id
   *         required: true
   *         schema:
   *           type: string
   *         description: Car ID
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/UpdateCarBody'
   *     responses:
   *       200:
   *         description: Updated car
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 success:
   *                   type: boolean
   *                 data:
   *                   type: object
   *                   properties:
   *                     car:
   *                       $ref: '#/components/schemas/CarProfile'
   *       401:
   *         $ref: '#/components/schemas/ErrorResponse'
   *       403:
   *         $ref: '#/components/schemas/ErrorResponse'
   *       404:
   *         $ref: '#/components/schemas/ErrorResponse'
   *       422:
   *         $ref: '#/components/schemas/ErrorResponse'
   */
  router.patch(
    '/:id',
    deps.authenticate,
    deps.rateLimiter,
    validate({ body: updateCarSchema }),
    asyncHandler(deps.controller.updateCar),
  );

  /**
   * @swagger
   * /cars/{id}:
   *   delete:
   *     tags: [Cars]
   *     summary: Delete a car
   *     description: Permanently deletes a car. The car must belong to the authenticated user.
   *     operationId: deleteCar
   *     security:
   *       - bearerAuth: []
   *     parameters:
   *       - in: path
   *         name: id
   *         required: true
   *         schema:
   *           type: string
   *         description: Car ID
   *     responses:
   *       200:
   *         description: Car deleted
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 success:
   *                   type: boolean
   *                 data:
   *                   type: object
   *                   properties:
   *                     message:
   *                       type: string
   *       401:
   *         $ref: '#/components/schemas/ErrorResponse'
   *       403:
   *         $ref: '#/components/schemas/ErrorResponse'
   *       404:
   *         $ref: '#/components/schemas/ErrorResponse'
   */
  router.delete('/:id', deps.authenticate, deps.rateLimiter, asyncHandler(deps.controller.deleteCar));

  return router;
}
