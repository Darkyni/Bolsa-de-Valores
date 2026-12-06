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
    .select('id, symbol, company_name, exchange, display_order, created_at')
    .eq('user_id', auth.user.id)
    .order('display_order', { ascending: true })
    .order('created_at', { ascending: true });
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
  const { data: lastItems, error: orderError } = await auth.supabase
    .from('global_equity_watchlist')
    .select('display_order')
    .eq('user_id', auth.user.id)
    .order('display_order', { ascending: false })
    .limit(1);
  if (orderError) return NextResponse.json({ message: 'Não foi possível preparar sua lista.' }, { status: 500 });
  const displayOrder = (lastItems?.[0]?.display_order ?? -1) + 1;
  const { data, error } = await auth.supabase
    .from('global_equity_watchlist')
    .insert({ user_id: auth.user.id, symbol, company_name: companyName, exchange, display_order: displayOrder })
    .select('id, symbol, company_name, exchange, display_order, created_at')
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

export async function PUT(request: NextRequest) {
  const auth = await authenticatedClient();
  if ('response' in auth) return auth.response;
  const body = await request.json().catch(() => null) as { symbols?: unknown } | null;
  const symbols = Array.isArray(body?.symbols) ? body.symbols : null;
  if (!symbols || symbols.length > 100 || symbols.some((value) => typeof value !== 'string' || !/^[A-Z0-9.^=-]{1,12}$/.test(value))) {
    return NextResponse.json({ message: 'Ordem de favoritos inválida.' }, { status: 400 });
  }
  const unique = [...new Set(symbols as string[])];
  if (unique.length !== symbols.length) return NextResponse.json({ message: 'A lista contém ativos duplicados.' }, { status: 400 });
  const { data: owned, error: readError } = await auth.supabase
    .from('global_equity_watchlist')
    .select('symbol')
    .eq('user_id', auth.user.id);
  if (readError) return NextResponse.json({ message: 'Não foi possível validar sua lista.' }, { status: 500 });
  const ownedSymbols = new Set((owned ?? []).map((item) => item.symbol));
  if (unique.some((symbol) => !ownedSymbols.has(symbol)) || unique.length !== ownedSymbols.size) {
    return NextResponse.json({ message: 'A lista enviada não corresponde aos seus favoritos salvos.' }, { status: 409 });
  }
  for (const [display_order, symbol] of unique.entries()) {
    const { error } = await auth.supabase
      .from('global_equity_watchlist')
      .update({ display_order })
      .eq('user_id', auth.user.id)
      .eq('symbol', symbol);
    if (error) return NextResponse.json({ message: 'Não foi possível salvar a ordem dos favoritos.' }, { status: 500 });
  }
  return NextResponse.json({ saved: true, symbols: unique }, { headers: { 'Cache-Control': 'private, no-store' } });
}
