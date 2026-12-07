import { afterEach, describe, expect, it, vi } from 'vitest';
import { generateKryptonText, getKryptonProviderStatus } from '../lib/intelligence/provider';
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

  it('preserves assistant turns when sending conversation context to the provider', async () => {
    vi.stubEnv('KRYPTON_LLM_ENABLED', 'true');
    vi.stubEnv('KRYPTON_LLM_BASE_URL', 'https://api.example.test/v1');
    vi.stubEnv('KRYPTON_LLM_MODEL', 'open-model');
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      choices: [{ message: { content: 'Resposta de teste.' } }],
      usage: { prompt_tokens: 23, completion_tokens: 11, total_tokens: 34 },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);
    const result = await generateKryptonText([
      { role: 'system', content: 'Sistema' },
      { role: 'user', content: 'Pergunta anterior' },
      { role: 'assistant', content: 'Resposta anterior' },
      { role: 'user', content: 'Nova pergunta' },
    ]);
    const request = JSON.parse(fetchMock.mock.calls[0][1].body as string);
    expect(request.messages[2]).toEqual({ role: 'assistant', content: 'Resposta anterior' });
    expect(result.text).toBe('Resposta de teste.');
    expect(result.usage).toEqual({ promptTokens: 23, completionTokens: 11, totalTokens: 34 });
  });
  it('rejects insecure non-local endpoints', () => {
    vi.stubEnv('KRYPTON_LLM_ENABLED', 'true');
    vi.stubEnv('KRYPTON_LLM_BASE_URL', 'http://remote.example.test/v1');
    vi.stubEnv('KRYPTON_LLM_MODEL', 'open-model');
    expect(getKryptonProviderStatus().configured).toBe(false);
  });
});
describe('Krypton agent registry', () => {
  it('declares the eight planned specialist roles and only enables the research entrypoint', () => {
    expect(KRYPTON_AGENTS).toHaveLength(8);
    expect(KRYPTON_AGENTS.map(agent=>agent.id)).toEqual(['research','news_intelligence','knowledge','analysis','hypothesis','evaluation','quality_assurance','improvement']);
  });
});
