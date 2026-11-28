import Link from 'next/link';
import { Activity, ArrowUpRight, BarChart3, Bitcoin, BookOpen, Bookmark, BriefcaseBusiness, CalendarDays, ChevronRight, CircleDollarSign, Database, Globe2, Landmark, LineChart, Search, ShieldCheck, SlidersHorizontal, Wallet } from 'lucide-react';

const navigation = [
  { label: 'Visão geral', slug: '', icon: BarChart3, active: true, group: 'Painel' },
  { label: 'Mercados', slug: 'markets', icon: Globe2, group: 'Acompanhar' },
  { label: 'Economia', slug: 'economy', icon: Activity, group: 'Acompanhar' },
  { label: 'Ações', slug: 'equities', icon: LineChart, group: 'Acompanhar' },
  { label: 'Fundos imobiliários', slug: 'fiis', icon: Landmark, group: 'Acompanhar' },
  { label: 'Fundos', slug: 'funds', icon: BriefcaseBusiness, group: 'Acompanhar' },
  { label: 'Renda fixa', slug: 'fixed-income', icon: CircleDollarSign, group: 'Acompanhar' },
  { label: 'Criptoativos', slug: 'crypto', icon: Bitcoin, group: 'Acompanhar' },
  { label: 'Comparador', slug: 'comparison', icon: SlidersHorizontal, group: 'Analisar' },
  { label: 'Laboratório', slug: 'analysis-lab', icon: Activity, group: 'Analisar' },
  { label: 'Carteira virtual', slug: 'portfolio', icon: Wallet, group: 'Analisar' },
  { label: 'Lista de observação', slug: 'watchlist', icon: Bookmark, group: 'Analisar' },
  { label: 'Notícias', slug: 'news', icon: Activity, group: 'Informação' },
  { label: 'Calendário', slug: 'calendar', icon: CalendarDays, group: 'Informação' },
  { label: 'Fontes de dados', slug: 'data-sources', icon: Database, group: 'Informação' },
  { label: 'Academia', slug: 'academy', icon: BookOpen, group: 'Aprender' },
  { label: 'Glossário', slug: 'glossary', icon: BookOpen, group: 'Aprender' },
];

const indicators = [
  { name: 'Ibovespa', ticker: 'IBOV', market: 'B3 · Índice', icon: 'BR' },
  { name: 'Dólar comercial', ticker: 'USD/BRL', market: 'Câmbio', icon: 'FX' },
  { name: 'CDI', ticker: 'CDI', market: 'Brasil · Juros', icon: 'BR' },
  { name: 'Selic', ticker: 'SELIC', market: 'Brasil · Juros', icon: 'BR' },
  { name: 'S&P 500', ticker: 'SPX', market: 'EUA · Índice', icon: 'US' },
  { name: 'Bitcoin', ticker: 'BTC', market: 'Criptoativos', icon: '₿' },
];

function DataUnavailable({ compact = false }: { compact?: boolean }) {
  return <span className={compact ? 'data-unavailable compact' : 'data-unavailable'}>Aguardando integração de dados</span>;
}

export default function Home() {
  const today = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric', timeZone: 'America/Recife' }).format(new Date()).toUpperCase();
  return (
    <main className="shell">
      <aside className="sidebar">
        <a className="brand" href="#overview" aria-label="Finance Intelligence início">
          <span className="brand-mark"><LineChart size={21} strokeWidth={1.8}/></span>
          <span className="brand-copy"><strong>FINANCE</strong><em>INTELLIGENCE</em></span>
        </a>
        <div className="workspace-label">WORKSPACE</div>
        <nav className="navigation" aria-label="Navegação principal">
          {navigation.map(({ label, slug, icon: Icon, active, group }, index) => (
            <div key={label}>
              {(index === 0 || navigation[index - 1].group !== group) && <div className="nav-group-label">{group}</div>}
              <a href={active ? '/' : `/${slug}`} className={`nav-item ${active ? 'active' : ''}`} aria-current={active ? 'page' : undefined}>
                <Icon size={17} strokeWidth={1.8}/><span>{label}</span>{active && <span className="nav-indicator"/>}
              </a>
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="integrity-card"><ShieldCheck size={17}/><div><strong>Integridade dos dados</strong><span>Macroeconomia conectada · cotações pendentes</span></div></div>
          <a className="profile-link" href="#settings"><span className="avatar">FI</span><span><strong>Área pessoal</strong><small>Configurações</small></span><ChevronRight size={15}/></a>
        </div>
      </aside>

      <section className="main-area" id="overview">
        <header className="topbar">
          <div className="breadcrumb">INTELLIGENCE <span>/</span> VISÃO GERAL</div>
          <div className="top-actions"><span className="market-status"><i/> Ambiente de desenvolvimento</span><button className="icon-button" aria-label="Pesquisa global em desenvolvimento" disabled title="Pesquisa global será implementada na próxima etapa"><Search size={18}/></button><button className="avatar avatar-small" aria-label="Perfil">FI</button></div>
        </header>

        <div className="content">
          <section className="page-heading">
            <div><div className="eyebrow">{today}</div><h1>Painel de mercado</h1><p>Uma visão consolidada dos mercados. Dados serão exibidos somente após validação das fontes.</p></div>
            <button className="outline-button" disabled title="Personalização será implementada em etapa posterior"><SlidersHorizontal size={15}/> Personalizar painel</button>
          </section>

          <section className="notice" role="status"><div className="notice-icon"><Activity size={18}/></div><div><strong>Dados macroeconômicos oficiais disponíveis</strong><p>A seção Economia já consulta séries públicas do Banco Central. Cotações de bolsa, fundos e ativos internacionais dependem de provedores específicos e validação de licenças.</p></div><Link className="notice-tag" href="/economy">VER ECONOMIA</Link></section>
          <section className="quick-start" aria-labelledby="quick-start-title">
            <div className="quick-start-heading"><div><span className="eyebrow">COMECE POR AQUI</span><h2 id="quick-start-title">O que você deseja fazer?</h2><p>Escolha uma tarefa. Cada área explica os dados e os conceitos usados.</p></div></div>
            <div className="quick-start-grid">
              <Link href="/economy"><span className="quick-start-number">01</span><strong>Entender a economia</strong><small>Veja Selic, CDI, inflação e câmbio com histórico oficial.</small><span className="quick-start-link">Abrir indicadores <ChevronRight size={13}/></span></Link>
              <Link href="/funds"><span className="quick-start-number">02</span><strong>Pesquisar fundos</strong><small>Consulte dados cadastrais e informes publicados à CVM.</small><span className="quick-start-link">Pesquisar fundos <ChevronRight size={13}/></span></Link>
              <Link href="/comparison"><span className="quick-start-number">03</span><strong>Comparar investimentos</strong><small>Simule cenários de renda fixa e entenda as premissas.</small><span className="quick-start-link">Abrir comparador <ChevronRight size={13}/></span></Link>
            </div>
          </section>

          <section className="section-block">
            <div className="section-heading"><div><span className="eyebrow">MONITORAMENTO GLOBAL</span><h2>Indicadores de mercado</h2></div><Link className="text-button" href="/markets">Ver todos <ChevronRight size={15}/></Link></div>
            <div className="indicator-grid">
              {indicators.map((item) => <article className="indicator-card" key={item.ticker}><div className="indicator-top"><span className="ticker-icon">{item.icon}</span><span className="instrument-type">{item.market}</span></div><div className="instrument-name">{item.name}</div><div className="instrument-value">— — —</div><div className="instrument-foot"><DataUnavailable compact/><span className="ticker-code">{item.ticker}</span></div></article>)}
            </div>
          </section>

          <section className="section-block market-layout">
            <article className="panel chart-panel"><div className="panel-heading"><div><span className="eyebrow">DESEMPENHO</span><h2>Mercado em perspectiva</h2></div><span className="period-select">Últimos 30 dias⌄</span></div><div className="empty-chart"><div className="chart-watermark"><LineChart size={36} strokeWidth={1}/></div><strong>Histórico ainda indisponível</strong><span>O gráfico será habilitado após a primeira carga histórica validada.</span></div><div className="chart-legend"><span><i className="legend-dot blue"/> Índice selecionado</span><span><i className="legend-dot gold"/> Benchmark</span><span className="source-label">SEM FONTE CONECTADA</span></div></article>
            <article className="panel movers-panel"><div className="panel-heading"><div><span className="eyebrow">RENDA VARIÁVEL</span><h2>Movimentações</h2></div><button className="more-button" aria-label="Opções em desenvolvimento" disabled title="Opções indisponíveis nesta versão">•••</button></div><div className="mover-tabs"><span className="selected">Maiores altas</span><span>Maiores quedas</span></div><div className="movers-empty"><DataUnavailable/><p>Não há ativos classificados sem cotações verificadas.</p></div></article>
          </section>

          <section className="section-block bottom-grid">
            <article className="panel list-panel"><div className="panel-heading"><div><span className="eyebrow">ACOMPANHAMENTO</span><h2>Lista de observação</h2></div><Link className="text-button" href="/watchlist">Abrir lista <ChevronRight size={15}/></Link></div><div className="empty-inline">Organize os ativos que deseja estudar, sem confundir favoritos com posições investidas. <Link href="/watchlist">Abrir lista de observação <ChevronRight size={13}/></Link></div></article>
            <article className="panel academy-panel"><div className="academy-symbol"><BookOpen size={21}/></div><span className="eyebrow">FORMAÇÃO FINANCEIRA</span><h2>Conhecimento antes do capital.</h2><p>Trilhas progressivas com teoria, exercícios, fontes públicas e acompanhamento de aprendizagem.</p><div className="academy-actions"><Link href="/academy" className="academy-link">Explorar academia <ArrowUpRight size={15}/></Link><Link href="/glossary" className="academy-link">Consultar glossário <ArrowUpRight size={15}/></Link></div></article>
          </section>
          <footer className="footer"><span>FINANCE INTELLIGENCE PLATFORM <b>·</b> BUILD 0.9.2</span><span>Informação educacional. Não constitui recomendação de investimento.</span></footer>
        </div>
      </section>
    </main>
  );
}
