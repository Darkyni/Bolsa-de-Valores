import { NextResponse } from 'next/server';
import { BCB_SERIES, fetchBcbSeries } from '@/lib/economic-data/bcb';

export const revalidate = 3600;

export async function GET() {
  const results = await Promise.allSettled(BCB_SERIES.map(fetchBcbSeries));
  const indicators = results.flatMap((result) => result.status === 'fulfilled' ? [result.value] : []);
  const errors = results.flatMap((result, index) => result.status === 'rejected'
    ? [{ id: BCB_SERIES[index].id, message: 'Fonte temporariamente indisponível ou resposta inválida.' }]
    : []);
  return NextResponse.json({ provider: 'Banco Central do Brasil — SGS', retrievedAt: new Date().toISOString(), indicators, errors, coverage: `${indicators.length}/${BCB_SERIES.length}` }, {
    status: indicators.length > 0 ? 200 : 503,
    headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=300' },
  });
}
