import { NextRequest, NextResponse } from 'next/server';
import { aggregateFundHistory, type FundDailyObservation } from '@/lib/funds/history';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SOURCE = 'Comissão de Valores Mobiliários (CVM) — Informe Diário';
const WINDOWS: Record<string, number> = { '3m': 90, '6m': 180, '1y': 365, '3y': 1095, '5y': 1825 };

export async function GET(request: NextRequest, context: { params: Promise<{ cnpj: string }> }) {
  const { cnpj: rawCnpj } = await context.params;
  const cnpj = rawCnpj.replace(/\D/g, '');
  const period = request.nextUrl.searchParams.get('period') ?? '1y';
  const days = WINDOWS[period];

  if (!/^\d{14}$/.test(cnpj) || !days) {
    return NextResponse.json({ status: 'invalid_query', message: 'CNPJ ou período inválido.', points: [] }, { status: 400 });
  }

  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!base || !key) {
    return NextResponse.json({ status: 'not_configured', source: SOURCE, points: [], message: 'A base histórica ainda não está conectada.' });
  }

  const from = new Date();
  from.setUTCDate(from.getUTCDate() - days);
  const params = new URLSearchParams({
    select: 'competence_date,net_asset_value,subscriptions,redemptions',
    cnpj_fundo_classe: `eq.${cnpj}`,
    competence_date: `gte.${from.toISOString().slice(0, 10)}`,
    order: 'competence_date.asc',
  });

  try {
    const rows: FundDailyObservation[] = [];
    // PostgREST instances often cap responses at 1,000 rows. Fetch bounded pages
    // so the five-year view does not silently truncate a daily time series.
    for (let offset = 0; offset < 3000; offset += 1000) {
      const response = await fetch(`${base.replace(/\/$/, '')}/rest/v1/cvm_fund_daily?${params.toString()}`, {
        headers: { apikey: key, Authorization: `Bearer ${key}`, 'Range-Unit': 'items', Range: `${offset}-${offset + 999}` },
        cache: 'no-store',
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) {
        return NextResponse.json({ status: 'source_unavailable', source: SOURCE, points: [], message: 'Não foi possível consultar o histórico.' }, { status: 502 });
      }
      const page = await response.json() as FundDailyObservation[];
      rows.push(...page);
      if (page.length < 1000) break;
    }
    // Subclasses can share a class CNPJ: aggregate only additive measures.
    const points = aggregateFundHistory(rows);

    return NextResponse.json({ status: 'ok', source: SOURCE, period, from: from.toISOString().slice(0, 10), retrievedAt: new Date().toISOString(), points }, {
      headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=900' },
    });
  } catch {
    return NextResponse.json({ status: 'source_unavailable', source: SOURCE, points: [], message: 'A consulta expirou ou a fonte está indisponível.' }, { status: 503 });
  }
}
