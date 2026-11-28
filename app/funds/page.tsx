import Link from 'next/link';
import { ArrowLeft, Info } from 'lucide-react';
import { FundSearch } from '@/components/funds/fund-search';

export const metadata = { title: 'Fundos de investimento | Finance Intelligence' };

export default function FundsPage() {
  return <main className="tool-page"><div className="tool-page-inner">
    <Link href="/" className="back-link"><ArrowLeft size={15}/> Voltar ao painel</Link>
    <div className="page-heading"><div><div className="eyebrow">FUNDOS · DADOS PÚBLICOS</div><h1>Inteligência de fundos</h1><p>Consulta cadastral e acompanhamento de patrimônio, cotas e cotistas a partir de informações divulgadas à CVM.</p></div></div>
    <div className="tool-intro"><Info size={18}/><p>Os informes diários são enviados pelos administradores à CVM e podem sofrer atrasos ou reapresentações. O patrimônio líquido não deve ser somado indiscriminadamente entre fundos que investem em outros fundos, pois isso pode gerar dupla contagem.</p></div>
    <FundSearch />
  </div></main>;
}
