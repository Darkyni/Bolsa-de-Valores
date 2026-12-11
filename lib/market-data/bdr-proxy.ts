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
