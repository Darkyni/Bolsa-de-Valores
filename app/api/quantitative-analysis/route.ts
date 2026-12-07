import { NextRequest, NextResponse } from 'next/server';
import { calculateQuantitativeAnalysis } from '@/lib/quantitative/analysis';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const symbol = (request.nextUrl.searchParams.get('symbol') ?? '').trim().toUpperCase();
  const assetClass = request.nextUrl.searchParams.get('class') ?? 'global';
  if (!/^[A-Z0-9.^=-]{1,15}$/.test(symbol) || !['global', 'equity', 'fii'].includes(assetClass)) {
    return NextResponse.json({ status: 'invalid_request', message: 'Ticker ou classe inválidos.' }, { status: 400 });
  }
  try {
    const endpoint = assetClass === 'global'
      ? '/api/global-equities/history?symbol=' + encodeURIComponent(symbol) + '&period=1y&interval=1d'
      : '/api/market-data/history?symbol=' + encodeURIComponent(symbol) + '&class=' + assetClass + '&range=3mo';
    const response = await fetch(new URL(endpoint, request.url), { cache: 'no-store', signal: AbortSignal.timeout(18000) });
    const payload = await response.json() as {
      points?: Array<{ date?: string; time?: string; close?: number; adjustedClose?: number | null; closeBRL?: number | null; fxRate?: number | null }>;
      currency?: string; displayCurrency?: string;
      source?: string; sourceUrl?: string; note?: string; methodology?: string; message?: string;
    };
    if (!response.ok || !payload.points?.length) {
      return NextResponse.json({ status: 'insufficient_data', symbol, message: payload.message ?? 'A fonte não forneceu histórico suficiente para esta análise.', analysis: null }, { status: 200, headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' } });
    }
    const completeFx = assetClass === 'global' && payload.points.every(point => typeof point.fxRate === 'number' && point.fxRate > 0);
    const analysisCurrency = completeFx ? 'BRL' : (payload.currency ?? 'BRL');
    const points = payload.points.flatMap(point => {
      const date = point.date ?? point.time;
      const adjusted = typeof point.adjustedClose === 'number' && point.adjustedClose > 0 ? point.adjustedClose : null;
      const close = completeFx && adjusted !== null ? adjusted * point.fxRate! : adjusted ?? point.closeBRL ?? point.close;
      return date && typeof close === 'number' && Number.isFinite(close) && close > 0 ? [{ date, close }] : [];
    });
    if (points.length < 20) {
      return NextResponse.json({ status: 'insufficient_data', symbol, message: 'São necessárias pelo menos 20 observações válidas para calcular os indicadores básicos.', analysis: null }, { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' } });
    }
    const analysis = calculateQuantitativeAnalysis({
      symbol, points, source: payload.source ?? (assetClass === 'global' ? 'Yahoo Finance Chart' : 'brapi.dev / fonte alternativa'),
      sourceUrl: payload.sourceUrl ?? 'https://finance.yahoo.com/',
      methodology: payload.methodology ?? payload.note ?? 'Série diária de preços fornecida pela fonte identificada.',
    });
    return NextResponse.json({ status: 'ok', analysis: { ...analysis, analysisCurrency } }, { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' } });
  } catch (error) {
    return NextResponse.json({ status: 'provider_unavailable', message: error instanceof Error ? error.message : 'Falha ao calcular análise quantitativa.', analysis: null }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
  }
}
