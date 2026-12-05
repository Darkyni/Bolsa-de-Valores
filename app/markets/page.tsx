import Link from 'next/link';
import { ArrowLeft, BarChart3, Bitcoin, BriefcaseBusiness, CircleDollarSign, Globe2, Landmark } from 'lucide-react';

const modules = [
  { href: '/equities', title: 'Ações brasileiras', description: 'Empresas listadas, preços, eventos corporativos, dividendos e indicadores.' , icon: BarChart3, state: 'brapi.dev · atraso aproximado de 30 min' },
  { href: '/global-equities', title: 'Ações globais', description: 'Empresas internacionais, cotações de referência, histórico e comparação.', icon: Globe2, state: 'Universo inicial dos EUA · Yahoo Finance Chart' },
  { href: '/fiis', title: 'Fundos imobiliários', description: 'Cotas, rendimentos, patrimônio, vacância, liquidez e documentos.', icon: Landmark, state: 'brapi.dev · cobertura parcial por ticker' },
  { href: '/funds', title: 'Fundos de investimento', description: 'Cadastro CVM, informes diários, cotas e patrimônio quando a base estiver conectada.', icon: BriefcaseBusiness, state: 'CVM depende do Supabase' },
  { href: '/fixed-income', title: 'Renda fixa', description: 'Indexadores, cenários, títulos públicos e risco de crédito.', icon: CircleDollarSign, state: 'Tesouro Direto indicativo · crédito privado pendente' },
  { href: '/crypto', title: 'Criptoativos', description: 'Cotações, volume, histórico, volatilidade e riscos de custódia.', icon: Bitcoin, state: 'Kraken Spot · pares suportados em USD' },
  { href: '/economy', title: 'Macroeconomia', description: 'CDI, Selic, IPCA, PTAX e taxas internacionais de referência.', icon: Globe2, state: 'BCB SGS + Frankfurter' },
];

export const metadata = { title: 'Mercados | Krypton' };

export default function MarketsPage() {
  return <main className="tool-page"><div className="tool-page-inner">
    <Link href="/" className="back-link"><ArrowLeft size={15}/> Voltar ao painel</Link>
    <div className="page-heading"><div><div className="eyebrow">UNIVERSO DE ATIVOS · VISÃO GERAL</div><h1><BarChart3 size={24}/> Mercados e classes de ativos</h1><p>Acesse cada setor e consulte cotações e indicadores com origem, horário e limitações identificados.</p></div></div>
    <div className="market-module-catalog">{modules.map(({ href, title, description, icon: Icon, state }) => <Link className="market-module-card" href={href} key={href}><span><Icon size={19}/></span><div><strong>{title}</strong><p>{description}</p><small>{state}</small></div><ArrowLeft className="market-module-arrow" size={15}/></Link>)}</div>
    <p className="fund-attribution">Os setores com fontes pendentes exibem estados explícitos de indisponibilidade; a interface não substitui dados ausentes por valores fictícios.</p>
  </div></main>;
}
