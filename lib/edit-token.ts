import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

/* Whoever places a stone is handed a random token for it. Their browser keeps it in memory, so until they reload
   the page they can move the stone or take it back; after that nobody can. Only the token's hash is stored. */

/** How long after a note is written its stone can still be moved or removed. */
export const EDIT_WINDOW_MINUTES = 60;

export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

export function newEditToken() {
  const token = randomBytes(24).toString('base64url');
  return { token, hash: hashToken(token) };
}

export function tokenMatches(token: unknown, storedHash: string | null): boolean {
  if (typeof token !== 'string' || !token || !storedHash) return false;
  const given = Buffer.from(hashToken(token)), stored = Buffer.from(storedHash);
  return given.length === stored.length && timingSafeEqual(given, stored);
}
