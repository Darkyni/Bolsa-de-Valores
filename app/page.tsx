import Link from 'next/link';
import { EconomicIndicators } from '@/components/economic-indicators';
import { MarketOverview } from '@/components/markets/market-overview';
import { ObservedEquitiesPanel } from '@/components/watchlist/observed-equities-panel';
import { Activity, ArrowUpRight, BookOpen, ChevronRight } from 'lucide-react';

export default function Home() {
  const today = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric', timeZone: 'America/Recife' }).format(new Date()).toUpperCase();

  return (
    <main className="content home-content">
      <section className="page-heading">
        <div>
          <div className="eyebrow">{today}</div>
          <h1>Painel de mercado</h1>
          <p>Acompanhe indicadores econômicos e cotações de provedores identificados, com origem e limitações transparentes.</p>
        </div>
      </section>

      <section className="investor-home-entry" aria-labelledby="investor-home-title">
        <div className="investor-home-copy">
          <span className="eyebrow">ÁREA PRIVADA · GESTÃO PATRIMONIAL</span>
          <h2 id="investor-home-title">Seu patrimônio em um só lugar.</h2>
          <p>Cadastre carteiras, acompanhe posições, registre operações e consulte a evolução dos seus investimentos.</p>
        </div>
        <div className="investor-home-actions">
          <Link href="/investor" className="investor-home-primary">Acessar Krypton Investor <ChevronRight size={16}/></Link>
          <Link href="/login" className="investor-home-secondary">Já tenho conta · Entrar</Link>
        </div>
      </section>

      <section className="section-block observed-equities-section"><ObservedEquitiesPanel/></section>

      <section className="notice" role="status">
        <div className="notice-icon"><Activity size={18}/></div>
        <div>
          <strong>Dados macroeconômicos oficiais disponíveis</strong>
          <p>A seção Economia já consulta séries públicas do Banco Central. Cotações de bolsa, fundos e ativos internacionais dependem de provedores específicos e validação de licenças.</p>
        </div>
        <Link className="notice-tag" href="/economy">VER ECONOMIA</Link>
      </section>

      <section className="quick-start" aria-labelledby="quick-start-title">
        <div className="quick-start-heading">
          <div>
            <span className="eyebrow">COMECE POR AQUI</span>
            <h2 id="quick-start-title">O que você deseja fazer?</h2>
            <p>Escolha uma tarefa. Cada área explica os dados e os conceitos usados.</p>
          </div>
        </div>
        <div className="quick-start-grid">
          <Link href="/economy">
            <span className="quick-start-number">01</span><strong>Entender a economia</strong>
            <small>Veja Selic, CDI, inflação e câmbio com histórico oficial.</small>
            <span className="quick-start-link">Abrir indicadores <ChevronRight size={13}/></span>
          </Link>
          <Link href="/funds">
            <span className="quick-start-number">02</span><strong>Pesquisar fundos</strong>
            <small>Consulte dados cadastrais e informes publicados à CVM.</small>
            <span className="quick-start-link">Pesquisar fundos <ChevronRight size={13}/></span>
          </Link>
          <Link href="/markets">
            <span className="quick-start-number">03</span><strong>Acompanhar mercados</strong>
            <small>Explore ações, fundos imobiliários e criptoativos com dados de provedores identificados.</small>
            <span className="quick-start-link">Explorar mercados <ChevronRight size={13}/></span>
          </Link>
        </div>
      </section>

      <section className="section-block">
        <div className="section-heading">
          <div><span className="eyebrow">FONTE OFICIAL · BANCO CENTRAL</span><h2>Indicadores macroeconômicos</h2></div>
          <Link className="text-button" href="/economy">Abrir economia <ChevronRight size={15}/></Link>
        </div>
        <EconomicIndicators/>
      </section>

      <section className="section-block"><MarketOverview/></section>

      <section className="section-block bottom-grid">
        <article className="panel list-panel">
          <div className="panel-heading">
            <div><span className="eyebrow">ACOMPANHAMENTO</span><h2>Lista de observação</h2></div>
            <Link className="text-button" href="/watchlist">Abrir lista <ChevronRight size={15}/></Link>
          </div>
          <div className="empty-inline">Organize os ativos que deseja estudar, sem confundir favoritos com posições investidas. <Link href="/watchlist">Abrir lista de observação <ChevronRight size={13}/></Link></div>
        </article>
        <article className="panel academy-panel">
          <div className="academy-symbol"><BookOpen size={21}/></div>
          <span className="eyebrow">FORMAÇÃO FINANCEIRA</span>
          <h2>Conhecimento antes do capital.</h2>
          <p>Trilhas progressivas com teoria, exercícios, fontes públicas e acompanhamento de aprendizagem.</p>
          <div className="academy-actions">
            <Link href="/academy" className="academy-link">Explorar academia <ArrowUpRight size={15}/></Link>
            <Link href="/glossary" className="academy-link">Consultar glossário <ArrowUpRight size={15}/></Link>
          </div>
        </article>
      </section>
      <footer className="footer"><span>KRYPTON <b>·</b> FORTALEZA DA SOLIDÃO <b>·</b> BUILD 0.10.0</span><span>Informação educacional. Não constitui recomendação de investimento.</span></footer>
    </main>
  );
}
