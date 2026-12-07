import '@/components/markets/global-equities.css';
import Link from 'next/link';
import { ArrowLeft, Building2 } from 'lucide-react';
import { ListedAssetsExperience } from '@/components/markets/listed-assets-experience';
export const metadata = { title: 'Fundos imobiliários | Krypton' };
export default function FiisPage(){return <main className="tool-page"><div className="tool-page-inner"><Link href="/" className="back-link"><ArrowLeft size={15}/> Voltar ao painel</Link><div className="page-heading"><div><div className="eyebrow">FUNDOS LISTADOS · B3</div><h1><Building2 size={24}/> Fundos imobiliários</h1><p>Acompanhe cotações, rendimentos, indicadores patrimoniais e histórico dos FIIs.</p></div></div><ListedAssetsExperience assetClass="fii"/></div></main>;}
