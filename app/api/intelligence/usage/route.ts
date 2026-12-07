import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

type Usage = { promptTokens?: unknown; completionTokens?: unknown; totalTokens?: unknown };
function count(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0;
}

export async function GET(req: NextRequest) {
  const db = await createSupabaseServerClient();
  if (!db) return NextResponse.json({ message: 'Banco não configurado.' }, { status: 503 });
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ message: 'Autenticação necessária.' }, { status: 401 });

  const workspaceId = req.nextUrl.searchParams.get('workspaceId') || '';
  if (!workspaceId) return NextResponse.json({ message: 'Informe o espaço de inteligência.' }, { status: 400 });
  const { data: workspace } = await db.from('krypton_ai_workspaces').select('id')
    .eq('id', workspaceId).eq('owner_user_id', user.id).maybeSingle();
  if (!workspace) return NextResponse.json({ message: 'Espaço não encontrado.' }, { status: 404 });

  const since = new Date(Date.now() - 30 * 24 * 60 * 60_000).toISOString();
  const { data, error } = await db.from('krypton_ai_audit_events')
    .select('event_type,details,created_at')
    .eq('workspace_id', workspaceId).eq('owner_user_id', user.id)
    .gte('created_at', since).order('created_at', { ascending: false }).limit(1000);
  if (error) return NextResponse.json({ message: 'Não foi possível consultar o consumo registrado.' }, { status: 500 });

  const modelEvents = (data || []).filter((row) =>
    ['chat.message_completed', 'research.completed', 'hypotheses.generated', 'news.article_analyzed'].includes(row.event_type)
    && typeof (row.details as Record<string, unknown>)?.model === 'string',
  );
  const byModel = new Map<string, { requests: number; meteredRequests: number; promptTokens: number; completionTokens: number; totalTokens: number }>();
  let promptTokens = 0;
  let completionTokens = 0;
  let totalTokens = 0;
  let meteredRequests = 0;
  for (const row of modelEvents) {
    const details = row.details as Record<string, unknown>;
    const model = String(details.model);
    const usage = details.usage && typeof details.usage === 'object' ? details.usage as Usage : null;
    const prompt = count(usage?.promptTokens);
    const completion = count(usage?.completionTokens);
    const total = count(usage?.totalTokens) || prompt + completion;
    const hasUsage = Boolean(usage && (usage.promptTokens !== null || usage.completionTokens !== null || usage.totalTokens !== null));
    const current = byModel.get(model) || { requests: 0, meteredRequests: 0, promptTokens: 0, completionTokens: 0, totalTokens: 0 };
    current.requests += 1;
    if (hasUsage) {
      current.meteredRequests += 1;
      current.promptTokens += prompt;
      current.completionTokens += completion;
      current.totalTokens += total;
      meteredRequests += 1;
      promptTokens += prompt;
      completionTokens += completion;
      totalTokens += total;
    }
    byModel.set(model, current);
  }

  return NextResponse.json({
    periodDays: 30,
    requests: modelEvents.length,
    meteredRequests,
    unmeteredRequests: modelEvents.length - meteredRequests,
    promptTokens,
    completionTokens,
    totalTokens,
    costUsd: null,
    costNote: 'O provedor não informa preço uniforme por modelo; o Krypton registra tokens, não inventa custo financeiro.',
    byModel: [...byModel.entries()].map(([model, values]) => ({ model, ...values })),
    truncated: (data || []).length === 1000,
  }, { headers: { 'Cache-Control': 'private, no-store' } });
}
