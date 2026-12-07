import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const FII_SYMBOLS = [
  'MXRF11','HGLG11','KNRI11','XPML11','VISC11','HGBS11','XPLG11','BTLG11','LVBI11','BRCO11',
  'RBRP11','HGRE11','PVBI11','JSRE11','KNCR11','KNIP11','CPTS11','RBRR11','VGIR11','KNSC11',
];
const CRYPTO_SYMBOLS = ['BTC','ETH','SOL','XRP','ADA','DOGE','LINK','DOT','AVAX','LTC'];

type Check = { id: string; path: string; status: 'ok' | 'error'; httpStatus: number; durationMs: number; message?: string };

function authorized(request: NextRequest): boolean {
  const expected = process.env.CRON_SECRET;
  const authorization = request.headers.get('authorization') ?? '';
  if (!expected || expected.length < 24 || !authorization.startsWith('Bearer ')) return false;
  const supplied = authorization.slice(7);
  if (supplied.length !== expected.length) return false;
  let mismatch = 0;
  for (let index = 0; index < expected.length; index += 1) mismatch |= supplied.charCodeAt(index) ^ expected.charCodeAt(index);
  return mismatch === 0;
}

export async function GET(request: NextRequest) {
  if (!authorized(request)) {
    return NextResponse.json({ status: 'unauthorized', message: 'Agendador não autorizado.' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
  }

  const origin = request.nextUrl.origin;
  const tasks = [
    { id: 'economic-indicators', path: '/api/economic-indicators' },
    { id: 'exchange-rates', path: '/api/market-data/fx?base=USD&quotes=BRL,EUR,GBP,JPY' },
    { id: 'equities', path: '/api/market-data/equities?limit=120&sortBy=volume&sortOrder=desc' },
    { id: 'fii-catalog', path: '/api/market-data/catalog?class=fii&page=1' },
    { id: 'fii-indicators', path: '/api/market-data/fii/indicators?symbols=' + FII_SYMBOLS.join(',') },
    { id: 'crypto-quotes', path: '/api/market-data/quotes?class=crypto&symbols=' + CRYPTO_SYMBOLS.join(',') },
    { id: 'treasury', path: '/api/market-data/treasury' },
    { id: 'opportunities', path: '/api/opportunities' },
  ];

  const checks: Check[] = await Promise.all(tasks.map(async (task) => {
    const started = Date.now();
    try {
      const response = await fetch(new URL(task.path, origin), {
        headers: { Accept: 'application/json', 'User-Agent': 'FinanceIntelligence-CacheWarmer/1.0' },
        cache: 'no-store',
        signal: AbortSignal.timeout(25_000),
      });
      return {
        id: task.id,
        path: task.path,
        status: response.ok ? 'ok' : 'error',
        httpStatus: response.status,
        durationMs: Date.now() - started,
        ...(!response.ok ? { message: 'A fonte respondeu com HTTP ' + response.status } : {}),
      };
    } catch (error) {
      return {
        id: task.id,
        path: task.path,
        status: 'error',
        httpStatus: 0,
        durationMs: Date.now() - started,
        message: error instanceof Error ? error.message : 'Falha de conexão',
      };
    }
  }));

  const succeeded = checks.filter((check) => check.status === 'ok').length;
  return NextResponse.json({
    status: succeeded === checks.length ? 'ok' : succeeded > 0 ? 'partial' : 'error',
    generatedAt: new Date().toISOString(),
    scheduler: 'Vercel Cron · execução diária no plano gratuito',
    summary: { total: checks.length, succeeded, failed: checks.length - succeeded },
    checks,
    note: 'A execução diária prepara caches e verifica a disponibilidade das fontes. Não representa monitoramento em tempo real; a frequência real de cada indicador continua limitada à publicação do respectivo provedor.',
  }, {
    status: succeeded > 0 ? 200 : 503,
    headers: { 'Cache-Control': 'no-store' },
  });
}
