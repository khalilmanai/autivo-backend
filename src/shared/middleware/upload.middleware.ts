import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';

import multer from 'multer';

import { ValidationError } from '../errors/index.js';
import {
  mediaDirectory,
  type MediaFolder,
} from '../storage/local-media.storage.js';

const MAX_FILE_BYTES = 5 * 1024 * 1024;

const ALLOWED_IMAGE_TYPES = new Map<string, string>([
  ['image/jpeg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp'],
]);

function buildImageUploader(folder: MediaFolder) {
  return multer({
    storage: multer.diskStorage({
      destination: (_req, _file, callback) => {
        const directory = mediaDirectory(folder);
        // Created synchronously so the write cannot race the first upload on a
        // fresh checkout (or in tests).
        mkdirSync(directory, { recursive: true });
        callback(null, directory);
      },
      filename: (_req, file, callback) => {
        const extension = ALLOWED_IMAGE_TYPES.get(file.mimetype);
        callback(null, `${randomUUID()}${extension ?? ''}`);
      },
    }),
    limits: { fileSize: MAX_FILE_BYTES, files: 1 },
    fileFilter: (_req, file, callback) => {
      if (!ALLOWED_IMAGE_TYPES.has(file.mimetype)) {
        callback(
          new ValidationError('Unsupported image format', [
            {
              field: 'file',
              message: 'Upload a JPEG, PNG or WebP image',
            },
          ]),
        );
        return;
      }
      callback(null, true);
    },
  });
}

const avatarUploader = buildImageUploader('avatars');
const carImageUploader = buildImageUploader('cars');

/** `multipart/form-data` field name: `avatar`. */
export const uploadAvatarImage = avatarUploader.single('avatar');

/** `multipart/form-data` field name: `image`. */
export const uploadCarImage = carImageUploader.single('image');
