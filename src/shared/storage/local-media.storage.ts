import { mkdir, unlink } from 'node:fs/promises';
import path from 'node:path';

/**
 * Local-disk media storage.
 *
 * Uploaded images live under `<repo>/images/<folder>/<file>` and are exposed
 * at `/images/<folder>/<file>`. The database stores the public path (relative,
 * not absolute) so the API can move between hosts without rewriting records.
 */
export const MEDIA_ROOT = path.resolve(process.cwd(), 'images');
export const PUBLIC_MEDIA_PREFIX = '/images';

export const MEDIA_FOLDERS = {
  avatars: 'avatars',
  cars: 'cars',
} as const;

export type MediaFolder = (typeof MEDIA_FOLDERS)[keyof typeof MEDIA_FOLDERS];

export function mediaDirectory(folder: MediaFolder): string {
  return path.join(MEDIA_ROOT, folder);
}

export function publicMediaPath(folder: MediaFolder, filename: string): string {
  return `${PUBLIC_MEDIA_PREFIX}/${folder}/${filename}`;
}

/** Creates every managed folder. Safe to call repeatedly. */
export async function ensureMediaDirectories(): Promise<void> {
  await Promise.all(
    Object.values(MEDIA_FOLDERS).map((folder) =>
      mkdir(mediaDirectory(folder), { recursive: true }),
    ),
  );
}

/**
 * Deletes a previously stored local image. Ignores remote URLs and missing
 * files so callers can replace/remove media without extra branching.
 */
export async function deleteLocalMedia(publicPath: string | null | undefined): Promise<void> {
  if (!publicPath || !publicPath.startsWith(`${PUBLIC_MEDIA_PREFIX}/`)) return;

  const relative = publicPath.slice(PUBLIC_MEDIA_PREFIX.length + 1);
  const target = path.resolve(MEDIA_ROOT, relative);

  // Never allow a crafted path to escape the media root.
  if (target !== MEDIA_ROOT && !target.startsWith(`${MEDIA_ROOT}${path.sep}`)) return;

  try {
    await unlink(target);
  } catch {
    // Already gone / never existed — nothing to clean up.
  }
}
