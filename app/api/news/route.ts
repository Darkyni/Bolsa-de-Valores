import { NextResponse } from 'next/server';
import { parseBcbFeed } from '@/lib/news/rss';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const SOURCE_URL = 'https://www.bcb.gov.br/api/feed/sitebcb/sitefeeds/noticias?ano=' + new Date().getFullYear();

async function getMarketNews() {
  const url = 'https://capitalagora.com.br/api/noticias?tema=mercados&limite=20';
  const response = await fetch(url, { headers: { Accept: 'application/json' }, next: { revalidate: 600 }, signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error('Capital Agora respondeu HTTP ' + response.status);
  const payload = await response.json() as unknown;
  const rows = Array.isArray(payload) ? payload : payload && typeof payload === 'object'
    ? (() => { const data = payload as Record<string, unknown>; return [data.articles, data.noticias, data.results, data.data].find(Array.isArray) as unknown[] | undefined ?? []; })()
    : [];
  return rows.flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const row = item as Record<string, unknown>;
    const title = row.titulo ?? row.title ?? row.manchete;
    const link = row.url ?? row.link;
    if (typeof title !== 'string' || typeof link !== 'string') return [];
    try { const parsed = new URL(link); if (!['http:', 'https:'].includes(parsed.protocol)) return []; } catch { return []; }
    return [{
      title,
      link,
      source: String(row.veiculo ?? row.fonte ?? 'Capital Agora'),
      publishedAt: typeof (row.published_at ?? row.data ?? row.horario) === 'string' ? String(row.published_at ?? row.data ?? row.horario) : null,
      topic: String(row.tema ?? 'Mercados'),
      tickers: Array.isArray(row.tickers) ? row.tickers.filter((value): value is string => typeof value === 'string') : [],
      summary: typeof (row.resumo ?? row.description) === 'string' ? String(row.resumo ?? row.description) : null,
    }];
  });
}

export async function GET() {
  try {
    const response = await fetch(SOURCE_URL, {
      headers: { Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml' },
      next: { revalidate: 600 },
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new Error('O feed oficial do Banco Central respondeu HTTP ' + response.status);
    const articles = parseBcbFeed(await response.text(), 30);
    if (articles.length) return NextResponse.json({
      status: 'ok', source: 'Banco Central do Brasil — Notícias oficiais', sourceUrl: SOURCE_URL,
      retrievedAt: new Date().toISOString(), articles,
    }, { headers: { 'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=1800' } });
    throw new Error('O feed do Banco Central não retornou itens reconhecíveis.');
  } catch (primaryError) {
    try {
      const articles = await getMarketNews();
      return NextResponse.json({
        status: articles.length ? 'ok' : 'empty', source: 'Capital Agora — agregador de notícias',
        sourceUrl: 'https://capitalagora.com.br/api/noticias', retrievedAt: new Date().toISOString(), articles,
        message: 'Feed do Banco Central indisponível; exibindo notícias agregadas. Confira a matéria na fonte original.',
      }, { headers: { 'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=1800' } });
    } catch {
      return NextResponse.json({
        status: 'source_unavailable', source: 'Banco Central / Capital Agora', sourceUrl: SOURCE_URL,
        articles: [], message: primaryError instanceof Error ? primaryError.message : 'As fontes de notícias estão indisponíveis.',
      }, { status: 503 });
    }
  }
}
