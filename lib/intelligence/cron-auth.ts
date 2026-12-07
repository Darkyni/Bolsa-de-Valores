import { timingSafeEqual } from 'node:crypto';
export function isAuthorizedCronRequest(authorization: string | null, secret: string | undefined): boolean {
  if (!secret || secret.length < 32 || !authorization) return false;
  const value = authorization.replace(/^Bearer\s+/i, '').trim();
  if (!value) return false;
  const supplied = Buffer.from(value);
  const expected = Buffer.from(secret);
  if (supplied.length !== expected.length) return false;
  return timingSafeEqual(supplied, expected);
}
