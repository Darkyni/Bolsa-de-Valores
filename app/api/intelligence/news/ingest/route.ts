import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { isAuthorizedCronRequest } from '@/lib/intelligence/cron-auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { classifyNews, detectNewsLanguage, isTrustedFeedUrl, newsContentHash, parseFeed } from '@/lib/intelligence/news-feed';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

async function readLimited(response: Response, maxBytes = 2_000_000) {
  if (Number(response.headers.get('content-length') || 0) > maxBytes) throw new Error('Feed excede o limite de tamanho.');
  if (!response.body) throw new Error('Feed sem corpo.');
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new Error('Feed excede o limite de tamanho.');
    }
    chunks.push(value);
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { merged.set(chunk, offset); offset += chunk.byteLength; }
  return new TextDecoder().decode(merged);
}
export async function POST(req: NextRequest) {
  const isCron = isAuthorizedCronRequest(req.headers.get('authorization'), process.env.KRYPTON_CRON_SECRET || process.env.CRON_SECRET);
  let manualUserId: string | null = null;
  let manualSourceId: string | null = null;
  if (!isCron) {
    const sessionDb = await createSupabaseServerClient();
    if (!sessionDb) return NextResponse.json({ message: 'Banco não configurado.' }, { status: 503 });
    const { data: { user } } = await sessionDb.auth.getUser();
    if (!user) return NextResponse.json({ message: 'Autenticação necessária.' }, { status: 401 });
    const body = await req.json().catch(() => null) as { sourceId?: unknown } | null;
    const sourceId = typeof body?.sourceId === 'string' ? body.sourceId.trim() : '';
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(sourceId)) return NextResponse.json({ message: 'Informe uma fonte válida.' }, { status: 400 });
    manualUserId = user.id;
    manualSourceId = sourceId;
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return NextResponse.json({ message: 'Configure as credenciais server-side do Supabase.' }, { status: 503 });
  const db = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
  let sourceQuery = db.from('krypton_ai_news_sources')
    .select('id,workspace_id,owner_user_id,name,feed_url,poll_interval_minutes,last_fetched_at')
    .eq('enabled', true);
  if (manualUserId && manualSourceId) {
    sourceQuery = sourceQuery.eq('owner_user_id', manualUserId).eq('id', manualSourceId);
  }
  const { data: sources, error } = await sourceQuery.order('last_fetched_at', { ascending: true, nullsFirst: true }).limit(manualUserId ? 1 : 20);
  if (error) return NextResponse.json({ message: 'Falha ao carregar fontes.' }, { status: 500 });
  if (manualUserId && !sources?.length) return NextResponse.json({ message: 'Fonte ativa não encontrada na sua conta.' }, { status: 404 });
  if (manualUserId) {
    const cutoff = new Date(Date.now() - 10 * 60_000).toISOString();
    const { count, error: limitError } = await db.from('krypton_ai_news_ingest_runs')
      .select('id', { count: 'exact', head: true }).eq('owner_user_id', manualUserId).gte('started_at', cutoff);
    if (limitError) return NextResponse.json({ message: 'Não foi possível validar o limite de coletas.' }, { status: 500 });
    if ((count || 0) >= 5) return NextResponse.json({ message: 'Limite de 5 coletas manuais a cada 10 minutos.' }, { status: 429 });
  }
  const nowMs = Date.now();
  const selectedSources = manualUserId
    ? (sources?.[0] ? [sources[0]] : [])
    : (sources || []).filter(item =>
        !item.last_fetched_at || nowMs - new Date(item.last_fetched_at).getTime() >= item.poll_interval_minutes * 60_000,
      ).slice(0, 5);
  const results: Array<{ sourceId: string; fetched: number; inserted: number; memoryRecords: number; error?: string }> = [];
  for (const source of selectedSources) {
    let fetched = 0;
    let inserted = 0;
    let memoryRecords = 0;
    const { data: run } = await db.from('krypton_ai_news_ingest_runs').insert({
      workspace_id: source.workspace_id, owner_user_id: source.owner_user_id, source_id: source.id, status: 'running',
    }).select('id').single();
    try {
      if (!isTrustedFeedUrl(source.feed_url)) throw new Error('Domínio não permitido.');
      const response = await fetch(source.feed_url, {
        headers: { 'User-Agent': 'KryptonWorldIntelligence/1.0 (+RSS reader)', Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml' },
        signal: AbortSignal.timeout(7000), redirect: 'error', cache: 'no-store',
      });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const xml = await readLimited(response);
      const items = parseFeed(xml, source.feed_url);
      fetched = items.length;
      const rows = items.map(item => ({
        workspace_id: source.workspace_id, owner_user_id: source.owner_user_id, source_id: source.id,
        title: item.title, url: item.url, publisher: new URL(source.feed_url).hostname,
        author: item.author, description: item.description, content_excerpt: item.description,
        language: detectNewsLanguage(item.title, item.description), categories: classifyNews(item.title, item.description),
        published_at: item.publishedAt, content_hash: newsContentHash(item.url),
        processing_status: 'pending', verification_status: 'unverified',
      }));
      if (rows.length) {
        const { data: insertedRows, error: upsertError } = await db.from('krypton_ai_news_articles')
          .upsert(rows, { onConflict: 'workspace_id,url', ignoreDuplicates: true })
          .select('id');
        if (upsertError) throw new Error('Falha ao arquivar publicações.');
        inserted = insertedRows?.length || 0;
        const { data: articles, error: articleError } = await db.from('krypton_ai_news_articles')
          .select('id,title,url,publisher,description,categories,published_at')
          .eq('workspace_id', source.workspace_id).eq('owner_user_id', source.owner_user_id)
          .eq('source_id', source.id).in('url', rows.map(row => row.url));
        if (articleError) throw new Error('Falha ao recuperar publicações arquivadas.');
        const memoryRows = (articles || []).map(article => ({
          workspace_id: source.workspace_id, owner_user_id: source.owner_user_id,
          source_record_id: article.id, memory_type: 'source_note',
          title: String(article.title).slice(0, 240),
          content: [article.title, article.description || ''].filter(Boolean).join('\n\n').slice(0, 50000),
          source_refs: [{ type: 'news_article', article_id: article.id, url: article.url, publisher: article.publisher, published_at: article.published_at }],
          tags: [...new Set([...(Array.isArray(article.categories) ? article.categories : []), 'news'])],
          verification_status: 'unverified',
          observed_at: article.published_at || new Date().toISOString(),
          metadata: { news_article_id: article.id, ingestion: 'rss-atom-v1', warning: 'Source material; not independently verified.' },
        }));
        if (memoryRows.length) {
          const { data: memories, error: memoryError } = await db.from('krypton_ai_memory_items')
            .upsert(memoryRows, { onConflict: 'source_record_id', ignoreDuplicates: true }).select('id');
          if (memoryError) throw new Error('Falha ao registrar a memória de notícias.');
          memoryRecords = memories?.length || 0;
          const articleIds = (articles || []).map(article => article.id);
          if (articleIds.length) {
            const { error: statusError } = await db.from('krypton_ai_news_articles')
              .update({ processing_status: 'indexed' }).in('id', articleIds).eq('workspace_id', source.workspace_id);
            if (statusError) throw new Error('Falha ao atualizar o estado de indexação.');
          }
        }
      }
      const now = new Date().toISOString();
      const { error: sourceUpdateError } = await db.from('krypton_ai_news_sources')
        .update({ last_fetched_at: now, last_success_at: now, last_error: null, updated_at: now }).eq('id', source.id);
      if (sourceUpdateError) throw new Error('Falha ao atualizar o estado da fonte.');
      if (run?.id) await db.from('krypton_ai_news_ingest_runs').update({
        status: 'succeeded', fetched_count: fetched, inserted_count: inserted, completed_at: now,
        details: { parser: 'rss-atom-v1', memoryRecords, mode: manualUserId ? 'manual' : 'scheduled', learningMode: 'source_note_unverified' },
      }).eq('id', run.id);
      results.push({ sourceId: source.id, fetched, inserted, memoryRecords });
    } catch (error) {
      const message = error instanceof Error ? error.message.slice(0, 300) : 'Falha desconhecida';
      const now = new Date().toISOString();
      await db.from('krypton_ai_news_sources').update({ last_fetched_at: now, last_error: message, updated_at: now }).eq('id', source.id);
      if (run?.id) await db.from('krypton_ai_news_ingest_runs').update({
        status: 'failed', fetched_count: fetched, inserted_count: inserted, error_count: 1,
        completed_at: now, details: { error: message, memoryRecords },
      }).eq('id', run.id);
      results.push({ sourceId: source.id, fetched, inserted, memoryRecords, error: message });
    }
  }
  return NextResponse.json({
    mode: manualUserId ? 'manual' : 'scheduled',
    processedSources: results.length,
    fetchedArticles: results.reduce((sum, item) => sum + item.fetched, 0),
    insertedArticles: results.reduce((sum, item) => sum + item.inserted, 0),
    memoryRecords: results.reduce((sum, item) => sum + item.memoryRecords, 0),
    failures: results.filter(item => item.error).length,
    results,
  }, { headers: { 'Cache-Control': 'no-store' } });
}
