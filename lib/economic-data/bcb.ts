import { z } from 'zod';

const BcbObservationSchema = z.object({ data: z.string().regex(/^\d{2}\/\d{2}\/\d{4}$/), valor: z.string() });

export type EconomicIndicator = {
  id: string; name: string; value: number; unit: string; referenceDate: string;
  frequency: 'daily' | 'monthly'; source: 'Banco Central do Brasil — SGS';
  sourceUrl: string; freshness: 'recent' | 'delayed' | 'historical';
};

export type SeriesDefinition = {
  id: string; name: string; code: number; unit: string;
  frequency: 'daily' | 'monthly'; sourceUrl: string;
};

export const BCB_SERIES: SeriesDefinition[] = [
  { id: 'cdi', name: 'CDI anualizado', code: 4389, unit: '% ao ano', frequency: 'daily', sourceUrl: 'https://api.bcb.gov.br/dados/serie/bcdata.sgs.4389/dados/ultimos/1?formato=json' },
  { id: 'selic', name: 'Selic — meta', code: 432, unit: '% ao ano', frequency: 'daily', sourceUrl: 'https://api.bcb.gov.br/dados/serie/bcdata.sgs.432/dados/ultimos/1?formato=json' },
  { id: 'ipca', name: 'IPCA', code: 433, unit: '% no mês', frequency: 'monthly', sourceUrl: 'https://api.bcb.gov.br/dados/serie/bcdata.sgs.433/dados/ultimos/1?formato=json' },
  { id: 'usd', name: 'Dólar — taxa de venda', code: 1, unit: 'R$ por US$', frequency: 'daily', sourceUrl: 'https://api.bcb.gov.br/dados/serie/bcdata.sgs.1/dados/ultimos/1?formato=json' },
];

function toIsoDate(brDate: string): string {
  const [day, month, year] = brDate.split('/');
  return `${year}-${month}-${day}`;
}

function formatBcbDate(date: Date): string {
  return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Recife' }).format(date);
}

function classifyFreshness(referenceDate: string, frequency: 'daily' | 'monthly'): EconomicIndicator['freshness'] {
  const [year, month, day] = referenceDate.split('-').map(Number);
  if (!year || !month || !day) return 'historical';

  // SGS dates monthly observations on the first day of the competence month.
  // Comparing that date with a daily age threshold incorrectly marks a valid
  // IPCA release as delayed near the end of the following month.
  if (frequency === 'monthly') {
    const now = new Date();
    const monthDistance = (now.getFullYear() - year) * 12 + (now.getMonth() + 1 - month);
    if (monthDistance < 0) return 'historical';
    if (monthDistance <= 1) return 'recent';
    if (monthDistance <= 2) return 'delayed';
    return 'historical';
  }

  const reference = new Date(Date.UTC(year, month - 1, day, 12));
  const ageDays = Math.floor((Date.now() - reference.getTime()) / 86_400_000);
  if (ageDays < 0) return 'historical';
  if (ageDays <= 4) return 'recent';
  if (ageDays <= 10) return 'delayed';
  return 'historical';
}

export async function fetchBcbSeries(definition: SeriesDefinition): Promise<EconomicIndicator> {
  const today = new Date();
  const start = new Date(today);
  start.setDate(start.getDate() - (definition.frequency === 'daily' ? 90 : 180));
  const endpoint = new URL(`https://api.bcb.gov.br/dados/serie/bcdata.sgs.${definition.code}/dados`);
  endpoint.searchParams.set('formato', 'json');
  endpoint.searchParams.set('dataInicial', formatBcbDate(start));
  endpoint.searchParams.set('dataFinal', formatBcbDate(today));
  const response = await fetch(endpoint, {
    headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(10_000), next: { revalidate: 60 },
  });
  if (!response.ok) throw new Error(`BCB SGS respondeu HTTP ${response.status} para ${definition.id}`);
  const payload = BcbObservationSchema.array().parse(await response.json());
  const observation = payload.at(-1);
  if (!observation) throw new Error(`BCB SGS não retornou observações para ${definition.id}`);
  const value = Number(observation.valor.replace(',', '.'));
  if (!Number.isFinite(value)) throw new Error(`Valor inválido recebido para ${definition.id}`);
  const referenceDate = toIsoDate(observation.data);
  const referenceTime = new Date(`${referenceDate}T12:00:00.000Z`).getTime();
  const todayTime = new Date(`${new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Recife' }).format(new Date())}T23:59:59.999Z`).getTime();
  if (referenceTime > todayTime) throw new Error(`BCB SGS retornou data futura para ${definition.id}`);
  return {
    id: definition.id, name: definition.name, value, unit: definition.unit, referenceDate,
    frequency: definition.frequency, source: 'Banco Central do Brasil — SGS',
    sourceUrl: definition.sourceUrl, freshness: classifyFreshness(referenceDate, definition.frequency),
  };
}
