import Link from 'next/link';
import { ArrowLeft, Scale } from 'lucide-react';
import { InvestmentAnalysisLab } from '@/components/investment-analysis-lab';

export const metadata = { title: 'Laboratório de análise | Finance Intelligence' };

export default function AnalysisLabPage() {
  return <main className="economy-page"><div className="economy-page-inner">
    <Link href="/" className="back-link"><ArrowLeft size={15}/> Voltar ao painel</Link>
    <div className="page-heading economy-page-heading"><div><div className="eyebrow">ANÁLISE QUANTITATIVA · LABORATÓRIO</div><h1>Compare fundamentos de risco e retorno</h1><p>Uma ferramenta transparente para estudar métricas de investimentos sem transformar pontuação em recomendação.</p></div><Scale size={25}/></div>
    <div className="economy-disclaimer"><Scale size={17}/><p>Esta versão utiliza dados inseridos pelo usuário. Ainda não há conexão automática com bases de ativos. A qualidade da análise depende da fonte, da janela temporal e da comparabilidade das métricas.</p></div>
    <InvestmentAnalysisLab />
    <div className="economy-footer">Metodologia: pesos e transformações publicados no código-fonte em <code>lib/analytics/investment-score.ts</code>. A pontuação não é previsão de rentabilidade.</div>
  </div></main>;
}
