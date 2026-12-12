import type { Express, RequestHandler } from 'express';
import express from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';

import { carPartIdParamSchema } from '../../src/modules/cars/application/dto/car-part.schema.js';
import type { CarPartController } from '../../src/modules/cars/presentation/controllers/car-part.controller.js';
import { buildCarPartRouter } from '../../src/modules/cars/presentation/routes/car-part.routes.js';

const CAR_ID = '507f1f77bcf86cd799439011';
const PART_ID = 'engine';
const USER_ID = 'user-1';

describe('car-part route params validation', () => {
  let app: Express;
  let captured: Array<{ carId?: unknown; partId?: unknown }>;

  beforeEach(() => {
    captured = [];

    // Stub the controller so the test observes exactly what the validate()
    // middleware leaves in req.params before the real controller runs.
    const capture: RequestHandler = (req, res) => {
      captured.push({ carId: req.params.carId, partId: req.params.partId });
      res.status(200).json({ success: true });
    };

    const authenticate: RequestHandler = (req, _res, next) => {
      req.user = { id: USER_ID, email: 'test@autivo.test' };
      next();
    };
    const rateLimiter: RequestHandler = (_req, _res, next) => next();

    app = express();
    app.use(express.json());
    app.use(
      '/api/v1/cars/:carId/parts',
      buildCarPartRouter({
        controller: {
          listByCar: capture,
          getPartStatus: capture,
          upsert: capture,
          delete: capture,
        } as unknown as CarPartController,
        authenticate,
        rateLimiter,
      }),
    );
  });

  it('passes carId and partId to GET /:partId', async () => {
    const response = await request(app).get(`/api/v1/cars/${CAR_ID}/parts/${PART_ID}`);

    expect(response.status).toBe(200);
    expect(captured.at(-1)).toEqual({ carId: CAR_ID, partId: PART_ID });
  });

  it('passes carId and partId to PUT /:partId', async () => {
    const response = await request(app)
      .put(`/api/v1/cars/${CAR_ID}/parts/${PART_ID}`)
      .send({ status: 'original' });

    expect(response.status).toBe(200);
    expect(captured.at(-1)).toEqual({ carId: CAR_ID, partId: PART_ID });
  });

  it('passes carId and partId to DELETE /:partId', async () => {
    const response = await request(app).delete(`/api/v1/cars/${CAR_ID}/parts/${PART_ID}`);

    expect(response.status).toBe(200);
    expect(captured.at(-1)).toEqual({ carId: CAR_ID, partId: PART_ID });
  });

  it('requires a non-empty carId and keeps the existing partId validation', () => {
    expect(carPartIdParamSchema.safeParse({ carId: CAR_ID, partId: PART_ID }).success).toBe(true);
    expect(carPartIdParamSchema.safeParse({ carId: '', partId: PART_ID }).success).toBe(false);
    expect(carPartIdParamSchema.safeParse({ carId: CAR_ID, partId: 'not-a-part' }).success).toBe(
      false,
    );
  });
});
