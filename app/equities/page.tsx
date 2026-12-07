import Link from 'next/link';
import '@/components/markets/global-equities.css';
import { ArrowLeft, TrendingUp } from 'lucide-react';
import { EquitiesExperience } from '@/components/markets/equities-experience';

export const metadata = {
  title: 'Ações brasileiras | Krypton',
  description: 'Acompanhe ações listadas na B3, cotações de referência, variações e histórico em uma única tela.',
};

export default function EquitiesPage() {
  return (
    <main className="equities-page">
      <div className="equities-page-inner">
        <Link href="/" className="back-link"><ArrowLeft size={15}/> Voltar ao painel</Link>
        <header className="equities-page-heading">
          <div className="eyebrow">RENDA VARIÁVEL · B3</div>
          <h1><TrendingUp size={25}/> Ações brasileiras</h1>
          <p>Uma visão simples e completa do mercado de ações, com pesquisa, preços e histórico em um só lugar.</p>
        </header>
        <EquitiesExperience />
      </div>
    </main>
  );
}
