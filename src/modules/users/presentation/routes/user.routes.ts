import type { RequestHandler } from 'express';
import { Router } from 'express';

import type { UserController } from '../controllers/user.controller.js';
import { validate } from '../../../../shared/middleware/validate.middleware.js';
import { uploadAvatarImage } from '../../../../shared/middleware/upload.middleware.js';
import { asyncHandler } from '../../../../shared/utils/async-handler.util.js';
import {
  updateProfileSchema,
  updatePreferencesSchema,
  changeEmailSchema,
  changePasswordSchema,
} from '../validators/user.validators.js';

interface UserRouterDeps {
  controller: UserController;
  authenticate: RequestHandler;
  rateLimiter: RequestHandler;
}

export function buildUserRouter(deps: UserRouterDeps): Router {
  const router = Router();

  /**
   * @swagger
   * /users/me:
   *   get:
   *     tags: [Users]
   *     summary: Get current user profile
   *     description: Returns the authenticated user's full profile including preferences.
   *     operationId: getCurrentUser
   *     security:
   *       - bearerAuth: []
   *     responses:
   *       200:
   *         description: User profile
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 success:
   *                   type: boolean
   *                   example: true
   *                 data:
   *                   type: object
   *                   properties:
   *                     user:
   *                       $ref: '#/components/schemas/UserProfile'
   *       401:
   *         $ref: '#/components/schemas/ErrorResponse'
   */
  router.get('/me', deps.authenticate, asyncHandler(deps.controller.getProfile));

  /**
   * @swagger
   * /users/me:
   *   patch:
   *     tags: [Users]
   *     summary: Update current user profile
   *     description: Updates the authenticated user's first name, last name, and/or avatar. Only provided fields are updated.
   *     operationId: updateUserProfile
   *     security:
   *       - bearerAuth: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             properties:
   *               firstName:
   *                 type: string
   *                 minLength: 2
   *                 maxLength: 40
   *                 description: Updated first name
   *                 example: Ahmed
   *               lastName:
   *                 type: string
   *                 minLength: 2
   *                 maxLength: 40
   *                 description: Updated last name
   *                 example: Ben Ali
   *               avatar:
   *                 type: string
   *                 nullable: true
   *                 maxLength: 512
   *                 description: Avatar URL or null to remove
   *     responses:
   *       200:
   *         description: Updated user profile
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 success:
   *                   type: boolean
   *                   example: true
   *                 data:
   *                   type: object
   *                   properties:
   *                     user:
   *                       $ref: '#/components/schemas/UserProfile'
   *       401:
   *         $ref: '#/components/schemas/ErrorResponse'
   *       404:
   *         $ref: '#/components/schemas/ErrorResponse'
   *       422:
   *         $ref: '#/components/schemas/ErrorResponse'
   */
  router.patch(
    '/me',
    deps.authenticate,
    deps.rateLimiter,
    validate({ body: updateProfileSchema }),
    asyncHandler(deps.controller.updateProfile),
  );

  /**
   * @swagger
   * /users/me/avatar:
   *   post:
   *     tags: [Users]
   *     summary: Upload an avatar
   *     description: Uploads a JPEG/PNG/WebP image (max 5 MB) and stores it under /images/avatars.
   *     operationId: uploadAvatar
   *     security:
   *       - bearerAuth: []
   *     requestBody:
   *       required: true
   *       content:
   *         multipart/form-data:
   *           schema:
   *             type: object
   *             required: [avatar]
   *             properties:
   *               avatar:
   *                 type: string
   *                 format: binary
   *     responses:
   *       200:
   *         description: Updated user profile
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
   *                     user:
   *                       $ref: '#/components/schemas/UserProfile'
   *       401:
   *         $ref: '#/components/schemas/ErrorResponse'
   *       422:
   *         $ref: '#/components/schemas/ErrorResponse'
   */
  router.post(
    '/me/avatar',
    deps.authenticate,
    deps.rateLimiter,
    uploadAvatarImage,
    asyncHandler(deps.controller.uploadAvatar),
  );

  /**
   * @swagger
   * /users/me/avatar:
   *   delete:
   *     tags: [Users]
   *     summary: Remove the avatar
   *     operationId: removeAvatar
   *     security:
   *       - bearerAuth: []
   *     responses:
   *       200:
   *         description: Updated user profile
   *       401:
   *         $ref: '#/components/schemas/ErrorResponse'
   */
  router.delete(
    '/me/avatar',
    deps.authenticate,
    deps.rateLimiter,
    asyncHandler(deps.controller.removeAvatar),
  );

  /**
   * @swagger
   * /users/me/preferences:
   *   patch:
   *     tags: [Users]
   *     summary: Update user preferences
   *     description: Partially updates the authenticated user's language, distance unit, and/or currency preferences.
   *     operationId: updateUserPreferences
   *     security:
   *       - bearerAuth: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required: [preferences]
   *             properties:
   *               preferences:
   *                 $ref: '#/components/schemas/UserPreferences'
   *     responses:
   *       200:
   *         description: Updated user profile
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 success:
   *                   type: boolean
   *                   example: true
   *                 data:
   *                   type: object
   *                   properties:
   *                     user:
   *                       $ref: '#/components/schemas/UserProfile'
   *       401:
   *         $ref: '#/components/schemas/ErrorResponse'
   *       404:
   *         $ref: '#/components/schemas/ErrorResponse'
   *       422:
   *         $ref: '#/components/schemas/ErrorResponse'
   */
  router.patch(
    '/me/preferences',
    deps.authenticate,
    deps.rateLimiter,
    validate({ body: updatePreferencesSchema }),
    asyncHandler(deps.controller.updatePreferences),
  );

  /**
   * @swagger
   * /users/me/email:
   *   put:
   *     tags: [Users]
   *     summary: Change email address
   *     description: Changes the authenticated user's email address. Requires current password for verification.
   *     operationId: changeEmail
   *     security:
   *       - bearerAuth: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required: [newEmail, currentPassword]
   *             properties:
   *               newEmail:
   *                 type: string
   *                 format: email
   *                 description: New email address
   *                 example: newemail@example.com
   *               currentPassword:
   *                 type: string
   *                 minLength: 1
   *                 maxLength: 128
   *                 description: Current password for verification
   *     responses:
   *       200:
   *         description: Updated user profile
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 success:
   *                   type: boolean
   *                   example: true
   *                 data:
   *                   type: object
   *                   properties:
   *                     user:
   *                       $ref: '#/components/schemas/UserProfile'
   *       401:
   *         $ref: '#/components/schemas/ErrorResponse'
   *       404:
   *         $ref: '#/components/schemas/ErrorResponse'
   *       409:
   *         $ref: '#/components/schemas/ErrorResponse'
   *       422:
   *         $ref: '#/components/schemas/ErrorResponse'
   */
  router.put(
    '/me/email',
    deps.authenticate,
    deps.rateLimiter,
    validate({ body: changeEmailSchema }),
    asyncHandler(deps.controller.changeEmail),
  );

  /**
   * @swagger
   * /users/me/password:
   *   put:
   *     tags: [Users]
   *     summary: Change password
   *     description: Changes the authenticated user's password. Requires current password. All existing sessions are invalidated.
   *     operationId: changePassword
   *     security:
   *       - bearerAuth: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required: [currentPassword, newPassword]
   *             properties:
   *               currentPassword:
   *                 type: string
   *                 minLength: 1
   *                 maxLength: 128
   *                 description: Current password for verification
   *               newPassword:
   *                 type: string
   *                 minLength: 8
   *                 maxLength: 128
   *                 description: New password (8-128 chars, must contain lowercase, uppercase, digit, and special character)
   *     responses:
   *       200:
   *         description: Password changed successfully
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 success:
   *                   type: boolean
   *                   example: true
   *                 data:
   *                   type: object
   *                   properties:
   *                     message:
   *                       type: string
   *                       example: Password changed successfully. Please sign in again.
   *       401:
   *         $ref: '#/components/schemas/ErrorResponse'
   *       404:
   *         $ref: '#/components/schemas/ErrorResponse'
   *       422:
   *         $ref: '#/components/schemas/ErrorResponse'
   */
  router.put(
    '/me/password',
    deps.authenticate,
    deps.rateLimiter,
    validate({ body: changePasswordSchema }),
    asyncHandler(deps.controller.changePassword),
  );

  return router;
}
