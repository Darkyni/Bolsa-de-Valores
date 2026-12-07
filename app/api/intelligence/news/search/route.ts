import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { searchPublicWeb } from '@/lib/intelligence/public-web-search';
export const dynamic='force-dynamic';
export async function GET(req:NextRequest){
  const db=await createSupabaseServerClient();
  if(!db)return NextResponse.json({message:'Banco não configurado.'},{status:503});
  const {data:{user}}=await db.auth.getUser();
  if(!user)return NextResponse.json({message:'Autenticação necessária.'},{status:401});
  const query=req.nextUrl.searchParams.get('q')?.trim()||'';
  const workspaceId=req.nextUrl.searchParams.get('workspaceId')||'';
  if(query.length<2||query.length>120||!workspaceId)return NextResponse.json({message:'Informe uma busca entre 2 e 120 caracteres e um espaço válido.'},{status:400});
  const [webResults, archived] = await Promise.all([
    searchPublicWeb(query, 12).catch(() => []),
    db.from('krypton_ai_news_articles')
      .select('id,title,url,publisher,description,categories,published_at,verification_status')
      .eq('owner_user_id',user.id).eq('workspace_id',workspaceId)
      .textSearch('search_document',query,{config:'simple',type:'websearch'})
      .order('published_at',{ascending:false,nullsFirst:false}).limit(12),
  ]);
  const privateResults=(archived.data||[]).map(item=>({...item,type:'private_archive'}));
  const publicResults=webResults.map(item=>({...item,type:'public_web',description:item.excerpt,published_at:item.publishedAt,verification_status:item.verification}));
  return NextResponse.json({
    query, results:[...publicResults,...privateResults],
    sources:{publicWeb:publicResults.length,privateArchive:privateResults.length},
    limitations:[...(archived.error?['O acervo privado não pôde ser consultado.']:[]),...(webResults.length?[]:['A busca pública não retornou resultados nesta tentativa.'])],
  },{headers:{'Cache-Control':'private, no-store'}});
}
