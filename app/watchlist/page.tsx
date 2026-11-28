import Link from 'next/link';
import { ArrowLeft, Bookmark } from 'lucide-react';
import { Watchlist } from '@/components/watchlist/watchlist';

export const metadata = { title: 'Lista de observação | Finance Intelligence' };

export default function WatchlistPage() {
  return <main className="tool-page"><div className="tool-page-inner">
    <Link href="/" className="back-link"><ArrowLeft size={15}/> Voltar ao painel</Link>
    <div className="page-heading"><div><div className="eyebrow">ORGANIZAÇÃO · ACOMPANHAMENTO</div><h1>Lista de observação</h1><p>Reúna ativos e investimentos que deseja pesquisar, estudar ou acompanhar.</p></div></div>
    <div className="tool-intro"><Bookmark size={18}/><p>Esta lista funciona como um caderno de acompanhamento. Você pode registrar códigos, categorias e anotações sem confundir isso com uma carteira investida.</p></div>
    <Watchlist />
  </div></main>;
}
