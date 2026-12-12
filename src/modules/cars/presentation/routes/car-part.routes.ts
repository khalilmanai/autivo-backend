import type { RequestHandler } from 'express';
import { Router } from 'express';

import type { CarPartController } from '../controllers/car-part.controller.js';
import { validate } from '../../../../shared/middleware/validate.middleware.js';
import { asyncHandler } from '../../../../shared/utils/async-handler.util.js';
import { upsertCarPartSchema, carPartIdParamSchema } from '../../application/dto/car-part.schema.js';

interface CarPartRouterDeps {
  controller: CarPartController;
  authenticate: RequestHandler;
  rateLimiter: RequestHandler;
}

export function buildCarPartRouter(deps: CarPartRouterDeps): Router {
  const router = Router({ mergeParams: true });

  /**
   * @swagger
   * /cars/{carId}/parts:
   *   get:
   *     tags: [Car Parts]
   *     summary: List all part statuses for a car
   *     description: Returns all tagged part statuses for the specified car. The car must belong to the authenticated user.
   *     operationId: listCarParts
   *     security:
   *       - bearerAuth: []
   *     parameters:
   *       - in: path
   *         name: carId
   *         required: true
   *         schema:
   *           type: string
   *         description: Car ID
   *     responses:
   *       200:
   *         description: List of part statuses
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
   *                     parts:
   *                       type: array
   *                       items:
   *                         $ref: '#/components/schemas/CarPartProfile'
   *       401:
   *         $ref: '#/components/schemas/ErrorResponse'
   *       403:
   *         $ref: '#/components/schemas/ErrorResponse'
   *       404:
   *         $ref: '#/components/schemas/ErrorResponse'
   */
  router.get('/', deps.authenticate, asyncHandler(deps.controller.listByCar));

  /**
   * @swagger
   * /cars/{carId}/parts/{partId}:
   *   get:
   *     tags: [Car Parts]
   *     summary: Get a specific part status
   *     description: Returns the status of a specific part zone on the car.
   *     operationId: getCarPartStatus
   *     security:
   *       - bearerAuth: []
   *     parameters:
   *       - in: path
   *         name: carId
   *         required: true
   *         schema:
   *           type: string
   *         description: Car ID
   *       - in: path
   *         name: partId
   *         required: true
   *         schema:
   *           type: string
   *           enum: [engine, battery, alternator, radiator, air-filter, oil-filter, belts, transmission, front-left-brake, front-right-brake, rear-left-brake, rear-right-brake, front-left-suspension, front-right-suspension, rear-left-suspension, rear-right-suspension, front-left-tire, front-right-tire, rear-left-tire, rear-right-tire, exhaust, fuel-system, cooling, steering, headlights, tail-lights, body-front, body-rear, interior, electrical]
   *         description: Part zone ID
   *     responses:
   *       200:
   *         description: Part status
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
   *                     part:
   *                       $ref: '#/components/schemas/CarPartProfile'
   *       401:
   *         $ref: '#/components/schemas/ErrorResponse'
   *       403:
   *         $ref: '#/components/schemas/ErrorResponse'
   *       404:
   *         $ref: '#/components/schemas/ErrorResponse'
   */
  router.get(
    '/:partId',
    deps.authenticate,
    validate({ params: carPartIdParamSchema }),
    asyncHandler(deps.controller.getPartStatus),
  );

  /**
   * @swagger
   * /cars/{carId}/parts/{partId}:
   *   put:
   *     tags: [Car Parts]
   *     summary: Upsert a part status
   *     description: Creates or updates the status of a specific part zone on the car. Uses PUT because each part zone is unique per car.
   *     operationId: upsertCarPartStatus
   *     security:
   *       - bearerAuth: []
   *     parameters:
   *       - in: path
   *         name: carId
   *         required: true
   *         schema:
   *           type: string
   *         description: Car ID
   *       - in: path
   *         name: partId
   *         required: true
   *         schema:
   *           type: string
   *           enum: [engine, battery, alternator, radiator, air-filter, oil-filter, belts, transmission, front-left-brake, front-right-brake, rear-left-brake, rear-right-brake, front-left-suspension, front-right-suspension, rear-left-suspension, rear-right-suspension, front-left-tire, front-right-tire, rear-left-tire, rear-right-tire, exhaust, fuel-system, cooling, steering, headlights, tail-lights, body-front, body-rear, interior, electrical]
   *         description: Part zone ID
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/UpsertCarPartBody'
   *     responses:
   *       200:
   *         description: Part status upserted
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
   *                     part:
   *                       $ref: '#/components/schemas/CarPartProfile'
   *       401:
   *         $ref: '#/components/schemas/ErrorResponse'
   *       403:
   *         $ref: '#/components/schemas/ErrorResponse'
   *       404:
   *         $ref: '#/components/schemas/ErrorResponse'
   *       422:
   *         $ref: '#/components/schemas/ErrorResponse'
   */
  router.put(
    '/:partId',
    deps.authenticate,
    deps.rateLimiter,
    validate({ params: carPartIdParamSchema, body: upsertCarPartSchema }),
    asyncHandler(deps.controller.upsert),
  );

  /**
   * @swagger
   * /cars/{carId}/parts/{partId}:
   *   delete:
   *     tags: [Car Parts]
   *     summary: Delete a part status
   *     description: Removes the status tag for a specific part zone, resetting it to default.
   *     operationId: deleteCarPartStatus
   *     security:
   *       - bearerAuth: []
   *     parameters:
   *       - in: path
   *         name: carId
   *         required: true
   *         schema:
   *           type: string
   *         description: Car ID
   *       - in: path
   *         name: partId
   *         required: true
   *         schema:
   *           type: string
   *           enum: [engine, battery, alternator, radiator, air-filter, oil-filter, belts, transmission, front-left-brake, front-right-brake, rear-left-brake, rear-right-brake, front-left-suspension, front-right-suspension, rear-left-suspension, rear-right-suspension, front-left-tire, front-right-tire, rear-left-tire, rear-right-tire, exhaust, fuel-system, cooling, steering, headlights, tail-lights, body-front, body-rear, interior, electrical]
   *         description: Part zone ID
   *     responses:
   *       200:
   *         description: Part status deleted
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
  router.delete(
    '/:partId',
    deps.authenticate,
    deps.rateLimiter,
    validate({ params: carPartIdParamSchema }),
    asyncHandler(deps.controller.delete),
  );

  return router;
}
