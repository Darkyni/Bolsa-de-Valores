import Link from 'next/link';
import { ArrowLeft, Sparkles, Bitcoin, Building2, BriefcaseBusiness, CircleDollarSign, TrendingUp, Clock3, ShieldCheck, RefreshCw, Info, Target, CalendarClock } from 'lucide-react';

export const metadata = {
  title: 'Melhores oportunidades | Finance Intelligence',
  description: 'Curadoria transparente de oportunidades de investimento por classe de ativo e horizonte.',
};

const classes = [
  { name: 'Ações', icon: TrendingUp, href: '/equities', note: 'Empresas, valuation, resultados, dividendos e riscos.' },
  { name: 'Fundos imobiliários', icon: Building2, href: '/fiis', note: 'Rendimentos, qualidade dos imóveis, vacância e preço.' },
  { name: 'Criptoativos', icon: Bitcoin, href: '/crypto', note: 'Liquidez, adoção, volatilidade, segurança e ciclos.' },
  { name: 'Fundos', icon: BriefcaseBusiness, href: '/funds', note: 'Estratégia, gestor, custos, consistência e carteira.' },
  { name: 'Renda fixa', icon: CircleDollarSign, href: '/fixed-income', note: 'Retorno líquido, emissor, garantia, prazo e liquidez.' },
];

const horizons = [
  { name: 'Curto prazo', period: 'Até 12 meses', detail: 'Preservação, liquidez e eventos próximos.' },
  { name: 'Médio prazo', period: '1 a 5 anos', detail: 'Equilíbrio entre retorno, risco e ciclo econômico.' },
  { name: 'Longo prazo', period: 'Acima de 5 anos', detail: 'Crescimento, fundamentos e capacidade de atravessar ciclos.' },
];

export default function OpportunitiesPage() {
  return <main className="tool-page opportunities-page"><div className="tool-page-inner">
    <Link href="/" className="back-link"><ArrowLeft size={15}/> Voltar ao painel</Link>
    <header className="opportunities-hero">
      <div className="eyebrow"><Sparkles size={13}/> CURADORIA DE INVESTIMENTOS</div>
      <h1>Melhores oportunidades</h1>
      <p>Uma seleção criteriosa por classe de ativo e horizonte de investimento — com tese, riscos, cenário e fontes para cada análise.</p>
      <div className="opportunities-meta"><span><CalendarClock size={14}/> Atualização planejada: diária</span><span><ShieldCheck size={14}/> Dados com origem e data</span></div>
    </header>

    <section className="opportunities-status">
      <div className="opportunities-status-icon"><RefreshCw size={19}/></div>
      <div><strong>Curadoria em preparação</strong><p>As telas de mercado já fornecem parte dos dados, mas ainda não existe uma rotina validada que compare todas as classes, calcule os critérios de seleção e publique uma lista diária. Nenhum ativo será apresentado como “o melhor” sem dados recentes, metodologia e fontes verificáveis.</p></div>
    </section>

    <section className="opportunities-section">
      <div className="opportunities-section-heading"><div><div className="eyebrow">UNIVERSO DE ANÁLISE</div><h2>Oportunidades por categoria</h2></div><span>5 classes</span></div>
      <div className="opportunities-class-grid">
        {classes.map(({name,icon:Icon,href,note})=><Link href={href} className="opportunities-class-card" key={name}><span className="opportunities-class-icon"><Icon size={20}/></span><strong>{name}</strong><p>{note}</p><small>Consultar mercado <span>↗</span></small></Link>)}
      </div>
    </section>

    <section className="opportunities-section">
      <div className="opportunities-section-heading"><div><div className="eyebrow">JANELA DE INVESTIMENTO</div><h2>Separação por horizonte</h2></div></div>
      <div className="opportunities-horizon-grid">{horizons.map((item)=><article className="opportunities-horizon-card" key={item.name}><Clock3 size={18}/><strong>{item.name}</strong><span>{item.period}</span><p>{item.detail}</p></article>)}</div>
    </section>

    <section className="opportunities-method">
      <div className="opportunities-section-heading"><div><div className="eyebrow">CRITÉRIOS EDITORIAIS</div><h2>Como a seleção será feita</h2></div></div>
      <div className="opportunities-method-grid">
        <div><Target size={18}/><strong>Potencial de retorno</strong><p>Cenários estimados com premissas explícitas, nunca promessa ou número isolado.</p></div>
        <div><ShieldCheck size={18}/><strong>Risco e perda possível</strong><p>Volatilidade, crédito, liquidez, concentração e riscos específicos do ativo.</p></div>
        <div><Info size={18}/><strong>Tese verificável</strong><p>Por que pode fazer sentido, quais fatos sustentam a tese e o que a invalidaria.</p></div>
        <div><RefreshCw size={18}/><strong>Revisão diária</strong><p>Data de corte, fontes consultadas e histórico de alterações para evitar recomendações desatualizadas.</p></div>
      </div>
      <p className="opportunities-disclaimer">A classificação será informativa e baseada em critérios transparentes. Não existe “melhor investimento” universal: prazo, tolerância a perdas, liquidez e objetivos mudam a adequação. Retornos futuros são incertos e não garantidos.</p>
    </section>
  </div></main>;
}
