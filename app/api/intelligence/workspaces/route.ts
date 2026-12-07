import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.json({ message: 'A conexão com o banco ainda não está configurada.' }, { status: 503 });

  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ message: 'Entre na sua conta para criar seu espaço de inteligência.' }, { status: 401 });

  const { count, error: countError } = await supabase\n    .from('krypton_ai_workspaces')\n    .select('id', { count: 'exact', head: true })\n    .eq('owner_user_id', user.id);\n  if (countError) return NextResponse.json({ message: 'Não foi possível validar seus espaços existentes.' }, { status: 500 });\n  if ((count ?? 0) >= 10) return NextResponse.json({ message: 'O limite inicial é de 10 espaços por conta.' }, { status: 409 });\n\n  const body = await request.json().catch(() => null) as { name?: unknown } | null;
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  if (name.length < 1 || name.length > 100) {
    return NextResponse.json({ message: 'O nome deve ter entre 1 e 100 caracteres.' }, { status: 400 });
  }

  const { data, error } = await supabase
    .from('krypton_ai_workspaces')
    .insert({ owner_user_id: user.id, name, purpose: 'general_intelligence' })
    .select('id,name,status,created_at')
    .single();

  if (error) {
    return NextResponse.json({ message: 'Não foi possível criar o espaço. Verifique a configuração do banco e as permissões.' }, { status: 500 });
  }

  return NextResponse.json({ workspace: data }, { status: 201, headers: { 'Cache-Control': 'private, no-store' } });
}
