import type { RequestHandler } from 'express';
import { Router } from 'express';

import type { VinDecodeController } from '../controllers/vin-decode.controller.js';
import { asyncHandler } from '../../../../shared/utils/async-handler.util.js';

interface VinDecodeRouterDeps {
  controller: VinDecodeController;
  authenticate: RequestHandler;
  rateLimiter: RequestHandler;
}

export function buildVinDecodeRouter(deps: VinDecodeRouterDeps): Router {
  const router = Router();

  /**
   * @swagger
   * /cars/decode-vin/{vin}:
   *   get:
   *     tags: [VIN Decode]
   *     summary: Decode a VIN
   *     description: Looks up vehicle information from the NHTSA database using a 17-character VIN.
   *     operationId: decodeVin
   *     security:
   *       - bearerAuth: []
   *     parameters:
   *       - in: path
   *         name: vin
   *         required: true
   *         schema:
   *           type: string
   *           minLength: 17
   *           maxLength: 17
   *         description: 17-character Vehicle Identification Number
   *     responses:
   *       200:
   *         description: VIN decoded successfully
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
   *                     decode:
   *                       $ref: '#/components/schemas/VinDecodeResult'
   *       401:
   *         $ref: '#/components/schemas/ErrorResponse'
   *       404:
   *         $ref: '#/components/schemas/ErrorResponse'
   *       422:
   *         $ref: '#/components/schemas/ErrorResponse'
   *       502:
   *         $ref: '#/components/schemas/ErrorResponse'
   */
  router.get(
    '/decode-vin/:vin',
    deps.authenticate,
    deps.rateLimiter,
    asyncHandler(deps.controller.decode),
  );

  return router;
}
