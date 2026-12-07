import { timingSafeEqual } from 'node:crypto';
export function isAuthorizedCronRequest(authorization: string | null, secret: string | undefined): boolean {
  if (!secret || secret.length < 32 || !authorization) return false;
  const value = authorization.replace(/^Bearer\s+/i, '').trim();
  if (!value || value.length !== secret.length) return false;
  return timingSafeEqual(Buffer.from(value), Buffer.from(secret));
}
