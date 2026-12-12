import type { RequestHandler } from 'express';
import { Router } from 'express';

import type { VehicleCatalogController } from '../controllers/vehicle-catalog.controller.js';
import { asyncHandler } from '../../../../shared/utils/async-handler.util.js';

interface VehicleCatalogRouterDeps {
  controller: VehicleCatalogController;
  authenticate: RequestHandler;
}

export function buildVehicleCatalogRouter(deps: VehicleCatalogRouterDeps): Router {
  const router = Router();

  router.get('/makes', deps.authenticate, asyncHandler(deps.controller.getMakes));
  router.get('/models', deps.authenticate, asyncHandler(deps.controller.getModels));
  router.get('/years', deps.authenticate, asyncHandler(deps.controller.getYears));
  router.get('/configurations', deps.authenticate, asyncHandler(deps.controller.getConfigurations));
  router.get('/engines', deps.authenticate, asyncHandler(deps.controller.getEngines));
  router.get('/transmissions', deps.authenticate, asyncHandler(deps.controller.getTransmissions));
  router.get('/specs', deps.authenticate, asyncHandler(deps.controller.getVehicleSpecs));

  return router;
}
