import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Construction, ShieldCheck } from 'lucide-react';

const modules: Record<string, { title: string; description: string }> = {
  economy: { title: 'Indicadores econômicos', description: 'Séries macroeconômicas oficiais do Banco Central, com data de referência, periodicidade e rastreabilidade da fonte.' },
  markets: { title: 'Mercados', description: 'Visão consolidada dos mercados brasileiros e internacionais, com calendário de negociação e dados de referência.' },
  equities: { title: 'Ações', description: 'Análise de empresas listadas, indicadores fundamentalistas, eventos corporativos e séries históricas.' },
  fiis: { title: 'Fundos imobiliários', description: 'Acompanhamento de fundos imobiliários, rendimentos, indicadores patrimoniais e segmentos.' },
  funds: { title: 'Fundos de investimento', description: 'Comparação de fundos, benchmarks, custos, prazos e histórico de desempenho.' },
  'fixed-income': { title: 'Renda fixa', description: 'Informações de títulos públicos e privados, indexadores, prazos, liquidez e tributação.' },
  crypto: { title: 'Criptoativos', description: 'Monitoramento de criptoativos, capitalização, volume, dominância e histórico.' },
  comparison: { title: 'Comparador de investimentos', description: 'Comparação transparente de desempenho, risco, custos, liquidez e cenários hipotéticos.' },
  portfolio: { title: 'Carteira virtual', description: 'Registro exclusivamente hipotético de operações para acompanhamento e aprendizagem.' },
  news: { title: 'Notícias', description: 'Informações econômicas e financeiras com fonte original, data de publicação e contexto.' },
  calendar: { title: 'Calendário econômico', description: 'Eventos macroeconômicos, divulgações oficiais e decisões de política monetária.' },
  academy: { title: 'Academia financeira', description: 'Formação progressiva em finanças, mercado de capitais, produtos e análise de risco.' },
};

export default async function ModulePage({ params }: { params: Promise<{ module: string }> }) {
  const { module } = await params;
  const item = modules[module];
  if (!item) notFound();
  return <main style={{ minHeight: '100vh', background: '#f3f5f7', padding: 'clamp(24px,5vw,64px)', color: '#182433', fontFamily: 'DM Sans, sans-serif' }}>
    <div style={{ maxWidth: 820, margin: '0 auto' }}>
      <Link href="/" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, color: '#55718b', textDecoration: 'none', fontSize: 13, marginBottom: 42 }}><ArrowLeft size={16}/> Voltar ao painel</Link>
      <div style={{ fontSize: 10, letterSpacing: 1.5, color: '#9a855f', fontFamily: 'DM Mono, monospace' }}>FINANCE INTELLIGENCE / MÓDULO</div>
      <h1 style={{ fontSize: 'clamp(30px,5vw,44px)', letterSpacing: -1.5, margin: '12px 0', fontWeight: 700 }}>{item.title}</h1>
      <p style={{ color: '#748091', lineHeight: 1.7, maxWidth: 650 }}>{item.description}</p>
      <section style={{ background: '#fff', border: '1px solid #e4e8ed', borderLeft: '3px solid #b89a61', padding: 22, marginTop: 34 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#987c49', fontSize: 12, fontWeight: 700 }}><Construction size={17}/> Módulo planejado — implementação pendente</div>
        <p style={{ color: '#748091', fontSize: 12, lineHeight: 1.7, marginBottom: 0 }}>Este módulo ainda não está operacional. Nenhuma cotação, classificação, notícia ou métrica será simulada para aparentar funcionamento. A implementação será liberada após integração, validação de dados e testes.</p>
      </section>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#8793a0', fontSize: 11, marginTop: 20 }}><ShieldCheck size={15}/> Integridade de dados: sem fonte conectada, sem valores publicados.</div>
    </div>
  </main>;
}
