import Link from 'next/link';
import { ArrowLeft, Sparkles, ShieldCheck, CalendarClock } from 'lucide-react';
import { OpportunitiesDashboard } from '@/components/opportunities/opportunities-dashboard';

export const metadata = {
 title: 'Melhores oportunidades | Finance Intelligence',
 description: 'Radar comparativo de investimentos com dados de mercado, critérios e fontes verificáveis.',
};

export default function OpportunitiesPage(){
 return <main className="tool-page opportunities-page"><div className="tool-page-inner">
  <Link href="/" className="back-link"><ArrowLeft size={15}/> Voltar ao painel</Link>
  <header className="opportunities-hero">
   <div className="eyebrow"><Sparkles size={13}/> INTELIGÊNCIA DE INVESTIMENTOS</div>
   <h1>Melhores oportunidades</h1>
   <p>Radar que consulta os dados disponíveis, compara indicadores por classe e destaca ativos para investigação. Cada resultado informa a origem, a data e as limitações da análise.</p>
   <div className="opportunities-meta"><span><CalendarClock size={14}/> Consulta automática periódica</span><span><ShieldCheck size={14}/> Sem rentabilidade inventada</span></div>
  </header>
  <OpportunitiesDashboard/>
 </div></main>;
}
