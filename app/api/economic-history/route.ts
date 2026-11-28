import { NextRequest, NextResponse } from 'next/server';
import { fetchEconomicHistory, type HistoryPeriod } from '@/lib/economic-data/history';
import { BCB_SERIES } from '@/lib/economic-data/bcb';

export const revalidate = 3600;
const PERIODS: HistoryPeriod[] = ['1m', '3m', '6m', '1y', '5y'];

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const indicator = searchParams.get('indicator') ?? 'selic';
  const requestedPeriod = searchParams.get('period') ?? '1y';
  if (!BCB_SERIES.some((item) => item.id === indicator) || !PERIODS.includes(requestedPeriod as HistoryPeriod)) {
    return NextResponse.json({ error: 'Parâmetros inválidos.' }, { status: 400 });
  }
  try {
    const points = await fetchEconomicHistory(indicator, requestedPeriod as HistoryPeriod);
    return NextResponse.json({ indicator, period: requestedPeriod, points, retrievedAt: new Date().toISOString(), source: 'Banco Central do Brasil — SGS' }, {
      headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=300' },
    });
  } catch {
    return NextResponse.json({ error: 'Não foi possível obter a série histórica na fonte oficial.' }, { status: 502 });
  }
}
