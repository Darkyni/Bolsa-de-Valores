import { NextResponse } from 'next/server';
import { parseBcbFeed } from '@/lib/news/rss';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SOURCE_URL = `https://www.bcb.gov.br/api/feed/sitebcb/sitefeeds/noticias?ano=${new Date().getFullYear()}`;

export async function GET() {
  try {
    const response = await fetch(SOURCE_URL, {
      headers: { Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml' },
      next: { revalidate: 600 },
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) {
      return NextResponse.json({ status: 'source_unavailable', source: 'Banco Central do Brasil', sourceUrl: SOURCE_URL, articles: [], message: 'O feed oficial não respondeu.' }, { status: 502 });
    }
    const xml = await response.text();
    const articles = parseBcbFeed(xml, 30);
    return NextResponse.json({
      status: articles.length ? 'ok' : 'empty',
      source: 'Banco Central do Brasil — Notícias oficiais',
      sourceUrl: SOURCE_URL,
      retrievedAt: new Date().toISOString(),
      articles,
      message: articles.length ? undefined : 'O feed respondeu, mas não foram encontrados itens reconhecíveis.',
    }, { headers: { 'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=1800' } });
  } catch {
    return NextResponse.json({ status: 'source_unavailable', source: 'Banco Central do Brasil', sourceUrl: SOURCE_URL, articles: [], message: 'Não foi possível obter o feed oficial neste momento.' }, { status: 503 });
  }
}
