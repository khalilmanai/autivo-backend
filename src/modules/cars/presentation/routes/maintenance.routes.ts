import type { RequestHandler } from 'express';
import { Router } from 'express';

import type { MaintenanceController } from '../controllers/maintenance.controller.js';
import { validate } from '../../../../shared/middleware/validate.middleware.js';
import { asyncHandler } from '../../../../shared/utils/async-handler.util.js';
import { createMaintenanceSchema, updateMaintenanceSchema } from '../validators/maintenance.validators.js';

interface MaintenanceRouterDeps {
  controller: MaintenanceController;
  authenticate: RequestHandler;
  rateLimiter: RequestHandler;
}

export function buildMaintenanceRouter(deps: MaintenanceRouterDeps): Router {
  const router = Router({ mergeParams: true });

  /**
   * @swagger
   * /cars/{carId}/maintenance:
   *   get:
   *     tags: [Maintenance]
   *     summary: List maintenance records
   *     description: Returns all maintenance records for a car.
   *     operationId: listMaintenance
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
   *         description: List of maintenance records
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
   *                     records:
   *                       type: array
   *                       items:
   *                         $ref: '#/components/schemas/MaintenanceProfile'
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
   * /cars/{carId}/maintenance:
   *   post:
   *     tags: [Maintenance]
   *     summary: Create a maintenance record
   *     description: Creates a new maintenance record for a car.
   *     operationId: createMaintenance
   *     security:
   *       - bearerAuth: []
   *     parameters:
   *       - in: path
   *         name: carId
   *         required: true
   *         schema:
   *           type: string
   *         description: Car ID
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/CreateMaintenanceBody'
   *     responses:
   *       201:
   *         description: Maintenance record created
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
   *                     record:
   *                       $ref: '#/components/schemas/MaintenanceProfile'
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
    '/',
    deps.authenticate,
    deps.rateLimiter,
    validate({ body: createMaintenanceSchema }),
    asyncHandler(deps.controller.create),
  );

  /**
   * @swagger
   * /cars/{carId}/maintenance/{id}:
   *   get:
   *     tags: [Maintenance]
   *     summary: Get maintenance record details
   *     description: Returns a single maintenance record by ID.
   *     operationId: getMaintenance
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
   *         name: id
   *         required: true
   *         schema:
   *           type: string
   *         description: Maintenance record ID
   *     responses:
   *       200:
   *         description: Maintenance record details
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
   *                     record:
   *                       $ref: '#/components/schemas/MaintenanceProfile'
   *       401:
   *         $ref: '#/components/schemas/ErrorResponse'
   *       403:
   *         $ref: '#/components/schemas/ErrorResponse'
   *       404:
   *         $ref: '#/components/schemas/ErrorResponse'
   */
  router.get('/:id', deps.authenticate, asyncHandler(deps.controller.getOne));

  /**
   * @swagger
   * /cars/{carId}/maintenance/{id}:
   *   patch:
   *     tags: [Maintenance]
   *     summary: Update a maintenance record
   *     description: Partially updates a maintenance record.
   *     operationId: updateMaintenance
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
   *         name: id
   *         required: true
   *         schema:
   *           type: string
   *         description: Maintenance record ID
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/UpdateMaintenanceBody'
   *     responses:
   *       200:
   *         description: Updated maintenance record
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
   *                     record:
   *                       $ref: '#/components/schemas/MaintenanceProfile'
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
    validate({ body: updateMaintenanceSchema }),
    asyncHandler(deps.controller.update),
  );

  /**
   * @swagger
   * /cars/{carId}/maintenance/{id}:
   *   delete:
   *     tags: [Maintenance]
   *     summary: Delete a maintenance record
   *     description: Permanently deletes a maintenance record.
   *     operationId: deleteMaintenance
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
   *         name: id
   *         required: true
   *         schema:
   *           type: string
   *         description: Maintenance record ID
   *     responses:
   *       200:
   *         description: Maintenance record deleted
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
  router.delete('/:id', deps.authenticate, deps.rateLimiter, asyncHandler(deps.controller.delete));

  return router;
}
