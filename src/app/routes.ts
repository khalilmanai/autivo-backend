import { Router } from 'express';

import type { Container } from './container.js';
import { buildAuthRouter } from '../modules/auth/presentation/routes/auth.routes.js';
import { buildUserRouter } from '../modules/users/presentation/routes/user.routes.js';
import { buildCarRouter } from '../modules/cars/presentation/routes/car.routes.js';
import { buildCarPartRouter } from '../modules/cars/presentation/routes/car-part.routes.js';
import { buildMaintenanceRouter } from '../modules/cars/presentation/routes/maintenance.routes.js';
import { buildVehicleCatalogRouter } from '../modules/cars/presentation/routes/vehicle-catalog.routes.js';
import { asyncHandler } from '../shared/utils/async-handler.util.js';
import { sendSuccess } from '../shared/utils/api-response.util.js';

export function buildApiRouter(container: Container): Router {
  const apiRouter = Router();

  apiRouter.get('/health', (_req, res) => {
    /**
     * @swagger
     * /health:
     *   get:
     *     tags: [Health]
     *     summary: Health check
     *     description: Returns service status and current timestamp. Used for liveness probes and monitoring.
     *     operationId: getHealth
     *     responses:
     *       200:
     *         description: Service is running
     *         content:
     *           application/json:
     *             schema:
     *               type: object
     *               properties:
     *                 success:
     *                   type: boolean
     *                   example: true
     *                 data:
     *                   $ref: '#/components/schemas/HealthResponse'
     */
    sendSuccess(res, {
      status: 'up',
      service: 'autivo-backend',
      timestamp: new Date().toISOString(),
    });
  });

  // ---- Auth module ----
  apiRouter.use(
    '/auth',
    buildAuthRouter({
      controller: container.authController,
      authenticate: container.authenticate,
      rateLimiter: container.authRateLimiter,
    }),
  );

  // ---- Users module ----
  apiRouter.use(
    '/users',
    buildUserRouter({
      controller: container.userController,
      authenticate: container.authenticate,
      rateLimiter: container.writeRateLimiter,
    }),
  );

  // ---- VIN Decode (must be before /cars/:id to avoid param conflict) ----
  apiRouter.post(
    '/cars/decode-vin',
    container.authenticate,
    container.writeRateLimiter,
    asyncHandler(container.vinDecodeController.decode),
  );

  // ---- Cars module ----
  apiRouter.use(
    '/cars',
    buildCarRouter({
      controller: container.carController,
      authenticate: container.authenticate,
      rateLimiter: container.writeRateLimiter,
    }),
  );

  // ---- Car Parts sub-module (nested under /cars/:carId/parts) ----
  apiRouter.use(
    '/cars/:carId/parts',
    buildCarPartRouter({
      controller: container.carPartController,
      authenticate: container.authenticate,
      rateLimiter: container.writeRateLimiter,
    }),
  );

  // ---- Maintenance sub-module (nested under /cars/:carId/maintenance) ----
  apiRouter.use(
    '/cars/:carId/maintenance',
    buildMaintenanceRouter({
      controller: container.maintenanceController,
      authenticate: container.authenticate,
      rateLimiter: container.writeRateLimiter,
    }),
  );

  // ---- Vehicle catalog (makes, models, configurations) ----
  apiRouter.use(
    '/vehicles',
    buildVehicleCatalogRouter({
      controller: container.vehicleCatalogController,
      authenticate: container.authenticate,
    }),
  );

  return apiRouter;
}
