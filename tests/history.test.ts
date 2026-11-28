import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchEconomicHistory } from '../lib/economic-data/history';

afterEach(() => vi.unstubAllGlobals());

describe('economic historical series', () => {
  it('normalizes official observations without changing their values', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify([
      { data: '01/10/2026', valor: '0.48' },
      { data: '01/11/2026', valor: '0.32' },
    ]), { status: 200 })));
    const points = await fetchEconomicHistory('ipca', '1y');
    expect(points).toEqual([
      { date: '2026-10-01', value: 0.48 },
      { date: '2026-11-01', value: 0.32 },
    ]);
  });

  it('rejects unknown indicator identifiers', async () => {
    await expect(fetchEconomicHistory('not-a-series', '1y')).rejects.toThrow('Indicador não encontrado');
  });

  it('rejects malformed source observations', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify([{ data: 'bad-date', valor: '1' }]), { status: 200 })));
    await expect(fetchEconomicHistory('selic', '3m')).rejects.toThrow();
  });
});
