import Link from 'next/link';
import { ArrowLeft, BookOpen } from 'lucide-react';
import { GlossaryBrowser } from '@/components/glossary/glossary-browser';

export const metadata = { title: 'Glossário financeiro | Finance Intelligence' };

export default function GlossaryPage() {
  return <main className="tool-page"><div className="tool-page-inner">
    <Link href="/" className="back-link"><ArrowLeft size={15}/> Voltar ao painel</Link>
    <div className="page-heading"><div><div className="eyebrow">CONSULTA · LINGUAGEM SIMPLES</div><h1>Glossário financeiro</h1><p>Entenda os termos que aparecem nos indicadores, relatórios e análises da plataforma.</p></div></div>
    <div className="tool-intro"><BookOpen size={18}/><p>Comece pela explicação curta. Abra cada termo para ver detalhes e um exemplo prático. Não é necessário conhecer a linguagem do mercado para usar a plataforma.</p></div>
    <GlossaryBrowser />
  </div></main>;
}
