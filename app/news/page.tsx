import Link from 'next/link';
import { ArrowLeft, Newspaper } from 'lucide-react';
import { OfficialNewsFeed } from '@/components/news/official-news-feed';

export const metadata = { title: 'Notícias econômicas oficiais | Finance Intelligence' };

export default function NewsPage() {
  return <main className="tool-page"><div className="tool-page-inner">
    <Link href="/" className="back-link"><ArrowLeft size={15}/> Voltar ao painel</Link>
    <div className="page-heading"><div><div className="eyebrow">INFORMAÇÃO · FONTES OFICIAIS</div><h1><Newspaper size={24}/> Notícias e comunicados</h1><p>Acompanhe publicações primárias que podem afetar juros, crédito, inflação e o mercado financeiro.</p></div></div>
    <OfficialNewsFeed />
  </div></main>;
}
