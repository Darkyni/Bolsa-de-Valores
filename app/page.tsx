import Link from 'next/link';
import { EconomicIndicators } from '@/components/economic-indicators';
import { MarketOverview } from '@/components/markets/market-overview';
import { ObservedEquitiesPanel } from '@/components/watchlist/observed-equities-panel';
import { GlobalEquityFavoritesPanel } from '@/components/watchlist/global-equity-favorites-panel';
import '@/components/watchlist/global-equity-favorites.css';
import './home-dashboard.css';
import {
  Activity, ArrowUpRight, BarChart3, Bitcoin, BookOpen, BriefcaseBusiness,
  ChevronDown, CircleDollarSign, Globe2, Landmark, LineChart, Newspaper,
  PieChart, Sparkles,
} from 'lucide-react';

const shortcuts = [
  { label: 'Mercados', description: 'Visão consolidada', href: '/markets', icon: Globe2 },
  { label: 'Ações', description: 'Brasil e exterior', href: '/equities', icon: LineChart },
  { label: 'FIIs', description: 'Fundos imobiliários', href: '/fiis', icon: Landmark },
  { label: 'Fundos', description: 'Fundos de investimento', href: '/funds', icon: PieChart },
  { label: 'Renda fixa', description: 'Títulos e taxas', href: '/fixed-income', icon: CircleDollarSign },
  { label: 'Criptoativos', description: 'Mercado cripto', href: '/crypto', icon: Bitcoin },
  { label: 'Oportunidades', description: 'Ativos em destaque', href: '/opportunities', icon: Sparkles },
  { label: 'Análise de dados', description: 'Indicadores e avaliação', href: '/analysis-lab', icon: Activity },
  { label: 'Dividendos', description: 'Proventos e calendário', href: '/calendar', icon: BarChart3 },
  { label: 'Inteligência', description: 'Pesquisa e notícias', href: '/intelligence', icon: Newspaper },
];

function Disclosure({ title, eyebrow, description, children, defaultOpen = false }: {
  title: string;
  eyebrow: string;
  description: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  return (
    <details className="home-disclosure" open={defaultOpen}>
      <summary>
        <span className="home-disclosure-copy">
          <span className="home-eyebrow">{eyebrow}</span>
          <strong>{title}</strong>
          <small>{description}</small>
        </span>
        <span className="home-disclosure-toggle" aria-hidden="true"><ChevronDown size={17}/></span>
      </summary>
      <div className="home-disclosure-content">{children}</div>
    </details>
  );
}

export default function Home() {
  const today = new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long', day: '2-digit', month: 'long', year: 'numeric', timeZone: 'America/Recife',
  }).format(new Date()).toUpperCase();

  return (
    <main className="content home-content home-dashboard">
      <header className="home-dashboard-heading">
        <div>
          <span className="home-eyebrow">{today}</span>
          <h1>Visão geral</h1>
          <p>Seu ponto de partida para acompanhar o mercado e seus investimentos.</p>
        </div>
        <Link href="/investor" className="home-investor-shortcut">
          <BriefcaseBusiness size={16}/><span>Krypton Investor</span><ArrowUpRight size={14}/>
        </Link>
      </header>

      <section className="home-market-strip" aria-label="Resumo de mercado">
        <div><span className="home-status-dot"/><strong>Central de mercado</strong><small>Dados de provedores identificados</small></div>
        <Link href="/economy">Indicadores econômicos <ArrowUpRight size={13}/></Link>
      </section>

      <section className="home-shortcuts" aria-labelledby="home-shortcuts-title">
        <div className="home-section-title">
          <div><span className="home-eyebrow">ACESSO RÁPIDO</span><h2 id="home-shortcuts-title">Explore o Krypton</h2></div>
          <span>10 áreas</span>
        </div>
        <div className="home-shortcut-grid">
          {shortcuts.map(({ label, description, href, icon: Icon }) => (
            <Link href={href} className="home-shortcut" key={href}>
              <span className="home-shortcut-icon"><Icon size={17}/></span>
              <span className="home-shortcut-copy"><strong>{label}</strong><small>{description}</small></span>
              <ArrowUpRight className="home-shortcut-arrow" size={14}/>
            </Link>
          ))}
        </div>
      </section>

      <section className="home-disclosures" aria-label="Painéis detalhados">
        <Disclosure eyebrow="MERCADO" title="Indicadores econômicos" description="Selic, CDI, inflação, câmbio e séries públicas.">
          <EconomicIndicators/>
        </Disclosure>
        <Disclosure eyebrow="MERCADO" title="Visão consolidada dos ativos" description="Cotações e movimentos disponíveis nos provedores conectados.">
          <MarketOverview/>
        </Disclosure>
        <Disclosure eyebrow="ACOMPANHAMENTO" title="Ativos observados" description="Ações e ativos que você acompanha.">
          <ObservedEquitiesPanel/>
        </Disclosure>
        <Disclosure eyebrow="MERCADO GLOBAL" title="Favoritos internacionais" description="Acompanhe os ativos globais selecionados.">
          <GlobalEquityFavoritesPanel/>
        </Disclosure>
        <Disclosure eyebrow="TRANSPARÊNCIA" title="Origem e cobertura dos dados" description="Entenda as fontes, a atualização e as limitações das informações.">
          <div className="home-data-note">
            <Activity size={18}/>
            <p>Indicadores econômicos vêm de séries públicas do Banco Central. Cotações de ativos dependem de provedores identificados e podem ter atraso.</p>
            <Link href="/data-sources">Consultar fontes <ArrowUpRight size={13}/></Link>
          </div>
        </Disclosure>
      </section>

      <section className="home-learning-link">
        <span className="home-learning-icon"><BookOpen size={18}/></span>
        <div><strong>Conhecimento antes do capital.</strong><small>Aprenda conceitos, indicadores e fundamentos financeiros.</small></div>
        <Link href="/academy">Abrir academia <ArrowUpRight size={14}/></Link>
      </section>

      <footer className="footer home-dashboard-footer">
        <span>KRYPTON <b>·</b> FORTALEZA DA SOLIDÃO <b>·</b> BUILD 0.10.0</span>
        <span>Informação educacional. Não constitui recomendação de investimento.</span>
      </footer>
    </main>
  );
}
