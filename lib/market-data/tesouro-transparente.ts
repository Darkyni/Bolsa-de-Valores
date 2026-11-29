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

const CKAN_PACKAGE_API = 'https://www.tesourotransparente.gov.br/ckan/api/3/action/package_show?id=taxas-dos-titulos-ofertados-pelo-tesouro-direto';
const KNOWN_CSV_URL = 'https://www.tesourotransparente.gov.br/ckan/dataset/df56aa42-484a-4a59-8184-7676580c81e3/resource/796d2059-14e9-44e3-80c9-2d9e30b405c1/download/precotaxatesourodireto.csv';

type CkanPackage = {
  success?: boolean;
  result?: { resources?: Array<{ id?: string; format?: string; name?: string; url?: string; state?: string }> };
};

/** Resolve the current CSV resource from Tesouro's CKAN catalog instead of pinning a resource ID forever. */
export function resolveTreasuryCsvUrl(payload: CkanPackage): string | null {
  if (!payload.success || !Array.isArray(payload.result?.resources)) return null;
  const resource = payload.result.resources.find((item) =>
    item.state === 'active' &&
    (item.format ?? '').toLocaleLowerCase('pt-BR') === 'csv' &&
    /taxas dos títulos ofertados pelo tesouro direto/i.test(item.name ?? ''),
  ) ?? payload.result.resources.find((item) =>
    item.state === 'active' && (item.format ?? '').toLocaleLowerCase('pt-BR') === 'csv',
  );
  if (!resource?.url) return null;
  try {
    const url = new URL(resource.url);
    return url.protocol === 'https:' && url.hostname === 'www.tesourotransparente.gov.br' ? url.toString() : null;
  } catch {
    return null;
  }
}

async function fetchText(url: string, accept: string): Promise<Response> {
  return fetch(url, {
    headers: { Accept: accept, 'User-Agent': 'FinanceIntelligencePlatform/1.0 (public Tesouro Nacional open data)' },
    cache: 'no-store',
    signal: AbortSignal.timeout(20000),
  });
}

export async function fetchTreasuryTransparency(): Promise<{ results: TreasuryRow[]; baseDate: string | null }> {
  let csvUrl: string | null = null;
  let catalogError = '';
  try {
    const catalog = await fetchText(CKAN_PACKAGE_API, 'application/json');
    if (!catalog.ok) throw new Error(`catálogo CKAN HTTP ${catalog.status}`);
    const metadata = await catalog.json() as CkanPackage;
    csvUrl = resolveTreasuryCsvUrl(metadata);
    if (!csvUrl) throw new Error('o catálogo não informou um recurso CSV ativo para as taxas');
  } catch (error) {
    catalogError = error instanceof Error ? error.message : 'falha ao consultar o catálogo CKAN';
  }

  // The second URL is a last-known official resource fallback, not a fabricated market-data source.
  const candidates = [...new Set([csvUrl, KNOWN_CSV_URL].filter((value): value is string => Boolean(value)))];
  let lastDownloadError = '';
  for (const url of candidates) {
    try {
      const response = await fetchText(url, 'text/csv, application/octet-stream;q=0.9, */*;q=0.8');
      if (!response.ok) {
        lastDownloadError = `arquivo CSV respondeu HTTP ${response.status}`;
        continue;
      }
      if (/text\/html/i.test(response.headers.get('content-type') ?? '')) {
        lastDownloadError = 'o endereço do CSV retornou HTML em vez do arquivo';
        continue;
      }
      const results = parseTreasuryCsv(await response.text());
      if (!results.length) {
        lastDownloadError = 'o CSV foi baixado, mas não contém linhas válidas ou mudou de formato';
        continue;
      }
      return { results, baseDate: results[0]?.baseDate ?? null };
    } catch (error) {
      lastDownloadError = error instanceof Error ? error.message : 'falha ao baixar o CSV';
    }
  }

  throw new Error(`Não foi possível obter as taxas do Tesouro Direto. Catálogo: ${catalogError || 'consultado'}. Download: ${lastDownloadError || 'não tentado'}.`);
}
