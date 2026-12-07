import { afterEach, describe, expect, it, vi } from 'vitest';
import { getKryptonProviderStatus } from '../lib/intelligence/provider';
import { KRYPTON_AGENTS } from '../lib/intelligence/agents';
afterEach(() => vi.unstubAllEnvs());
describe('Krypton model provider', () => {
  it('reports no provider when endpoint or model is missing', () => {
    vi.stubEnv('KRYPTON_LLM_ENABLED', 'false');
    vi.stubEnv('KRYPTON_LLM_BASE_URL', '');
    vi.stubEnv('KRYPTON_LLM_MODEL', '');
    expect(getKryptonProviderStatus()).toMatchObject({ configured:false, provider:'none', supportsGeneration:false });
  });
  it('accepts an HTTPS OpenAI-compatible endpoint without exposing credentials', () => {
    vi.stubEnv('KRYPTON_LLM_ENABLED', 'true');
    vi.stubEnv('KRYPTON_LLM_BASE_URL', 'https://api.example.test/v1');
    vi.stubEnv('KRYPTON_LLM_MODEL', 'open-model');
    vi.stubEnv('KRYPTON_LLM_API_KEY', 'do-not-return-this');
    expect(getKryptonProviderStatus()).toMatchObject({ configured:true, provider:'openai-compatible', model:'open-model', endpointHost:'api.example.test', supportsGeneration:true });
    expect(JSON.stringify(getKryptonProviderStatus())).not.toContain('do-not-return-this');
  });
  it('does not activate generation without explicit opt-in', () => {
    vi.stubEnv('KRYPTON_LLM_ENABLED', 'false');
    vi.stubEnv('KRYPTON_LLM_BASE_URL', 'https://api.example.test/v1');
    vi.stubEnv('KRYPTON_LLM_MODEL', 'open-model');
    expect(getKryptonProviderStatus().configured).toBe(false);
  });
  it('rejects insecure non-local endpoints', () => {
    vi.stubEnv('KRYPTON_LLM_ENABLED', 'true');
    vi.stubEnv('KRYPTON_LLM_BASE_URL', 'http://remote.example.test/v1');
    vi.stubEnv('KRYPTON_LLM_MODEL', 'open-model');
    expect(getKryptonProviderStatus().configured).toBe(false);
  });
});
describe('Krypton agent registry', () => {
  it('declares eight specialist roles with explicit execution states', () => {
    expect(KRYPTON_AGENTS).toHaveLength(8);
    expect(KRYPTON_AGENTS.map(agent=>agent.id)).toEqual(['research','news_intelligence','knowledge','analysis','hypothesis','evaluation','quality_assurance','improvement']);
    expect(KRYPTON_AGENTS.filter(agent=>agent.execution==='active').map(agent=>agent.id)).toEqual(['research']);
    expect(KRYPTON_AGENTS.filter(agent=>agent.execution==='provider_required').map(agent=>agent.id)).toEqual(['news_intelligence','hypothesis']);
  });
});
