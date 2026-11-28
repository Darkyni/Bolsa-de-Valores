import Link from 'next/link';
import { ArrowLeft, BookOpen, Info } from 'lucide-react';
import { EconomicIndicators } from '@/components/economic-indicators';
import { EconomicHistoryChart } from '@/components/economic-history-chart';
import { FxReferencePanel } from '@/components/economy/fx-reference-panel';

export const metadata = { title: 'Indicadores econômicos | Finance Intelligence' };

export default function EconomyPage() {
  return <main className="economy-page">
    <div className="economy-page-inner">
      <Link href="/" className="back-link"><ArrowLeft size={15}/> Voltar ao painel</Link>
      <div className="page-heading economy-page-heading"><div><div className="eyebrow">MACROECONOMIA · BRASIL</div><h1>Indicadores econômicos</h1><p>Uma leitura organizada de juros, inflação e câmbio a partir de séries públicas oficiais.</p></div></div>
      <div className="economy-disclaimer"><Info size={17}/><p>Os indicadores abaixo são séries estatísticas do Banco Central. Eles não representam necessariamente preços negociáveis em tempo real. A data de referência de cada observação é mostrada individualmente.</p></div>
      <EconomicIndicators />
      <EconomicHistoryChart />
      <FxReferencePanel />
      <section className="methodology-panel"><div className="methodology-icon"><BookOpen size={18}/></div><div><h2>Como interpretar estes indicadores</h2><p><strong>CDI e Selic:</strong> taxas de referência do mercado monetário e da política monetária. <strong>IPCA:</strong> variação mensal do índice oficial de inflação. <strong>PTAX:</strong> taxa de câmbio de referência calculada pelo Banco Central; não equivale necessariamente à cotação de compra ou venda oferecida por uma instituição.</p><p>As séries possuem frequências diferentes. CDI, Selic e câmbio são consultados em periodicidade diária; IPCA é mensal. Comparações devem respeitar essa diferença.</p></div></section>
      <div className="economy-footer">Fonte primária: <a href="https://www.bcb.gov.br/" target="_blank" rel="noreferrer">Banco Central do Brasil</a> · Sistema Gerenciador de Séries Temporais (SGS).</div>
    </div>
  </main>;
}
