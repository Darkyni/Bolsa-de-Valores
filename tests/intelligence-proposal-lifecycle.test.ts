import { describe, expect, it } from 'vitest';
import { nextProposalStatus, validateImplementationReference } from '../lib/intelligence/proposal-lifecycle';

describe('Krypton improvement proposal lifecycle', () => {
  it('accepts only HTTPS references to a PR or commit in the existing repository', () => {
    expect(validateImplementationReference('https://github.com/Darkyni/Bolsa-de-Valores/pull/42')).toBe(true);
    expect(validateImplementationReference('https://github.com/Darkyni/Bolsa-de-Valores/commit/abcdef1234567')).toBe(true);
    expect(validateImplementationReference('http://github.com/Darkyni/Bolsa-de-Valores/pull/42')).toBe(false);
    expect(validateImplementationReference('https://example.com/Darkyni/Bolsa-de-Valores/pull/42')).toBe(false);
    expect(validateImplementationReference('https://github.com/other/repo/pull/42')).toBe(false);
  });

  it('allows only approved to implemented and implemented to rolled back', () => {
    expect(nextProposalStatus('approved', 'mark_implemented')).toBe('implemented');
    expect(nextProposalStatus('implemented', 'mark_rolled_back')).toBe('rolled_back');
    expect(nextProposalStatus('pending_review', 'mark_implemented')).toBeNull();
    expect(nextProposalStatus('rejected', 'mark_implemented')).toBeNull();
    expect(nextProposalStatus('approved', 'mark_rolled_back')).toBeNull();
  });
});
