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

export async function GET() {
  const now = new Date();
  const year = now.getUTCFullYear();
  const from = new Date(now.getTime() - 21 * 86400000).toISOString().slice(0, 10);
  const filter = `baseCalculo eq 0 and Data ge '${from}' and DataReferencia ge '${year}' and (Indicador eq 'Selic' or Indicador eq 'IPCA' or Indicador eq 'PIB Total' or Indicador eq 'Câmbio')`;
  const params = new URLSearchParams({
    '$filter': filter,
    '$select': 'Indicador,Data,DataReferencia,Mediana,Minimo,Maximo,numeroRespondentes',
    '$orderby': 'Data desc',
    '$top': '300',
    '$format': 'json',
  });
  const url = 'https://olinda.bcb.gov.br/olinda/servico/Expectativas/versao/v1/odata/ExpectativasMercadoAnuais?' + params.toString();

  try {
    const response = await fetch(url, {
      headers: { Accept: 'application/json', 'User-Agent': 'KryptonInvestor/1.0 (public BCB Focus data)' },
      next: { revalidate: 21600 },
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) throw new Error('Banco Central respondeu HTTP ' + response.status);
    const payload = await response.json() as { value?: FocusRow[] };
    const rows = Array.isArray(payload.value) ? payload.value : [];
    const latestByKey = new Map<string, FocusRow>();
    for (const row of rows) {
      if (!row.Indicador || !row.DataReferencia || !Number.isFinite(Number(row.Mediana))) continue;
      const key = row.Indicador + ':' + row.DataReferencia;
      if (!latestByKey.has(key)) latestByKey.set(key, row);
    }
    const results = [...latestByKey.values()]
      .filter((row) => INDICATORS.includes(row.Indicador ?? ''))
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
