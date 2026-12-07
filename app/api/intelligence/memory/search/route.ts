import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
export const dynamic='force-dynamic';
export async function GET(req:NextRequest){
  const db=await createSupabaseServerClient();
  if(!db)return NextResponse.json({message:'Banco não configurado.'},{status:503});
  const {data:{user}}=await db.auth.getUser();
  if(!user)return NextResponse.json({message:'Autenticação necessária.'},{status:401});
  const query=req.nextUrl.searchParams.get('q')?.trim()||'';
  const workspaceId=req.nextUrl.searchParams.get('workspaceId')||'';
  if(query.length<2||query.length>120||!workspaceId)return NextResponse.json({message:'Informe uma busca entre 2 e 120 caracteres e um espaço válido.'},{status:400});
  const {data,error}=await db.from('krypton_ai_memory_items')
    .select('id,memory_type,title,content,source_refs,tags,confidence,verification_status,observed_at,metadata')
    .eq('owner_user_id',user.id).eq('workspace_id',workspaceId)
    .textSearch('search_document',query,{config:'simple',type:'websearch'})
    .order('observed_at',{ascending:false,nullsFirst:false}).limit(25);
  if(error)return NextResponse.json({message:'Falha na recuperação da memória.'},{status:500});
  return NextResponse.json({query,results:data||[]},{headers:{'Cache-Control':'private, no-store'}});
}
