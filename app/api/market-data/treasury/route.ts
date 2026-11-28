import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const revalidate = 3600;

const symbols = [
  'tesouro-selic-01032031',
  'tesouro-prefixado-com-juros-semestrais-01012037',
  'tesouro-ipca-com-juros-semestrais-15082060',
];

export async function GET() {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (process.env.BRAPI_API_KEY) headers.Authorization = `Bearer ${process.env.BRAPI_API_KEY}`;

  try {
    const url = new URL('https://brapi.dev/api/v2/treasury/indicators');
    url.searchParams.set('symbols', symbols.join(','));
    const response = await fetch(url, { headers, next: { revalidate: 3600 }, signal: AbortSignal.timeout(12000) });
    if (!response.ok) {
      return NextResponse.json({
        status: 'provider_unavailable',
        source: 'brapi.dev · dados públicos do Tesouro Nacional',
        message: 'A fonte gratuita de títulos públicos está temporariamente indisponível. Nenhuma taxa foi estimada ou inventada.',
        results: [],
      }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
    }

    const payload = await response.json() as { results?: Array<Record<string, unknown>>; requestedAt?: string };
    const results = (payload.results ?? []).map((item) => {
      const baseDate = String(item.baseDate ?? '');
      const baseTimestamp = Date.parse(baseDate + 'T00:00:00Z');
      const isStale = !Number.isFinite(baseTimestamp) || Date.now() - baseTimestamp > 3 * 24 * 60 * 60 * 1000;
      const rateInfo = item.rateInfo && typeof item.rateInfo === 'object' ? item.rateInfo as Record<string, unknown> : {};
      return {
        symbol: String(item.symbol ?? ''),
        bondType: String(item.bondType ?? 'Título público'),
        indexer: String(item.indexer ?? ''),
        maturityDate: String(item.maturityDate ?? ''),
        baseDate,
        isStale,
        rateDescription: String(rateInfo.description ?? ''),
        buyRate: typeof item.buyRate === 'number' ? item.buyRate : null,
        sellRate: typeof item.sellRate === 'number' ? item.sellRate : null,
        buyPrice: typeof item.buyPrice === 'number' ? item.buyPrice : null,
        sellPrice: typeof item.sellPrice === 'number' ? item.sellPrice : null,
        rateInfo: item.rateInfo ?? null,
      };
    });

    return NextResponse.json({
      status: results.length ? 'ok' : 'no_data',
      source: 'brapi.dev · dados públicos do Tesouro Nacional',
      sourceUrl: 'https://www.tesourotransparente.gov.br/temas/divida-publica-federal/tesouro-direto',
      requestedAt: payload.requestedAt ?? new Date().toISOString(),
      results,
      note: 'Taxas e preços indicativos. Confira a data-base individual: registros com mais de 72 horas são marcados como desatualizados.',
    }, { headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=7200' } });
  } catch (error) {
    return NextResponse.json({
      status: 'provider_unavailable',
      source: 'brapi.dev · dados públicos do Tesouro Nacional',
      message: error instanceof Error ? error.message : 'Não foi possível consultar os títulos públicos.',
      results: [],
    }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}
