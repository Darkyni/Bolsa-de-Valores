export type ProposalStatus = 'pending_review' | 'approved' | 'rejected' | 'implemented' | 'rolled_back';
export type ProposalLifecycleAction = 'mark_implemented' | 'mark_rolled_back';

export function validateImplementationReference(value: string): boolean {
  if (!value || value.length > 300) return false;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.hostname !== 'github.com' || url.username || url.password) return false;
    return /^\/Darkyni\/Bolsa-de-Valores\/(?:pull\/\d+|commit\/[a-f0-9]{7,40})\/?$/.test(url.pathname);
  } catch {
    return false;
  }
}

export function nextProposalStatus(status: ProposalStatus, action: ProposalLifecycleAction): ProposalStatus | null {
  if (status === 'approved' && action === 'mark_implemented') return 'implemented';
  if (status === 'implemented' && action === 'mark_rolled_back') return 'rolled_back';
  return null;
}
