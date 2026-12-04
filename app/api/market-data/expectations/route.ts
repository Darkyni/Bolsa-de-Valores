import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const revalidate = 21600;

type FocusRow = {
  Indicador?: string;
  Data?: string;
  DataReferencia?: string;
  Mediana?: number;
  Minimo?: number;
  Maximo?: number;
  numeroRespondentes?: number;
};

const INDICATORS = ['Selic', 'IPCA', 'PIB Total', 'Câmbio'];

async function fetchIndicator(indicator: string): Promise<FocusRow[]> {
  // Encode spaces as %20 (not '+'): Olinda's OData parser can reject form-style spaces.
  const filter = `Indicador eq '${indicator}' and baseCalculo eq 0`;
  const query = '$filter=' + encodeURIComponent(filter) + '&$orderby=Data%20desc&$top=100&$format=json';
  const url = 'https://olinda.bcb.gov.br/olinda/servico/Expectativas/versao/v1/odata/ExpectativasMercadoAnuais?' + query;
  const response = await fetch(url, {
    headers: { Accept: 'application/json', 'User-Agent': 'KryptonInvestor/1.0' },
    next: { revalidate: 21600 },
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw new Error(indicator + ': Banco Central respondeu HTTP ' + response.status);
  const payload = await response.json() as { value?: FocusRow[] };
  return Array.isArray(payload.value) ? payload.value : [];
}

export async function GET() {
  try {
    const year = new Date().getUTCFullYear();
    const responses = await Promise.all(INDICATORS.map(fetchIndicator));
    const latestByKey = new Map<string, FocusRow>();
    for (const rows of responses) {
      for (const row of rows) {
        if (!row.Indicador || !row.DataReferencia || Number(row.DataReferencia) < year || !Number.isFinite(Number(row.Mediana))) continue;
        const key = row.Indicador + ':' + row.DataReferencia;
        const previous = latestByKey.get(key);
        if (!previous || String(row.Data ?? '') > String(previous.Data ?? '')) latestByKey.set(key, row);
      }
    }
    const results = [...latestByKey.values()]
      .sort((a, b) => (a.Indicador ?? '').localeCompare(b.Indicador ?? '') || (a.DataReferencia ?? '').localeCompare(b.DataReferencia ?? ''))
      .map((row) => ({
        indicator: row.Indicador,
        referenceYear: row.DataReferencia,
        median: Number(row.Mediana),
        minimum: Number.isFinite(Number(row.Minimo)) ? Number(row.Minimo) : null,
        maximum: Number.isFinite(Number(row.Maximo)) ? Number(row.Maximo) : null,
        respondents: Number.isFinite(Number(row.numeroRespondentes)) ? Number(row.numeroRespondentes) : null,
        surveyDate: row.Data ?? null,
      }));
    if (!results.length) {
      return NextResponse.json({ status: 'unavailable', source: 'Banco Central do Brasil · Boletim Focus', results: [], message: 'O Banco Central não retornou expectativas anuais recentes para os indicadores solicitados.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
    }
    return NextResponse.json({
      status: 'ok',
      source: 'Banco Central do Brasil · Expectativas de Mercado (Boletim Focus)',
      sourceUrl: 'https://www.bcb.gov.br/publicacoes/focus',
      requestedAt: new Date().toISOString(),
      results,
      note: 'Medianas das expectativas informadas por instituições participantes. São estimativas de mercado, não previsões garantidas nem retorno esperado de um ativo específico.',
    }, { headers: { 'Cache-Control': 'public, s-maxage=21600, stale-while-revalidate=43200' } });
  } catch (error) {
    return NextResponse.json({
      status: 'provider_unavailable',
      source: 'Banco Central do Brasil · Expectativas de Mercado (Boletim Focus)',
      sourceUrl: 'https://www.bcb.gov.br/publicacoes/focus',
      results: [],
      message: error instanceof Error ? error.message : 'Não foi possível consultar o Boletim Focus.',
    }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}
