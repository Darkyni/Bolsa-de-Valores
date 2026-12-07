export type KryptonProviderStatus = {
  configured: boolean;
  provider: 'openai-compatible' | 'gemini' | 'none';
  model: string | null;
  endpointHost: string | null;
  supportsGeneration: boolean;
};
export type ChatMessage = { role: 'system' | 'user' | 'assistant'; content: string };
export type ProviderUsage = { promptTokens: number | null; completionTokens: number | null; totalTokens: number | null };

type ProviderConfig =
  | { provider: 'gemini'; model: string; apiKey: string; host: 'generativelanguage.googleapis.com' }
  | { provider: 'openai-compatible'; model: string; apiKey: string; baseUrl: string; host: string };

function providerConfig(): ProviderConfig | null {
  const selected = process.env.KRYPTON_LLM_PROVIDER?.trim().toLowerCase();
  if (selected === 'gemini') {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) return null;
    return {
      provider: 'gemini',
      apiKey,
      model: process.env.KRYPTON_LLM_MODEL?.trim() || 'gemini-3.8-flash',
      host: 'generativelanguage.googleapis.com',
    };
  }

  if (selected && selected !== 'openai-compatible') return null;
  if (process.env.KRYPTON_LLM_ENABLED !== 'true') return null;
  const raw = process.env.KRYPTON_LLM_BASE_URL?.trim();
  const model = process.env.KRYPTON_LLM_MODEL?.trim();
  if (!raw || !model) return null;
  let url: URL;
  try { url = new URL(raw); } catch { return null; }
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (url.protocol !== 'https:' && !(process.env.NODE_ENV !== 'production' && local && url.protocol === 'http:')) return null;
  if (url.username || url.password) return null;
  return { provider: 'openai-compatible', baseUrl: raw.replace(/\/+$/, ''), model, apiKey: process.env.KRYPTON_LLM_API_KEY?.trim() || '', host: url.host };
}

export function getKryptonProviderStatus(): KryptonProviderStatus {
  const config = providerConfig();
  return {
    configured: Boolean(config),
    provider: config?.provider || 'none',
    model: config?.model || null,
    endpointHost: config?.host || null,
    supportsGeneration: Boolean(config),
  };
}

function safeCount(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.floor(value) : null;
}

async function generateWithGemini(config: Extract<ProviderConfig, { provider: 'gemini' }>, messages: ChatMessage[], maxTokens: number, timeoutMs: number) {
  // Only the current prompt and explicitly retrieved evidence are sent. No provider-side chat history is used.
  const input = messages.map((message) => `${message.role.toUpperCase()}:\n${message.content}`).join('\n\n');
  const response = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': config.apiKey },
    body: JSON.stringify({
      model: config.model,
      store: false,
      input: [{ type: 'user_input', content: input }],
      generation_config: { max_output_tokens: Math.min(Math.max(maxTokens, 128), 1800), temperature: 0.2 },
    }),
    signal: AbortSignal.timeout(Math.min(Math.max(timeoutMs, 1000), 45_000)),
    cache: 'no-store',
  });
  if (!response.ok) throw new Error(`MODEL_PROVIDER_HTTP_${response.status}`);
  const payload = await response.json() as {
    status?: string;
    steps?: Array<{ type?: string; content?: Array<{ type?: string; text?: string }> }>;
    output_text?: string;
    usage?: { total_input_tokens?: unknown; total_output_tokens?: unknown; total_tokens?: unknown };
  };
  if (payload.status && payload.status !== 'completed') throw new Error('MODEL_INCOMPLETE_RESPONSE');
  const outputText = payload.output_text || (payload.steps || [])
    .filter((step) => step.type === 'model_output')
    .flatMap((step) => step.content || [])
    .filter((part) => part.type === 'text')
    .map((part) => part.text || '')
    .join('\n');
  if (!outputText.trim()) throw new Error('MODEL_EMPTY_RESPONSE');
  const usage = payload.usage ? {
    promptTokens: safeCount(payload.usage.total_input_tokens),
    completionTokens: safeCount(payload.usage.total_output_tokens),
    totalTokens: safeCount(payload.usage.total_tokens),
  } : null;
  return { text: outputText.slice(0, 30_000), model: config.model, usage };
}

export async function generateKryptonText(messages: ChatMessage[], maxTokens = 1400, timeoutMs = 45_000): Promise<{ text: string; model: string; usage: ProviderUsage | null }> {
  const config = providerConfig();
  if (!config) throw new Error('MODEL_NOT_CONFIGURED');
  if (config.provider === 'gemini') return generateWithGemini(config, messages, maxTokens, timeoutMs);

  const headers: Record<string,string> = { 'Content-Type': 'application/json' };
  if (config.apiKey) headers.Authorization = `Bearer ${config.apiKey}`;
  const response = await fetch(`${config.baseUrl}/chat/completions`, {
    method: 'POST', headers,
    body: JSON.stringify({ model: config.model, messages, temperature: 0.2, max_tokens: Math.min(Math.max(maxTokens, 128), 1800), stream: false }),
    signal: AbortSignal.timeout(Math.min(Math.max(timeoutMs, 1000), 45_000)), cache: 'no-store',
  });
  if (!response.ok) throw new Error(`MODEL_PROVIDER_HTTP_${response.status}`);
  const payload = await response.json() as { choices?: Array<{ message?: { content?: string | Array<{type?:string;text?:string}> } }>; usage?: { prompt_tokens?: unknown; completion_tokens?: unknown; total_tokens?: unknown } };
  const content = payload.choices?.[0]?.message?.content;
  const text = typeof content === 'string' ? content : Array.isArray(content) ? content.map(part => part.text || '').join('\n') : '';
  if (!text.trim()) throw new Error('MODEL_EMPTY_RESPONSE');
  const usage = payload.usage ? {
    promptTokens: safeCount(payload.usage.prompt_tokens),
    completionTokens: safeCount(payload.usage.completion_tokens),
    totalTokens: safeCount(payload.usage.total_tokens),
  } : null;
  return { text: text.slice(0, 30_000), model: config.model, usage };
}
