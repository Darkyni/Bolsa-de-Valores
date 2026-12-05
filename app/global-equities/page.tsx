import Link from 'next/link';
import '@/components/markets/global-equities.css';
import { ArrowLeft, Globe2 } from 'lucide-react';
import { GlobalEquitiesExperience } from '@/components/markets/global-equities-experience';

export const metadata = {
  title: 'Ações globais | Krypton',
  description: 'Pesquisa e acompanhamento de ações internacionais com cotação de referência, histórico e comparação.',
};

export default function GlobalEquitiesPage() {
  return <main className="tool-page"><div className="tool-page-inner">
    <Link href="/markets" className="back-link"><ArrowLeft size={15}/> Voltar aos mercados</Link>
    <header className="page-heading"><div><div className="eyebrow">MERCADOS INTERNACIONAIS · AÇÕES</div><h1><Globe2 size={25}/> Ações globais</h1><p>Explore empresas internacionais, acompanhe preços e compare ativos com fonte e data de referência identificadas.</p></div></header>
    <GlobalEquitiesExperience />
  </div></main>;
}
