import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getKryptonProviderStatus } from '@/lib/intelligence/provider';
import { KRYPTON_AGENTS } from '@/lib/intelligence/agents';
export const dynamic = 'force-dynamic';
export async function GET() {
  const db = await createSupabaseServerClient();
  if (!db) return NextResponse.json({ message: 'Banco não configurado.' }, { status: 503 });
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ message: 'Autenticação necessária.' }, { status: 401 });
  const provider = getKryptonProviderStatus();
  return NextResponse.json({ provider: { ...provider, freeMode: !provider.configured, liveWebResearch: true, persistentSourceMemory: true, generativeSynthesis: provider.configured }, agents: KRYPTON_AGENTS.map(agent => ({ ...agent, enabled: agent.id === 'research' || (agent.id === 'news_intelligence' && getKryptonProviderStatus().configured) })), execution: { autonomousTools: false, codeExecution: false, autoDeployment: false, humanApprovalRequired: true } }, { headers: { 'Cache-Control': 'private, no-store' } });
}
