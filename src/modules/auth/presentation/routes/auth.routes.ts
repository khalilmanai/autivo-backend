import { Router, type RequestHandler } from 'express';

import { asyncHandler } from '../../../../shared/utils/async-handler.util.js';
import { validate } from '../../../../shared/middleware/validate.middleware.js';
import type { AuthController } from '../controllers/auth.controller.js';
import {
  forgotPasswordSchema,
  googleSignInSchema,
  loginSchema,
  logoutSchema,
  refreshSchema,
  registerSchema,
  resetPasswordSchema,
} from '../validators/auth.validators.js';

export interface AuthRouterDeps {
  controller: AuthController;
  authenticate: RequestHandler;
  rateLimiter: RequestHandler;
}

export function buildAuthRouter(deps: AuthRouterDeps): Router {
  const router = Router();

  /**
   * @swagger
   * /auth/register:
   *   post:
   *     tags: [Authentication]
   *     summary: Register a new account
   *     description: |
   *       Creates a new user account with the provided credentials.
   *       Returns the user profile and a token pair (access + refresh).
   *       The account is immediately usable after registration.
   *     operationId: registerUser
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/RegisterBody'
   *     responses:
   *       201:
   *         description: Account created successfully
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 success:
   *                   type: boolean
   *                   example: true
   *                 data:
   *                   $ref: '#/components/schemas/AuthResult'
   *       409:
   *         description: Email already registered
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
   *             example:
   *               success: false
   *               error:
   *                 code: EMAIL_ALREADY_EXISTS
   *                 message: An account with this email already exists
   *       422:
   *         description: Validation error
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
   *       429:
   *         description: Rate limit exceeded
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
   *             example:
   *               success: false
   *               error:
   *                 code: RATE_LIMIT_EXCEEDED
   *                 message: Too many requests from this address. Please slow down and try again later.
   */
  router.post(
    '/register',
    deps.rateLimiter,
    validate({ body: registerSchema }),
    asyncHandler(deps.controller.register),
  );

  /**
   * @swagger
   * /auth/login:
   *   post:
   *     tags: [Authentication]
   *     summary: Log in with credentials
   *     description: |
   *       Authenticates a user with email and password.
   *       Returns the user profile and a token pair (access + refresh).
   *       The error response is identical for unknown emails, wrong passwords,
   *       and deactivated accounts (anti-enumeration protection).
   *     operationId: loginUser
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/LoginBody'
   *     responses:
   *       200:
   *         description: Authentication successful
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 success:
   *                   type: boolean
   *                   example: true
   *                 data:
   *                   $ref: '#/components/schemas/AuthResult'
   *       401:
   *         description: Invalid credentials
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
   *             example:
   *               success: false
   *               error:
   *                 code: INVALID_CREDENTIALS
   *                 message: Invalid email or password
   *       422:
   *         description: Validation error
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
   *       429:
   *         description: Rate limit exceeded
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
   *             example:
   *               success: false
   *               error:
   *                 code: RATE_LIMIT_EXCEEDED
   *                 message: Too many requests from this address. Please slow down and try again later.
   */
  router.post(
    '/login',
    deps.rateLimiter,
    validate({ body: loginSchema }),
    asyncHandler(deps.controller.login),
  );

  /**
   * @swagger
   * /auth/me:
   *   get:
   *     tags: [Authentication]
   *     summary: Get current user profile
   *     description: |
   *       Returns the authenticated user's profile.
   *       Requires a valid Bearer access token.
   *       The user is loaded fresh from the database on each request.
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
   *         description: Authentication required or invalid token
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
   *             examples:
   *               missing:
   *                 summary: No token provided
   *                 value:
   *                   success: false
   *                   error:
   *                     code: AUTHENTICATION_REQUIRED
   *                     message: Authentication required. Provide a Bearer access token.
   *               invalid:
   *                 summary: Invalid or expired token
   *                 value:
   *                   success: false
   *                   error:
   *                     code: INVALID_ACCESS_TOKEN
   *                     message: Invalid access token
   *       403:
   *         description: Account has been deactivated
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
   *             example:
   *               success: false
   *               error:
   *                 code: ACCOUNT_INACTIVE
   *                 message: This account has been deactivated
   */
  router.get('/me', deps.authenticate, asyncHandler(deps.controller.me));

  /**
   * @swagger
   * /auth/refresh:
   *   post:
   *     tags: [Authentication]
   *     summary: Refresh token pair
   *     description: |
   *       Rotates the refresh token: revokes the old session and issues a new
   *       access/refresh token pair. If a revoked token is presented (reuse detected),
   *       ALL sessions for that user are revoked immediately (theft protection).
   *     operationId: refreshTokens
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/RefreshBody'
   *     responses:
   *       200:
   *         description: Token pair refreshed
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
   *                     tokens:
   *                       $ref: '#/components/schemas/AuthTokens'
   *       401:
   *         description: Invalid refresh token
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
   *             examples:
   *               invalid:
   *                 summary: Invalid or expired refresh token
   *                 value:
   *                   success: false
   *                   error:
   *                     code: INVALID_REFRESH_TOKEN
   *                     message: Invalid refresh token
   *               reuse:
   *                 summary: Reuse detected (all sessions revoked)
   *                 value:
   *                   success: false
   *                   error:
   *                     code: REFRESH_TOKEN_REUSE_DETECTED
   *                     message: Invalid refresh token
   *       422:
   *         description: Validation error
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
   *       429:
   *         description: Rate limit exceeded
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
   *             example:
   *               success: false
   *               error:
   *                 code: RATE_LIMIT_EXCEEDED
   *                 message: Too many requests from this address. Please slow down and try again later.
   */
  router.post(
    '/refresh',
    deps.rateLimiter,
    validate({ body: refreshSchema }),
    asyncHandler(deps.controller.refresh),
  );

  /**
   * @swagger
   * /auth/logout:
   *   post:
   *     tags: [Authentication]
   *     summary: Log out
   *     description: |
   *       Revokes the presented refresh token session. This operation is idempotent:
   *       logging out with an unknown, expired, or absent refresh token still returns
   *       success, as the end state ("no active session") is identical.
   *     operationId: logoutUser
   *     requestBody:
   *       required: false
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/LogoutBody'
   *     responses:
   *       200:
   *         description: Logged out successfully
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 success:
   *                   type: boolean
   *                   example: true
   *                 data:
   *                   $ref: '#/components/schemas/MessageResponse'
   *       429:
   *         description: Rate limit exceeded
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
   *             example:
   *               success: false
   *               error:
   *                 code: RATE_LIMIT_EXCEEDED
   *                 message: Too many requests from this address. Please slow down and try again later.
   */
  router.post(
    '/logout',
    deps.rateLimiter,
    validate({ body: logoutSchema }),
    asyncHandler(deps.controller.logout),
  );

  /**
   * @swagger
   * /auth/forgot-password:
   *   post:
   *     tags: [Authentication]
   *     summary: Request a password reset
   *     description: |
   *       Sends a password reset token for the given email address.
   *       The response is identical whether or not the email exists in the system
   *       (anti-enumeration protection). Existing reset tokens for the user are
   *       invalidated before issuing a new one.
   *     operationId: forgotPassword
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/ForgotPasswordBody'
   *     responses:
   *       200:
   *         description: Reset email sent (if account exists)
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 success:
   *                   type: boolean
   *                   example: true
   *                 data:
   *                   $ref: '#/components/schemas/MessageResponse'
   *       422:
   *         description: Validation error
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
   *       429:
   *         description: Rate limit exceeded
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
   *             example:
   *               success: false
   *               error:
   *                 code: RATE_LIMIT_EXCEEDED
   *                 message: Too many requests from this address. Please slow down and try again later.
   */
  router.post(
    '/forgot-password',
    deps.rateLimiter,
    validate({ body: forgotPasswordSchema }),
    asyncHandler(deps.controller.forgotPassword),
  );

  /**
   * @swagger
   * /auth/reset-password:
   *   post:
   *     tags: [Authentication]
   *     summary: Reset password with token
   *     description: |
   *       Resets the user's password using a valid, single-use reset token.
   *       After a successful reset, all existing refresh token sessions for the
   *       user are revoked (the user must log in again with the new password).
   *     operationId: resetPassword
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/ResetPasswordBody'
   *     responses:
   *       200:
   *         description: Password reset successfully
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 success:
   *                   type: boolean
   *                   example: true
   *                 data:
   *                   $ref: '#/components/schemas/MessageResponse'
   *       401:
   *         description: Invalid or expired reset token
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
   *             example:
   *               success: false
   *               error:
   *                 code: INVALID_PASSWORD_RESET_TOKEN
   *                 message: Password reset link is invalid or has expired
   *       422:
   *         description: Validation error
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
   *       429:
   *         description: Rate limit exceeded
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
   *             example:
   *               success: false
   *               error:
   *                 code: RATE_LIMIT_EXCEEDED
   *                 message: Too many requests from this address. Please slow down and try again later.
   */
  router.post(
    '/reset-password',
    deps.rateLimiter,
    validate({ body: resetPasswordSchema }),
    asyncHandler(deps.controller.resetPassword),
  );

  /**
   * @swagger
   * /auth/google:
   *   post:
   *     tags: [Authentication]
   *     summary: Sign in with Google
   *     description: Authenticates or creates a user using a Google ID token. If an account with the same email exists (local), it links the Google account.
   *     operationId: googleSignIn
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required: [idToken]
   *             properties:
   *               idToken:
   *                 type: string
   *                 description: Google ID token obtained from expo-auth-session
   *               preferences:
   *                 $ref: '#/components/schemas/UserPreferences'
   *     responses:
   *       200:
   *         description: Authentication successful
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 success:
   *                   type: boolean
   *                   example: true
   *                 data:
   *                   $ref: '#/components/schemas/AuthResult'
   *       401:
   *         description: Invalid Google token
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
   *       429:
   *         description: Rate limit exceeded
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
   */
  router.post(
    '/google',
    deps.rateLimiter,
    validate({ body: googleSignInSchema }),
    asyncHandler(deps.controller.googleSignIn),
  );

  return router;
}
