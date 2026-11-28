import { z } from 'zod';
import { BCB_SERIES } from './bcb';

const ObservationSchema = z.object({
  data: z.string().regex(/^\d{2}\/\d{2}\/\d{4}$/),
  valor: z.string(),
});

export type HistoryPoint = { date: string; value: number };
export type HistoryPeriod = '1m' | '3m' | '6m' | '1y' | '5y';

const PERIOD_DAYS: Record<HistoryPeriod, number> = {
  '1m': 31, '3m': 92, '6m': 184, '1y': 366, '5y': 1826,
};

function formatDate(date: Date): string {
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${day}/${month}/${date.getFullYear()}`;
}

export async function fetchEconomicHistory(indicatorId: string, period: HistoryPeriod): Promise<HistoryPoint[]> {
  const definition = BCB_SERIES.find((item) => item.id === indicatorId);
  if (!definition) throw new Error('Indicador não encontrado.');

  const end = new Date();
  const start = new Date(end);
  start.setDate(start.getDate() - PERIOD_DAYS[period]);
  const endpoint = new URL(`https://api.bcb.gov.br/dados/serie/bcdata.sgs.${definition.code}/dados`);
  endpoint.searchParams.set('formato', 'json');
  endpoint.searchParams.set('dataInicial', formatDate(start));
  endpoint.searchParams.set('dataFinal', formatDate(end));

  const response = await fetch(endpoint, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(15_000),
    next: { revalidate: 3600 },
  });
  if (!response.ok) throw new Error(`Banco Central respondeu HTTP ${response.status}.`);

  const raw = ObservationSchema.array().parse(await response.json());
  return raw.flatMap((item) => {
    const [day, month, year] = item.data.split('/');
    const value = Number(item.valor.replace(',', '.'));
    if (!Number.isFinite(value)) return [];
    return [{ date: `${year}-${month}-${day}`, value }];
  });
}
