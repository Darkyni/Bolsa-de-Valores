import { afterEach, describe, expect, it, vi } from 'vitest';
import { BCB_SERIES, fetchBcbSeries } from '../lib/economic-data/bcb';

afterEach(() => vi.unstubAllGlobals());

describe('Banco Central SGS adapter', () => {
  it('normalizes a valid SGS observation and preserves its reference date', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify([{ data: '26/11/2026', valor: '14.90' }]), { status: 200 })));
    const result = await fetchBcbSeries(BCB_SERIES.find((series) => series.id === 'cdi')!);
    expect(result.value).toBe(14.9);
    expect(result.referenceDate).toBe('2026-11-26');
    expect(result.source).toContain('Banco Central');
    expect(result.frequency).toBe('daily');
  });

  it('rejects malformed source data instead of publishing it', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify([{ data: 'ontem', valor: 'n/a' }]), { status: 200 })));
    await expect(fetchBcbSeries(BCB_SERIES[0])).rejects.toThrow();
  });

  it('rejects unsuccessful upstream responses', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('Unavailable', { status: 503 })));
    await expect(fetchBcbSeries(BCB_SERIES[0])).rejects.toThrow('HTTP 503');
  });
});
