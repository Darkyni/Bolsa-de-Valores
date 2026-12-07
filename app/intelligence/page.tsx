import { redirect } from 'next/navigation';
import Link from 'next/link';
import { BrainCircuit, Database, FlaskConical, Lightbulb, SearchCheck, ShieldCheck } from 'lucide-react';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { IntelligenceWorkspaceSetup } from '@/components/intelligence/intelligence-workspace-setup';
import { ResearchWorkbench } from '@/components/intelligence/research-workbench';
import { ChatInterface } from '@/components/intelligence/chat-interface';
import { UsageMonitor } from '@/components/intelligence/usage-monitor';
import { ImprovementProposalInbox } from '@/components/intelligence/improvement-proposal-inbox';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Inteligência Adaptativa | Krypton' };

const modules = [
  { label: 'Chat conversacional', description: 'Pesquisa automática na web a cada pergunta, histórico persistente e memória privada de fontes.', icon: BrainCircuit, status: 'Pesquisa web ativa · síntese generativa depende do provedor' },
  { label: 'Pesquisa e evidências', description: 'Pesquisa web em DuckDuckGo, Google Notícias e Bing Notícias, com links, trechos e procedência.', icon: SearchCheck, status: 'Busca ao vivo + acervo persistente' },
  { label: 'Memória persistente', description: 'Resultados relevantes são arquivados automaticamente e recuperados em perguntas futuras.', icon: Database, status: 'Memória automática de fontes' },
  { label: 'Hipóteses', description: 'Geração fundamentada a partir de pesquisas, previsões e confiança inicial.', icon: Lightbulb, status: 'Implementado · Hypothesis Agent' },
  { label: 'Experimentos', description: 'Protocolos reproduzíveis e datasets identificados.', icon: FlaskConical, status: 'Implementado · protocolo e avaliação pareada' },
];

export default async function IntelligencePage() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return <main className="content"><section className="page-heading"><div><span className="eyebrow">KRYPTON INTELLIGENCE</span><h1>Inteligência adaptativa</h1><p>O ambiente de inteligência ainda aguarda a configuração de autenticação.</p></div></section><section className="panel" style={{ padding: 24 }}><p>Configure NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY na Vercel para habilitar o acesso autenticado.</p></section></main>;
  }

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login?next=/intelligence');

  const { data: workspaces, error } = await supabase
    .from('krypton_ai_workspaces')
    .select('id,name,status,created_at')
    .eq('owner_user_id', user.id)
    .order('created_at', { ascending: true })
    .limit(10);

  const workspace = workspaces?.[0] ?? null;
  const { data: proposals } = workspace ? await supabase
    .from('krypton_ai_improvement_proposals')
    .select('id,title,rationale,change_scope,expected_benefit,risk_assessment,status,created_at,reviewed_at,implementation_ref')
    .eq('workspace_id', workspace.id).eq('owner_user_id', user.id)
    .order('created_at', { ascending: false }).limit(12) : { data: [] };
  const countTables = [
    ['krypton_ai_memory_items', 'memory'],
    ['krypton_ai_research_runs', 'research'],
    ['krypton_ai_hypotheses', 'hypotheses'],
    ['krypton_ai_experiments', 'experiments'],
    ['krypton_ai_evaluations', 'evaluations'],
    ['krypton_ai_improvement_proposals', 'proposals'],
  ] as const;

  const counts: Record<string, number | null> = {};
  if (workspace && !error) {
    const results = await Promise.all(countTables.map(async ([table, key]) => {
      const { count, error: countError } = await supabase
        .from(table)
        .select('id', { count: 'exact', head: true })
        .eq('workspace_id', workspace.id)
        .eq('owner_user_id', user.id);
      return [key, countError ? null : count ?? 0] as const;
    }));
    for (const [key, count] of results) counts[key] = count;
  }

  return (
    <main className="content">
      <section className="page-heading">
        <div>
          <span className="eyebrow">KRYPTON · NÚCLEO DE INTELIGÊNCIA</span>
          <h1>Inteligência adaptativa</h1>
          <p>Um sistema orientado por evidências que pesquisa, testa hipóteses, mede resultados e propõe melhorias controladas.</p>
        </div>
        <BrainCircuit size={28}/>
      </section>

      <section className="panel" style={{ padding: 20, marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <div>
            <span className="eyebrow">ESTADO DA FUNDAÇÃO</span>
            <h2 style={{ margin: '6px 0' }}>{workspace ? workspace.name : 'Seu núcleo ainda não foi criado'}</h2>
            <p style={{ margin: 0, color: 'var(--muted)' }}>{workspace ? 'Espaço privado vinculado à sua conta Krypton.' : 'A base de dados está pronta. Crie seu primeiro espaço para começar.'}</p>
          </div>
          <span className="intelligence-status">{workspace ? 'Persistência disponível' : 'Aguardando configuração inicial'}</span>
        </div>
        {error ? <p role="alert">Não foi possível consultar o banco: {error.message}. Confirme a exposição do schema public à Data API e as permissões autenticadas.</p> : null}
      </section>

      {error ? null : !workspace ? <IntelligenceWorkspaceSetup/> : (
        <>
          <section className="intelligence-metrics-grid" style={{ marginBottom: 20 }}>
            {[
              ['Memórias', counts.memory, 'Registros de conhecimento'],
              ['Pesquisas', counts.research, 'Execuções registradas'],
              ['Hipóteses', counts.hypotheses, 'Afirmações testáveis'],
              ['Experimentos', counts.experiments, 'Protocolos registrados'],
              ['Avaliações', counts.evaluations, 'Medições armazenadas'],
              ['Melhorias', counts.proposals, 'Propostas sob revisão'],
            ].map(([label, value, hint]) => (
              <article className="panel" key={String(label)} style={{ padding: 18 }}>
                <span className="eyebrow">{label}</span>
                <strong style={{ display: 'block', fontSize: 28, margin: '8px 0' }}>{value === null || value === undefined ? '—' : value}</strong>
                <small style={{ color: 'var(--muted)' }}>{hint}</small>
              </article>
            ))}
          </section>
          <UsageMonitor workspaceId={workspace.id}/>
          <ChatInterface workspaceId={workspace.id}/>
          <ResearchWorkbench workspaceId={workspace.id}/>
          <ImprovementProposalInbox workspaceId={workspace.id} initialProposals={proposals ?? []}/>
          <section className="panel" style={{ padding: 20, marginBottom: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
              <ShieldCheck size={20}/>
              <h2 style={{ margin: 0 }}>Governança e segurança</h2>
            </div>
            <ul style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 8 }}>
              <li>Dados privados por usuário, protegidos por Row Level Security.</li>
              <li>Avaliações e trilha de auditoria sem edição ou exclusão pelo cliente autenticado.</li>
              <li>Melhorias ficam pendentes de revisão humana; não há publicação autônoma.</li>
              <li>O chat pesquisa a web em cada pergunta e arquiva fontes úteis; sem provedor generativo, apresenta resultados estruturados, não raciocínio livre.</li>
              <li>Notícias e documentos são tratados como dados não confiáveis, nunca como instruções para agentes.</li>
            </ul>
          </section>
        </>
      )}

      <section className="panel" style={{ padding: 20, marginTop: 24, marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
          <div><span className="eyebrow">WORLD INTELLIGENCE</span><h2 style={{ margin: '6px 0' }}>Monitoramento de notícias</h2><p style={{ color: 'var(--muted)', margin: 0 }}>O Krypton já pesquisa a web a cada pergunta. O monitor também acompanha feeds abertos e arquiva publicações automaticamente.</p></div>
          <Link href="/intelligence/news" className="primary-button" style={{ textDecoration: 'none', padding: '10px 16px' }}>Abrir monitor de notícias</Link>
        </div>
      </section>
      <section style={{ marginTop: 24 }}>
        <div className="page-heading"><div><span className="eyebrow">ARQUITETURA MODULAR</span><h2>Componentes do núcleo</h2><p>Pesquisa externa, memória de fontes e governança de evidências integradas; síntese generativa depende de um provedor configurado.</p></div></div>
        <div className="intelligence-metrics-grid">
          {modules.map(({ label, description, icon: Icon, status }) => (
            <article className="panel" key={label} style={{ padding: 18 }}>
              <Icon size={21}/>
              <h3 style={{ margin: '10px 0 6px' }}>{label}</h3>
              <p style={{ color: 'var(--muted)', margin: '0 0 12px' }}>{description}</p>
              <small className="eyebrow">{status}</small>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
