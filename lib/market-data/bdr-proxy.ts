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
