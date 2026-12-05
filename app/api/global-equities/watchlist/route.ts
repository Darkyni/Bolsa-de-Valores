import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

async function authenticatedClient() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { response: NextResponse.json({ message: 'Supabase não está configurado.' }, { status: 503 }) };
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return { response: NextResponse.json({ message: 'Entre na sua conta para sincronizar sua lista.' }, { status: 401 }) };
  return { supabase, user };
}

export async function GET() {
  const auth = await authenticatedClient();
  if ('response' in auth) return auth.response;
  const { data, error } = await auth.supabase
    .from('global_equity_watchlist')
    .select('id, symbol, company_name, exchange, created_at')
    .eq('user_id', auth.user.id)
    .order('created_at', { ascending: false });
  if (error) return NextResponse.json({ message: 'Não foi possível carregar sua lista.' }, { status: 500 });
  return NextResponse.json({ items: data ?? [] }, { headers: { 'Cache-Control': 'private, no-store' } });
}

export async function POST(request: NextRequest) {
  const auth = await authenticatedClient();
  if ('response' in auth) return auth.response;
  const body = await request.json().catch(() => null) as { symbol?: unknown; companyName?: unknown; exchange?: unknown } | null;
  const symbol = typeof body?.symbol === 'string' ? body.symbol.trim().toUpperCase() : '';
  const companyName = typeof body?.companyName === 'string' ? body.companyName.trim() : '';
  const exchange = typeof body?.exchange === 'string' ? body.exchange.trim().slice(0, 80) : '';
  if (!/^[A-Z0-9.^=-]{1,12}$/.test(symbol) || companyName.length < 1 || companyName.length > 160) {
    return NextResponse.json({ message: 'Dados do ativo inválidos.' }, { status: 400 });
  }
  const { data, error } = await auth.supabase
    .from('global_equity_watchlist')
    .insert({ user_id: auth.user.id, symbol, company_name: companyName, exchange })
    .select('id, symbol, company_name, exchange, created_at')
    .single();
  if (error?.code === '23505') return NextResponse.json({ message: 'Este ativo já está na sua lista.' }, { status: 409 });
  if (error) return NextResponse.json({ message: 'Não foi possível salvar este ativo.' }, { status: 500 });
  return NextResponse.json({ item: data }, { status: 201, headers: { 'Cache-Control': 'private, no-store' } });
}

export async function DELETE(request: NextRequest) {
  const auth = await authenticatedClient();
  if ('response' in auth) return auth.response;
  const symbol = (request.nextUrl.searchParams.get('symbol') ?? '').trim().toUpperCase();
  if (!/^[A-Z0-9.^=-]{1,12}$/.test(symbol)) return NextResponse.json({ message: 'Ticker inválido.' }, { status: 400 });
  const { data, error } = await auth.supabase
    .from('global_equity_watchlist')
    .delete()
    .eq('user_id', auth.user.id)
    .eq('symbol', symbol)
    .select('id');
  if (error) return NextResponse.json({ message: 'Não foi possível remover este ativo.' }, { status: 500 });
  return NextResponse.json({ deleted: Boolean(data?.length) }, { headers: { 'Cache-Control': 'private, no-store' } });
}
