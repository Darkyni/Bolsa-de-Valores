import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SOURCE = 'Comissão de Valores Mobiliários (CVM) — Dados Abertos';

export async function GET(request: NextRequest) {
  const query = (request.nextUrl.searchParams.get('q') ?? '').trim();
  if (query.length < 2) {
    return NextResponse.json({ status: 'query_required', source: SOURCE, results: [] });
  }
  if (query.length > 80 || /[<>]/.test(query)) {
    return NextResponse.json({ error: 'Consulta inválida.' }, { status: 400 });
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
  if (digits.length === 14 && /^[0-9.\/\-\s]+$/.test(query)) {
    params.set('or', `(cnpj_classe.eq.${digits},cnpj_fundo.eq.${digits})`);
  } else {
    const safe = query.replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
    params.set('denomination', `ilike.*${safe}*`);
  }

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
    const enriched = await Promise.all(funds.map(async (fund) => {
      const dailyParams = new URLSearchParams({
        select: 'competence_date,net_asset_value,quota_value,subscriptions,redemptions,investor_count',
        cnpj_fundo_classe: `eq.${String(fund.cnpj_classe)}`,
        order: 'competence_date.desc',
        limit: '1',
      });
      try {
        const dailyResponse = await fetch(`${base.replace(/\/$/, '')}/rest/v1/cvm_fund_daily?${dailyParams.toString()}`, {
          headers: { apikey: key, Authorization: `Bearer ${key}` }, cache: 'no-store', signal: AbortSignal.timeout(8000),
        });
        const daily = dailyResponse.ok ? await dailyResponse.json() as Array<Record<string, unknown>> : [];
        return { ...fund, latest: daily[0] ?? null };
      } catch { return { ...fund, latest: null }; }
    }));
    return NextResponse.json({ status: 'ok', source: SOURCE, license: 'ODbL 1.0', results: enriched }, {
      headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' },
    });
  } catch {
    return NextResponse.json({ status: 'source_unavailable', source: SOURCE, results: [], message: 'A consulta expirou ou a fonte está indisponível.' }, { status: 503 });
  }
}
