export type IndicativeBdrPoint = { date: string; close: number };

/**
 * Converts underlying-ETF closes into a theoretical per-BDR series using
 * the program parity. This is a proxy, not the BDR's traded market price.
 */
export function toIndicativeBdrSeries(
  underlyingPoints: IndicativeBdrPoint[],
  bdrsPerEtf: number,
): IndicativeBdrPoint[] {
  if (!Number.isFinite(bdrsPerEtf) || bdrsPerEtf <= 0) {
    throw new Error('A paridade do BDR precisa ser positiva.');
  }
  return underlyingPoints.flatMap((point) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(point.date) || !Number.isFinite(point.close) || point.close <= 0) return [];
    return [{ date: point.date, close: point.close / bdrsPerEtf }];
  });
}

export function parseB3CashAmount(value: unknown): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : NaN;
  if (typeof value !== 'string') return NaN;
  const clean = value.trim().replace(/[^0-9,.-]/g, '');
  if (!clean) return NaN;
  const normalized = clean.includes(',') ? clean.replace(/\./g, '').replace(',', '.') : clean;
  return Number(normalized);
}

export function parseB3EventDate(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const raw = value.trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
  const br = raw.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  return br ? `${br[3]}-${br[2]}-${br[1]}` : null;
}

export type BdrCalendarDividend = {
  amount: number;
  date: string;
  timestamp: number;
  type: string;
  paymentDate: string | null;
};

/**
 * Reads the public BDR calendar as a secondary source for declared upcoming
 * events. The primary historical source remains B3; the calendar is explicitly
 * attributed in the API response and is never mixed into trailing 12m yield
 * before its record date.
 */
export function parsePublicBdrDividendCalendar(html: string, symbol: string): BdrCalendarDividend[] {
  const rows = html.match(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi) ?? [];
  const events = rows.flatMap((row) => {
    const cells = [...row.matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((match) =>
      (match[1] ?? '')
        .replace(/<[^>]*>/g, ' ')
        .replace(/&nbsp;|&#160;/gi, ' ')
        .replace(/&amp;/gi, '&')
        .replace(/&#0*39;|&apos;/gi, "'")
        .replace(/\s+/g, ' ')
        .trim(),
    );
    if (cells[0]?.toUpperCase() !== symbol) return [];
    const date = parseB3EventDate(cells[3]);
    const paymentDate = parseB3EventDate(cells[4]);
    const amount = parseB3CashAmount(cells[5]);
    if (!date || !Number.isFinite(amount) || amount <= 0) return [];
    return [{
      amount,
      date,
      timestamp: Math.floor(new Date(date + 'T12:00:00Z').getTime() / 1000),
      type: cells[2] || 'DIVIDENDO',
      paymentDate,
    }];
  });
  return [...new Map(events.map((event) => [`${event.date}:${event.amount.toFixed(8)}`, event])).values()]
    .sort((a, b) => a.timestamp - b.timestamp);
}
