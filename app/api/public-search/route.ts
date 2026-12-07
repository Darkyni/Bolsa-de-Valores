import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { searchPublicWeb } from '@/lib/intelligence/public-web-search';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

export async function GET(request: NextRequest) {
  const db = await createSupabaseServerClient();
  if (!db) return NextResponse.json({ message: 'Autenticação indisponível.' }, { status: 503 });
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ message: 'Entre na sua conta para pesquisar.' }, { status: 401 });

  const query = (request.nextUrl.searchParams.get('q') || '').trim();
  if (query.length < 2 || query.length > 180) {
    return NextResponse.json({ message: 'A busca deve ter entre 2 e 180 caracteres.' }, { status: 400 });
  }

  try {
    const results = await searchPublicWeb(query, 10);
    return NextResponse.json({
      query,
      results,
      searchedAt: new Date().toISOString(),
      providers: ['DuckDuckGo', 'Wikipédia em português', 'Google News RSS'],
      limitations: results.length
        ? ['Resultados recuperados de fontes públicas. Verifique o conteúdo na publicação original; não há síntese generativa nem validação independente automática.']
        : ['As fontes públicas consultadas não retornaram resultados para esta consulta. Isso não prova que a informação não exista.'],
    }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    return NextResponse.json({
      message: error instanceof Error ? error.message : 'Falha ao consultar fontes públicas.',
      results: [],
    }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
  }
}
