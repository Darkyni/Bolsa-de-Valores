import { NextResponse } from 'next/server';
import { BCB_SERIES, fetchBcbSeries } from '@/lib/economic-data/bcb';

export const revalidate = 60;

export async function GET() {
  const results = await Promise.allSettled(BCB_SERIES.map(fetchBcbSeries));
  const indicators = results.flatMap((result) => result.status === 'fulfilled' ? [result.value] : []);
  const errors = results.flatMap((result, index) => result.status === 'rejected'
    ? [{ id: BCB_SERIES[index].id, message: 'Fonte temporariamente indisponível ou resposta inválida.' }]
    : []);
  return NextResponse.json({ provider: 'Banco Central do Brasil — SGS', retrievedAt: new Date().toISOString(), refreshIntervalSeconds: 60, indicators, errors, coverage: `${indicators.length}/${BCB_SERIES.length}` }, {
    status: indicators.length > 0 ? 200 : 503,
    headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' },
  });
}
