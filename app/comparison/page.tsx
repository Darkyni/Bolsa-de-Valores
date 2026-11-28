import Link from 'next/link';
import { ArrowLeft, Scale } from 'lucide-react';
import { FixedIncomeComparator } from '@/components/fixed-income-comparator';

export const metadata = { title: 'Comparador de investimentos | Finance Intelligence' };

export default function ComparisonPage() {
  return <main className="tool-page"><div className="tool-page-inner">
    <Link href="/" className="back-link"><ArrowLeft size={15}/> Voltar ao painel</Link>
    <div className="page-heading"><div><div className="eyebrow">DECISÃO INFORMADA · RENDA FIXA</div><h1>Comparador de investimentos</h1><p>Compare cenários hipotéticos com premissas explícitas, tributação estimada e valores líquidos.</p></div></div>
    <div className="tool-intro"><Scale size={18}/><p>Esta ferramenta não consulta ofertas de bancos nem recomenda aplicações. Os resultados dependem integralmente das taxas e condições inseridas por você.</p></div>
    <FixedIncomeComparator />
    <div className="tool-legal">Simulação simplificada, não uma proposta ou garantia de rentabilidade. Confirme regras tributárias vigentes, liquidez, carência, risco do emissor e condições contratuais. Informação educacional; não constitui recomendação de investimento.</div>
  </div></main>;
}
