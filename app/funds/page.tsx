import Link from 'next/link';
import { ArrowLeft, Wallet } from 'lucide-react';
import { FundMarketExperience } from '@/components/funds/fund-market-experience';
export const metadata = { title: 'Fundos de investimento | Finance Intelligence' };
export default function FundsPage(){return <main className="tool-page"><div className="tool-page-inner"><Link href="/" className="back-link"><ArrowLeft size={15}/> Voltar ao painel</Link><div className="page-heading"><div><div className="eyebrow">FUNDOS · DADOS PÚBLICOS</div><h1><Wallet size={24}/> Inteligência de fundos</h1><p>Pesquise fundos regulados e acompanhe patrimônio, cotas, cotistas e histórico com base nos informes oficiais da CVM.</p></div></div><FundMarketExperience/></div></main>;}
