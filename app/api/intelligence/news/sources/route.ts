import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { isTrustedFeedUrl } from '@/lib/intelligence/news-feed';
export const dynamic='force-dynamic';
export async function GET(){const db=await createSupabaseServerClient();if(!db)return NextResponse.json({message:'Banco não configurado.'},{status:503});const {data:{user}}=await db.auth.getUser();if(!user)return NextResponse.json({message:'Autenticação necessária.'},{status:401});const {data,error}=await db.from('krypton_ai_news_sources').select('id,workspace_id,name,feed_url,category,language,enabled,poll_interval_minutes,last_fetched_at,last_success_at,last_error').eq('owner_user_id',user.id).order('created_at',{ascending:false}).limit(100);if(error)return NextResponse.json({message:'Falha ao consultar fontes.'},{status:500});return NextResponse.json({sources:data},{headers:{'Cache-Control':'private, no-store'}});}
export async function POST(req:NextRequest){const db=await createSupabaseServerClient();if(!db)return NextResponse.json({message:'Banco não configurado.'},{status:503});const {data:{user}}=await db.auth.getUser();if(!user)return NextResponse.json({message:'Autenticação necessária.'},{status:401});const b=await req.json().catch(()=>null) as Record<string,unknown>|null;const name=typeof b?.name==='string'?b.name.trim():'';const feedUrl=typeof b?.feedUrl==='string'?b.feedUrl.trim():'';const workspaceId=typeof b?.workspaceId==='string'?b.workspaceId:'';const category=typeof b?.category==='string'?b.category.slice(0,60):'general';const pollInterval=typeof b?.pollIntervalMinutes==='number'?b.pollIntervalMinutes:60;if(name.length<2||name.length>160||!isTrustedFeedUrl(feedUrl)||!workspaceId||![5,15,30,60,180,360,720,1440].includes(pollInterval))return NextResponse.json({message:'Informe nome, espaço e feed HTTPS de uma fonte permitida.'},{status:400});
  const {count,error:countError}=await db.from('krypton_ai_news_sources').select('id',{count:'exact',head:true}).eq('owner_user_id',user.id).eq('workspace_id',workspaceId);
  if(countError)return NextResponse.json({message:'Não foi possível validar o limite de fontes.'},{status:500});
  if((count||0)>=20)return NextResponse.json({message:'Limite de 20 fontes por espaço.'},{status:409});const {data,error}=await db.from('krypton_ai_news_sources').insert({owner_user_id:user.id,workspace_id:workspaceId,name,feed_url:feedUrl,category,poll_interval_minutes:pollInterval}).select('id,name,feed_url,category,enabled,poll_interval_minutes').single();if(error)return NextResponse.json({message:'Não foi possível cadastrar. Verifique o espaço e se a fonte já existe.'},{status:400});return NextResponse.json({source:data},{status:201,headers:{'Cache-Control':'private, no-store'}});}

export async function PATCH(req:NextRequest){
  const db=await createSupabaseServerClient();
  if(!db)return NextResponse.json({message:'Banco não configurado.'},{status:503});
  const {data:{user}}=await db.auth.getUser();
  if(!user)return NextResponse.json({message:'Autenticação necessária.'},{status:401});
  const body=await req.json().catch(()=>null) as Record<string,unknown>|null;
  const sourceId=typeof body?.sourceId==='string'?body.sourceId:'';
  const enabled=typeof body?.enabled==='boolean'?body.enabled:undefined;
  const pollInterval=typeof body?.pollIntervalMinutes==='number'?body.pollIntervalMinutes:undefined;
  if(!sourceId||(enabled===undefined&&pollInterval===undefined)||(pollInterval!==undefined&&![5,15,30,60,180,360,720,1440].includes(pollInterval)))return NextResponse.json({message:'Parâmetros de atualização inválidos.'},{status:400});
  const patch:Record<string,unknown>={updated_at:new Date().toISOString()};
  if(enabled!==undefined)patch.enabled=enabled;
  if(pollInterval!==undefined)patch.poll_interval_minutes=pollInterval;
  const {data,error}=await db.from('krypton_ai_news_sources').update(patch).eq('id',sourceId).eq('owner_user_id',user.id).select('id,enabled,poll_interval_minutes').single();
  if(error||!data)return NextResponse.json({message:'Não foi possível atualizar a fonte.'},{status:404});
  return NextResponse.json({source:data},{headers:{'Cache-Control':'private, no-store'}});
}
