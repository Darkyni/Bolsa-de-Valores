import { describe, expect, it } from 'vitest';
import { isAuthorizedCronRequest } from '../lib/intelligence/cron-auth';
describe('Krypton scheduled job authentication', () => {
  const secret = 'a'.repeat(48);
  it('accepts a correctly supplied bearer secret', () => {
    expect(isAuthorizedCronRequest(`Bearer ${secret}`, secret)).toBe(true);
  });
  it('rejects missing, short, and mismatched secrets', () => {
    expect(isAuthorizedCronRequest(null, secret)).toBe(false);
    expect(isAuthorizedCronRequest(`Bearer ${secret}`, undefined)).toBe(false);
    expect(isAuthorizedCronRequest('Bearer short', secret)).toBe(false);
    expect(isAuthorizedCronRequest(`Bearer ${'b'.repeat(48)}`, secret)).toBe(false);
    expect(isAuthorizedCronRequest(`Bearer ${'é'.repeat(48)}`, secret)).toBe(false);
  });
});
