import type { NextRequest } from 'next/server';

// Simple in-memory rate limiting (resets on server restart)
// For production, consider using Redis or Upstash
const WINDOW = 60 * 1000; // 1 minute
const buckets = new Map<string, { count: number; resetTime: number }>();

/** True once `key` has been seen more than `max` times in the current minute. */
export function isRateLimited(key: string, max: number): boolean {
  const now = Date.now();
  const record = buckets.get(key);

  if (!record || now > record.resetTime) {
    buckets.set(key, { count: 1, resetTime: now + WINDOW });
    return false;
  }

  if (record.count >= max) {
    return true;
  }

  record.count++;
  return false;
}

/** The caller's IP, used for rate limiting only; it is never stored. */
export const clientIp = (request: NextRequest) =>
  request.headers.get('x-forwarded-for')?.split(',')[0] ||
  request.headers.get('x-real-ip') ||
  'unknown';
