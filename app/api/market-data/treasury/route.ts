import { NextResponse } from 'next/server';
import { fetchTreasuryTransparency } from '@/lib/market-data/tesouro-transparente';

export const runtime = 'nodejs';
export const revalidate = 3600;

export async function GET() {
  try {
    const data = await fetchTreasuryTransparency();
    return NextResponse.json({
      status: 'ok',
      source: 'Tesouro Nacional · Tesouro Transparente',
      sourceUrl: 'https://www.tesourotransparente.gov.br/temas/divida-publica-federal/tesouro-direto',
      requestedAt: new Date().toISOString(),
      results: data.results,
      note: `Taxas e preços oficiais da manhã, com data-base ${data.baseDate ?? 'não informada'}. Não são cotações intradiárias. Dados abertos do Tesouro Nacional sob licença ODbL; cite a fonte.`,
    }, { headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=7200' } });
  } catch (error) {
    return NextResponse.json({
      status: 'provider_unavailable',
      source: 'Tesouro Nacional · Tesouro Transparente',
      sourceUrl: 'https://www.tesourotransparente.gov.br/temas/divida-publica-federal/tesouro-direto',
      message: error instanceof Error ? error.message : 'Não foi possível consultar os títulos públicos.',
      results: [],
    }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}
