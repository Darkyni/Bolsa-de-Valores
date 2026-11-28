import Link from 'next/link';
import { ArrowLeft, CalendarDays, ExternalLink } from 'lucide-react';
import { officialCalendarEvents } from '@/lib/calendar/events';

export const metadata = { title: 'Calendário econômico oficial | Finance Intelligence' };

export default function CalendarPage() {
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Recife' });
  const upcoming = officialCalendarEvents.filter((event) => event.date >= today).sort((a, b) => a.date.localeCompare(b.date));
  return <main className="tool-page"><div className="tool-page-inner">
    <Link href="/" className="back-link"><ArrowLeft size={15}/> Voltar ao painel</Link>
    <div className="page-heading"><div><div className="eyebrow">AGENDA · POLÍTICA MONETÁRIA</div><h1><CalendarDays size={24}/> Calendário econômico</h1><p>Datas oficiais de reuniões do Copom publicadas pelo Banco Central do Brasil.</p></div></div>
    <div className="tool-intro"><CalendarDays size={18}/><p>Esta primeira versão cobre reuniões do Copom. Ainda não reúne divulgações do IBGE, Tesouro, resultados corporativos ou agendas internacionais. As datas podem ser atualizadas pelo Banco Central.</p></div>
    <section className="official-calendar-list">{upcoming.map((event) => <article className="official-calendar-item" key={event.id}>
      <time dateTime={event.date}>{new Date(`${event.date}T12:00:00-03:00`).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'America/Recife' })}</time>
      <div><span className="eyebrow">{event.category}</span><h2>{event.title}</h2><p>{event.description}</p><small>Publicado em {new Date(`${event.publishedOn}T12:00:00-03:00`).toLocaleDateString('pt-BR')}</small></div>
      <a href={event.sourceUrl} target="_blank" rel="noreferrer" aria-label="Consultar fonte oficial"><ExternalLink size={15}/></a>
    </article>)}</section>
    <p className="fund-attribution">Fonte: Banco Central do Brasil — <a href="https://www.bcb.gov.br/acessoinformacao/calendariobc" target="_blank" rel="noreferrer">Calendário oficial <ExternalLink size={11}/></a>.</p>
  </div></main>;
}
