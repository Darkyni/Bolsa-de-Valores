export type OfficialCalendarEvent = { id: string; date: string; title: string; category: string; description: string; source: string; sourceUrl: string; publishedOn: string };

const COPOM_SOURCE = "https://www.bcb.gov.br/acessoinformacao/calendariobc";
const COPOM_2026 = "https://www.bcb.gov.br/detalhenoticia/20739/nota";
const COPOM_2027 = "https://www.bcb.gov.br/estabilidadefinanceira/exibenormativo?numero=45452&tipo=Comunicado";

function meetingDays(year: number, dates: Array<[number, number]>): OfficialCalendarEvent[] {
  return dates.flatMap(([start, end]) => [start, end].map((day) => ({
    id: `copom-${year}-${day}`,
    date: `${year}-${String(day === start ? 1 : 1).padStart(2, "0")}-01`,
    title: "Reunião do Copom",
    category: "Política monetária",
    description: "Sessão do Comitê de Política Monetária. Consulte o calendário oficial para confirmar a programação e eventuais atualizações.",
    source: "Banco Central do Brasil",
    sourceUrl: year === 2026 ? COPOM_2026 : COPOM_2027,
    publishedOn: year === 2026 ? "2025-06-24" : "2026-06-23",
  })));
}

export const officialCalendarEvents: OfficialCalendarEvent[] = [
  ...[
    "2026-12-08","2026-12-09",
    "2027-01-26","2027-01-27","2027-03-16","2027-03-17","2027-04-27","2027-04-28",
    "2027-06-15","2027-06-16","2027-08-03","2027-08-04","2027-09-21","2027-09-22",
    "2027-10-26","2027-10-27","2027-12-07","2027-12-08",
  ].map((date) => ({
    id: `copom-${date}`,
    date,
    title: "Reunião do Copom",
    category: "Política monetária",
    description: "Data oficial de reunião do Comitê de Política Monetária. Horário e eventuais alterações devem ser confirmados no calendário do Banco Central.",
    source: "Banco Central do Brasil",
    sourceUrl: date.startsWith("2026") ? COPOM_SOURCE : COPOM_2027,
    publishedOn: date.startsWith("2026") ? "2025-06-24" : "2026-06-23",
  })),
];

export function getUpcomingOfficialEvents(from = new Date()): OfficialCalendarEvent[] {
  const cutoff = new Date(from);
  cutoff.setHours(0, 0, 0, 0);
  return officialCalendarEvents
    .filter((event) => new Date(`${event.date}T12:00:00-03:00`).getTime() >= cutoff.getTime())
    .sort((a, b) => a.date.localeCompare(b.date));
}
