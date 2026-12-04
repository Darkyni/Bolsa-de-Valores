import { NextResponse, type NextRequest } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get('code');
  const requested = requestUrl.searchParams.get('next') ?? '/investor';
  const nextPath = requested.startsWith('/') && !requested.startsWith('//') && !requested.includes('\\\\') ? requested : '/investor';
  const supabase = await createSupabaseServerClient();

  if (code && supabase) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(nextPath, requestUrl.origin));
  }

  return NextResponse.redirect(new URL('/login?error=auth_callback', requestUrl.origin));
}
