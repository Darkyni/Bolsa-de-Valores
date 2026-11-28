import Link from 'next/link';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { VirtualPortfolio } from '@/components/portfolio/virtual-portfolio';

export const metadata = { title: 'Carteira virtual | Finance Intelligence' };

export default function PortfolioPage() {
  return <main className="tool-page"><div className="tool-page-inner">
    <Link href="/" className="back-link"><ArrowLeft size={15}/> Voltar ao painel</Link>
    <div className="page-heading"><div><div className="eyebrow">AMBIENTE HIPOTÉTICO · SEM ORDENS</div><h1>Carteira virtual</h1><p>Registre posições fictícias ou acompanhe posições manualmente, sem conectar contas financeiras.</p></div></div>
    <div className="tool-intro"><ShieldCheck size={18}/><p>Não solicitamos senhas, não acessamos corretoras e não movimentamos recursos. Todos os registros ficam no armazenamento local do navegador.</p></div>
    <VirtualPortfolio />
  </div></main>;
}
