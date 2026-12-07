import { NextRequest, NextResponse } from 'next/server';
import { isAuthorizedCronRequest } from '@/lib/intelligence/cron-auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// Native Vercel Cron entrypoint. The free Hobby schedule is daily; it reuses
// the existing server-only CRON_SECRET and never exposes the service-role key.
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET || process.env.KRYPTON_CRON_SECRET;
  if (!isAuthorizedCronRequest(request.headers.get('authorization'), secret)) {
    return NextResponse.json({ status: 'unauthorized' }, { status: 401 });
  }

  try {
    const response = await fetch(new URL('/api/intelligence/news/ingest', request.nextUrl.origin), {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secret}`,
        'Content-Type': 'application/json',
      },
      body: '{}',
      cache: 'no-store',
      signal: AbortSignal.timeout(55_000),
    });
    const payload = await response.json().catch(() => ({ message: 'Resposta inválida do coletor.' }));
    if (!response.ok) {
      return NextResponse.json({ status: 'ingestion_failed', ingestion: payload }, { status: 502 });
    }
    return NextResponse.json({ status: 'completed', ingestion: payload }, {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch {
    return NextResponse.json({ status: 'ingestion_failed', message: 'O coletor de notícias não respondeu dentro do limite.' }, { status: 502 });
  }
}
