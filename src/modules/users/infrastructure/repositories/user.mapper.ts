import { User } from '../../domain/entities/user.entity.js';
import type { UserDocument, UserDocumentProps } from '../models/user.model.js';

/** Mongo document → domain entity. */
export function toDomainEntity(document: UserDocument): User {
  return User.reconstruct({
    id: String(document._id),
    firstName: document.firstName,
    lastName: document.lastName,
    email: document.email,
    passwordHash: document.passwordHash ?? null,
    avatar: document.avatar ?? null,
    isEmailVerified: document.isEmailVerified,
    isActive: document.isActive,
    authProvider: document.authProvider ?? 'local',
    googleId: document.googleId ?? null,
    preferences: {
      language: document.preferences.language,
      distanceUnit: document.preferences.distanceUnit,
      currency: document.preferences.currency,
    },
    createdAt: document.createdAt,
    updatedAt: document.updatedAt,
  });
}

/** Domain entity → insertable document shape. */
export function toNewDocument(user: User): UserDocumentProps {
  const data = user.toPersistence();
  return {
    _id: data.id,
    firstName: data.firstName,
    lastName: data.lastName,
    email: data.email,
    passwordHash: data.passwordHash,
    avatar: data.avatar,
    isEmailVerified: data.isEmailVerified,
    isActive: data.isActive,
    authProvider: data.authProvider,
    googleId: data.googleId,
    preferences: data.preferences,
    createdAt: data.createdAt,
    updatedAt: data.updatedAt,
  };
}
