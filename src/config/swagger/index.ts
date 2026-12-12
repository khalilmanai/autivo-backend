import type { Express } from 'express';
import swaggerJSDoc from 'swagger-jsdoc';
import swaggerUi from 'swagger-ui-express';

import { swaggerSchemas } from './schemas.js';

/**
 * Swagger/OpenAPI configuration for the Autivo API.
 *
 * Architecture:
 *   - This module is the SINGLE entry point for Swagger setup.
 *   - Call `setupSwagger(app)` from app.ts to mount the UI and JSON endpoint.
 *   - Route-level JSDoc annotations are extracted automatically via the `apis` glob.
 *   - Shared component schemas live in ./schemas.ts and are merged into the document.
 *
 * Adding a new module:
 *   1. Write @swagger JSDoc in your route file (e.g. modules/vehicles/presentation/routes/vehicles.routes.ts)
 *   2. The glob pattern in apis array picks it up automatically
 *   3. Add any new reusable schemas to ./schemas.ts
 *   4. Add a new tag entry in the `tags` array below
 */

const SWAGGER_JSON_PATH = '/docs-json';
const SWAGGER_UI_PATH = '/docs';

function buildOpenAPIDocument(): swaggerJSDoc.OAS3Definition {
  return {
    openapi: '3.0.3',
    info: {
      title: 'Autivo API',
      description:
        'Backend API for the Autivo fleet management platform.\n\n' +
        '## Authentication\n\n' +
        'Protected endpoints require a **Bearer JWT token** in the `Authorization` header.\n' +
        'Obtain tokens via `POST /auth/login` or `POST /auth/register`.\n\n' +
        '## Response Envelope\n\n' +
        'All responses follow a consistent envelope:\n' +
        '- **Success:** `{ "success": true, "data": <payload> }`\n' +
        '- **Error:** `{ "success": false, "error": { "code": "...", "message": "...", "details"? } }`\n\n' +
        '## Rate Limiting\n\n' +
        'Authentication mutation endpoints (register, login, refresh, logout, forgot-password, reset-password) ' +
        'are rate-limited. Exceeding the limit returns `429 RATE_LIMIT_EXCEEDED`.',
      version: '1.0.0',
      contact: {
        name: 'Autivo Development Team',
      },
    },
    servers: [
      {
        url: '/api/v1',
        description: 'API v1 (relative to server root)',
      },
    ],
    tags: [
      {
        name: 'Health',
        description: 'Service health and liveness checks',
      },
      {
        name: 'Authentication',
        description: 'User registration, login, token management, and password reset',
      },
      {
        name: 'Users',
        description: 'User profile, preferences, email, and password management',
      },
      {
        name: 'Cars',
        description: 'Vehicle management — create, list, update, and delete cars',
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description:
            'JWT access token obtained from login or register. ' +
            'Enter the token value only (without the "Bearer " prefix) — Swagger adds it automatically.',
        },
      },
      schemas: swaggerSchemas,
    },
  };
}

function buildSwaggerOptions(): swaggerJSDoc.OAS3Options {
  return {
    definition: buildOpenAPIDocument(),
    apis: [
      './src/app/routes.ts',
      './src/modules/*/presentation/routes/*.ts',
    ],
  };
}

/**
 * Mount Swagger UI at `/docs` and raw OpenAPI JSON at `/docs-json`.
 *
 * Call this after all route middleware and before the not-found handler.
 */
export function setupSwagger(app: Express): void {
  const spec = swaggerJSDoc(buildSwaggerOptions());

  // Swagger UI
  app.use(
    SWAGGER_UI_PATH,
    swaggerUi.serve,
    swaggerUi.setup(spec, {
      customSiteTitle: 'Autivo API Documentation',
      swaggerOptions: {
        persistAuthorization: true,
        displayRequestDuration: true,
        filter: true,
        tryItOutEnabled: true,
      },
    }),
  );

  // Raw OpenAPI JSON endpoint (for tooling consumption)
  app.get(SWAGGER_JSON_PATH, (_req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.send(spec);
  });
}
