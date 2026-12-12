import type { PublicUserData, User } from '../../domain/entities/user.entity.js';

export interface UserProfileDto {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  avatar: string | null;
  isEmailVerified: boolean;
  isActive: boolean;
  authProvider: PublicUserData['authProvider'];
  preferences: PublicUserData['preferences'];
  createdAt: string;
  updatedAt: string;
}

/** Entity → API-safe DTO. The password hash can never cross this boundary. */
export function toUserProfileDto(user: User): UserProfileDto {
  const data = user.toPublic();
  return {
    id: data.id,
    firstName: data.firstName,
    lastName: data.lastName,
    email: data.email,
    avatar: data.avatar,
    isEmailVerified: data.isEmailVerified,
    isActive: data.isActive,
    authProvider: data.authProvider,
    preferences: data.preferences,
    createdAt: data.createdAt.toISOString(),
    updatedAt: data.updatedAt.toISOString(),
  };
}
