import Link from 'next/link';
import { ArrowLeft, Bitcoin } from 'lucide-react';
import { ListedAssetsExperience } from '@/components/markets/listed-assets-experience';
export const metadata = { title: 'Criptoativos | Finance Intelligence' };
export default function CryptoPage(){return <main className="tool-page"><div className="tool-page-inner"><Link href="/" className="back-link"><ArrowLeft size={15}/> Voltar ao painel</Link><div className="page-heading"><div><div className="eyebrow">ATIVOS DIGITAIS · MERCADO GLOBAL</div><h1><Bitcoin size={24}/> Criptoativos</h1><p>Acompanhe preços, variações, volume negociado e histórico de ativos digitais.</p></div></div><ListedAssetsExperience assetClass="crypto"/></div></main>;}
