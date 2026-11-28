import { NextRequest, NextResponse } from 'next/server';
import { summarizeLatestFundObservationsByClass, type FundClassDailyObservation } from '@/lib/funds/latest';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SOURCE = 'Comissão de Valores Mobiliários (CVM) — Dados Abertos';
const safeFilter = (value: string | null) => {
  if (!value) return null;
  const normalized = value.trim().replace(/\s+/g, ' ');
  return normalized.length >= 2 && normalized.length <= 60 && /^[\p{L}\p{N} _./-]+$/u.test(normalized) ? normalized : null;
};

export async function GET(request: NextRequest) {
  const query = (request.nextUrl.searchParams.get('q') ?? '').trim();
  const typeFilter = safeFilter(request.nextUrl.searchParams.get('type'));
  const classificationFilter = safeFilter(request.nextUrl.searchParams.get('classification'));
  const situationFilter = safeFilter(request.nextUrl.searchParams.get('situation'));
  if (query.length < 2) {
    return NextResponse.json({ status: 'query_required', source: SOURCE, results: [] });
  }
  if (query.length > 80 || /[<>]/.test(query)) {
    return NextResponse.json({ error: 'Consulta inválida.' }, { status: 400 });
  }
  for (const [label, raw] of [['tipo', request.nextUrl.searchParams.get('type')], ['classificação', request.nextUrl.searchParams.get('classification')], ['situação', request.nextUrl.searchParams.get('situation')]] as const) {
    if (raw && !safeFilter(raw)) return NextResponse.json({ error: `Filtro de ${label} inválido.` }, { status: 400 });
  }

  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!base || !key) {
    return NextResponse.json({ status: 'not_configured', source: SOURCE, results: [], message: 'Banco de dados ainda não conectado.' });
  }

  const digits = query.replace(/\D/g, '');
  const params = new URLSearchParams({
    select: 'cnpj_classe,cnpj_fundo,codigo_cvm,denomination,fund_type,class_type,classification,situation,administrator,manager,source_updated_at',
    order: 'denomination.asc',
    limit: '12',
  });
  if (digits.length === 14 && /^[0-9./\s-]+$/.test(query)) {
    params.set('or', `(cnpj_classe.eq.${digits},cnpj_fundo.eq.${digits})`);
  } else {
    const safe = query.replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
    params.set('denomination', `ilike.*${safe}*`);
  }
  if (typeFilter) params.set('fund_type', `ilike.*${typeFilter}*`);
  if (classificationFilter) params.set('classification', `ilike.*${classificationFilter}*`);
  if (situationFilter) params.set('situation', `ilike.*${situationFilter}*`);

  try {
    const response = await fetch(`${base.replace(/\/$/, '')}/rest/v1/cvm_fund_classes?${params.toString()}`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) {
      return NextResponse.json({ status: 'source_unavailable', source: SOURCE, results: [], message: 'Não foi possível consultar a base neste momento.' }, { status: 502 });
    }
    const funds = await response.json() as Array<Record<string, unknown>>;
    const classIds = [...new Set(funds
      .map((fund) => String(fund.cnpj_classe ?? '').replace(/\D/g, ''))
      .filter((cnpj) => /^\d{14}$/.test(cnpj)))];

    // Fetch the daily reports in one request instead of issuing one request per result.
    // The 1,000-row ceiling matches the usual PostgREST default; the summary always
    // selects the latest competence present in the returned data and never invents values.
    let summaries: Record<string, ReturnType<typeof summarizeLatestFundObservationsByClass>[string]> = {};
    if (classIds.length > 0) {
      const dailyParams = new URLSearchParams({
        select: 'cnpj_fundo_classe,competence_date,net_asset_value,quota_value,subscriptions,redemptions,investor_count',
        cnpj_fundo_classe: `in.(${classIds.join(',')})`,
        order: 'competence_date.desc',
        limit: '1000',
      });
      try {
        const dailyResponse = await fetch(`${base.replace(/\/$/, '')}/rest/v1/cvm_fund_daily?${dailyParams.toString()}`, {
          headers: { apikey: key, Authorization: `Bearer ${key}` },
          cache: 'no-store',
          signal: AbortSignal.timeout(12000),
        });
        if (dailyResponse.ok) {
          const daily = await dailyResponse.json() as FundClassDailyObservation[];
          summaries = summarizeLatestFundObservationsByClass(daily);
        }
      } catch {
        // Keep the cadastral search usable when the daily-report endpoint is unavailable.
      }
    }

    const enriched = funds.map((fund) => {
      const classId = String(fund.cnpj_classe ?? '').replace(/\D/g, '');
      return { ...fund, latest: summaries[classId] ?? null };
    });
    return NextResponse.json({ status: 'ok', source: SOURCE, license: 'ODbL 1.0', filters: { type: typeFilter, classification: classificationFilter, situation: situationFilter }, results: enriched }, {
      headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' },
    });
  } catch {
    return NextResponse.json({ status: 'source_unavailable', source: SOURCE, results: [], message: 'A consulta expirou ou a fonte está indisponível.' }, { status: 503 });
  }
}
