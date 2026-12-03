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
  news: { title: 'Notícias', description: 'Informações econômicas e financeiras com fonte original, data de publicação e contexto.' },
  calendar: { title: 'Calendário econômico', description: 'Eventos macroeconômicos, divulgações oficiais e decisões de política monetária.' },
  academy: { title: 'Academia financeira', description: 'Formação progressiva em finanças, mercado de capitais, produtos e análise de risco.' },
};

export default async function ModulePage({ params }: { params: Promise<{ module: string }> }) {
  const { module } = await params;
  const item = modules[module];
  if (!item) notFound();
  return <main className="module-placeholder-page">
    <div className="module-placeholder-inner">
      <Link href="/" className="module-placeholder-back"><ArrowLeft size={16}/> Voltar ao painel</Link>
      <div className="module-placeholder-eyebrow">FINANCE INTELLIGENCE / MÓDULO</div>
      <h1>{item.title}</h1>
      <p className="module-placeholder-description">{item.description}</p>
      <section className="module-placeholder-notice">
        <div className="module-placeholder-notice-title"><Construction size={17}/> Módulo planejado — implementação pendente</div>
        <p className="module-placeholder-notice-copy">Este módulo ainda não está operacional. Nenhuma cotação, classificação, notícia ou métrica será simulada para aparentar funcionamento. A implementação será liberada após integração, validação de dados e testes.</p>
      </section>
      <div className="module-placeholder-integrity"><ShieldCheck size={15}/> Integridade de dados: sem fonte conectada, sem valores publicados.</div>
    </div>
  </main>;
}
