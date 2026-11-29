export type TreasuryRow = {
  symbol: string;
  bondType: string;
  indexer: string;
  maturityDate: string;
  baseDate: string;
  isStale: boolean;
  rateDescription: string;
  buyRate: number | null;
  sellRate: number | null;
  buyPrice: number | null;
  sellPrice: number | null;
  rateInfo: { description: string };
};

function parseDate(value: string): string | null {
  const match = value.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  return match ? `${match[3]}-${match[2]}-${match[1]}` : null;
}

function parseBrazilianNumber(value: string): number | null {
  const normalized = value.trim().replace(/"/g, '').replace(/\./g, '').replace(',', '.');
  if (!normalized) return null;
  const number = Number(normalized);
  return Number.isFinite(number) ? number : null;
}

function slug(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export function parseTreasuryCsv(csv: string, now = Date.now()): TreasuryRow[] {
  const lines = csv.replace(/^\uFEFF/, '').split(/\r?\n/).filter(Boolean);
  if (lines.length < 2) return [];
  const header = lines[0].split(';').map((value) => value.trim().replace(/"/g, '').toLowerCase());
  const index = (name: string) => header.indexOf(name.toLowerCase());
  const columns = {
    title: index('Tipo Titulo'), maturity: index('Data Vencimento'), base: index('Data Base'),
    buyRate: index('Taxa Compra Manha'), sellRate: index('Taxa Venda Manha'),
    buyPrice: index('PU Compra Manha'), sellPrice: index('PU Venda Manha'),
  };
  if (Object.values(columns).some((column) => column < 0)) return [];

  const parsed = lines.slice(1).map((line) => {
    const cells = line.split(';').map((value) => value.trim().replace(/^"|"$/g, ''));
    const title = cells[columns.title] ?? '';
    const maturityDate = parseDate(cells[columns.maturity] ?? '');
    const baseDate = parseDate(cells[columns.base] ?? '');
    if (!title || !maturityDate || !baseDate) return null;
    const buyRate = parseBrazilianNumber(cells[columns.buyRate] ?? '');
    const sellRate = parseBrazilianNumber(cells[columns.sellRate] ?? '');
    const buyPrice = parseBrazilianNumber(cells[columns.buyPrice] ?? '');
    const sellPrice = parseBrazilianNumber(cells[columns.sellPrice] ?? '');
    if (buyRate === null && sellRate === null && buyPrice === null && sellPrice === null) return null;
    const normalizedTitle = title.toLocaleUpperCase('pt-BR');
    const indexer = normalizedTitle.includes('SELIC') ? 'SELIC'
      : normalizedTitle.includes('IPCA') || normalizedTitle.includes('RENDA') || normalizedTitle.includes('EDUCA') ? 'IPCA'
      : normalizedTitle.includes('IGPM') || normalizedTitle.includes('IGP-M') ? 'IGP-M'
      : normalizedTitle.includes('PREFIXADO') ? 'PREFIXADO' : '';
    const baseTimestamp = Date.parse(baseDate + 'T00:00:00Z');
    const isStale = !Number.isFinite(baseTimestamp) || now - baseTimestamp > 3 * 86400000;
    return {
      symbol: `${slug(title)}-${maturityDate.replace(/-/g, '')}`,
      bondType: title, indexer, maturityDate, baseDate, isStale,
      rateDescription: 'Taxas e preços indicativos da manhã, publicados pelo Tesouro Nacional.',
      buyRate, sellRate, buyPrice, sellPrice,
      rateInfo: { description: 'Taxas da manhã; não são cotação intradiária.' },
    } satisfies TreasuryRow;
  }).filter((row): row is TreasuryRow => row !== null);

  const latestBase = parsed.reduce((latest, row) => row.baseDate > latest ? row.baseDate : latest, '');
  return parsed.filter((row) => row.baseDate === latestBase).sort((a, b) => a.bondType.localeCompare(b.bondType, 'pt-BR') || a.maturityDate.localeCompare(b.maturityDate));
}

export async function fetchTreasuryTransparency(): Promise<{ results: TreasuryRow[]; baseDate: string | null }> {
  const url = 'https://www.tesourotransparente.gov.br/ckan/dataset/df56aa42-484a-4a38-a1eb-6410f23d90de/resource/796d2059-14e9-44e3-80c9-2d9e30b405c1/download/precotaxatesourodireto.csv';
  const response = await fetch(url, { headers: { Accept: 'text/csv' }, next: { revalidate: 3600 }, signal: AbortSignal.timeout(20000) });
  if (!response.ok) throw new Error(`Tesouro Transparente respondeu HTTP ${response.status}`);
  const results = parseTreasuryCsv(await response.text());
  if (!results.length) throw new Error('O arquivo oficial do Tesouro não trouxe linhas válidas ou mudou de formato.');
  return { results, baseDate: results[0]?.baseDate ?? null };
}
