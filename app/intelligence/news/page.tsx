import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Newspaper, RadioTower } from 'lucide-react';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { NewsSourceForm } from '@/components/intelligence/news-source-form';
import { NewsSourceControls } from '@/components/intelligence/news-source-controls';

export const dynamic='force-dynamic';
export const metadata={title:'World Intelligence | Krypton'};
export default async function KryptonNewsPage(){
  const db=await createSupabaseServerClient();
  if(!db)return <main className="content"><h1>World Intelligence</h1><p>Configure a conexão com o Supabase.</p></main>;
  const {data:{user}}=await db.auth.getUser();
  if(!user)redirect('/login?next=/intelligence/news');
  const {data:workspaces}=await db.from('krypton_ai_workspaces').select('id,name').eq('owner_user_id',user.id).order('created_at',{ascending:true}).limit(1);
  const workspace=workspaces?.[0];
  if(!workspace)return <main className="content"><Link href="/intelligence">← Voltar à inteligência</Link><h1>World Intelligence</h1><p>Crie primeiro seu espaço de inteligência.</p></main>;
  const [{data:sources,error:sourceError},{data:articles,error:articleError},{count:total},{count:processed},{count:pending},{count:analyzed},{count:analysisPending},{count:failed},{data:runs,error:runError}] = await Promise.all([
    db.from('krypton_ai_news_sources').select('id,name,feed_url,enabled,poll_interval_minutes,last_fetched_at,last_success_at,last_error').eq('workspace_id',workspace.id).eq('owner_user_id',user.id).order('created_at',{ascending:false}),
    db.from('krypton_ai_news_articles').select('id,title,url,publisher,description,categories,published_at,fetched_at,verification_status,processing_status,analysis_status,ai_summary,claim_analysis,entities,language,model_name,analyzed_at').eq('workspace_id',workspace.id).eq('owner_user_id',user.id).order('published_at',{ascending:false,nullsFirst:false}).limit(40),
    db.from('krypton_ai_news_articles').select('id',{count:'exact',head:true}).eq('workspace_id',workspace.id).eq('owner_user_id',user.id),
    db.from('krypton_ai_news_articles').select('id',{count:'exact',head:true}).eq('workspace_id',workspace.id).eq('owner_user_id',user.id).eq('processing_status','indexed'),
    db.from('krypton_ai_news_articles').select('id',{count:'exact',head:true}).eq('workspace_id',workspace.id).eq('owner_user_id',user.id).eq('processing_status','pending'),
    db.from('krypton_ai_news_articles').select('id',{count:'exact',head:true}).eq('workspace_id',workspace.id).eq('owner_user_id',user.id).eq('analysis_status','analyzed'),
    db.from('krypton_ai_news_articles').select('id',{count:'exact',head:true}).eq('workspace_id',workspace.id).eq('owner_user_id',user.id).eq('analysis_status','pending'),
    db.from('krypton_ai_news_ingest_runs').select('id',{count:'exact',head:true}).eq('workspace_id',workspace.id).eq('owner_user_id',user.id).eq('status','failed'),
    db.from('krypton_ai_news_ingest_runs').select('id,status,fetched_count,inserted_count,error_count,started_at,completed_at').eq('workspace_id',workspace.id).eq('owner_user_id',user.id).order('started_at',{ascending:false}).limit(8),
  ]);
  const lastUpdated=sources?.reduce<string|null>((latest,source)=>source.last_success_at&&(!latest||source.last_success_at>latest)?source.last_success_at:latest,null)||null;
  return <main className="content">
    <section className="page-heading"><div><span className="eyebrow">KRYPTON · WORLD INTELLIGENCE</span><h1>Inteligência mundial</h1><p>Monitoramento de publicações abertas, com procedência e histórico de coleta.</p></div><Newspaper size={28}/></section>
    <p><Link href="/intelligence" style={{color:'var(--muted)',textDecoration:'none'}}>← Voltar ao núcleo de inteligência</Link></p>
    <section className="intelligence-metrics-grid" style={{marginBottom:20}}>
      {[
        ['FONTES ATIVAS',sources?.filter(s=>s.enabled).length||0],
        ['PUBLICAÇÕES ARQUIVADAS',total||0],
        ['INDEXADAS NA MEMÓRIA',processed||0],
        ['PENDENTES DE INDEXAÇÃO',pending||0],
        ['ANÁLISES POR MODELO (OPCIONAL)',analyzed||0],
        ['AGUARDANDO MODELO',analysisPending||0],
        ['FALHAS DE COLETA',failed||0],
      ].map(([label,value])=><article className="panel" key={String(label)} style={{padding:18}}><span className="eyebrow">{label}</span><strong style={{display:'block',fontSize:28,margin:'8px 0'}}>{value}</strong></article>)}
    </section>
    <p style={{color:'var(--muted)',fontSize:13}}>Modo gratuito: coleta automática diária e até cinco fontes por execução. As publicações permanecem não verificadas; resumo por modelo é opcional e fica desativado sem provedor.</p>
    <p style={{color:'var(--muted)',fontSize:13}}>Última coleta bem-sucedida: {lastUpdated?new Date(lastUpdated).toLocaleString('pt-BR'):'Nenhuma coleta confirmada'}</p>
    <section className="panel" style={{padding:20,marginBottom:20}}>
      <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:14}}><RadioTower size={20}/><h2 style={{margin:0}}>Adicionar fontes abertas</h2></div>
      <NewsSourceForm workspaceId={workspace.id}/>
      <p style={{color:'var(--muted)',fontSize:13,marginBottom:0}}>A coleta automática gratuita é diária e processa até cinco fontes elegíveis. Você também pode usar “Coletar agora” em cada fonte. A lista de feeds permitidos é restrita para reduzir risco de SSRF.</p>
    </section>
    <section className="panel" style={{padding:20,marginBottom:20}}>
      <h2>Fontes monitoradas</h2>
      {sourceError?<p role="alert">{sourceError.message}</p>:!sources?.length?<p style={{color:'var(--muted)'}}>Nenhuma fonte cadastrada.</p>:<div style={{display:'grid',gap:12}}>{sources.map(source=><article key={source.id} style={{borderTop:'1px solid var(--border)',paddingTop:12}}><strong>{source.name}</strong><p style={{margin:'4px 0',color:'var(--muted)',fontSize:13,overflowWrap:'anywhere'}}>{source.feed_url}</p><small>{source.enabled?'Ativa':'Pausada'} · Intervalo: {source.poll_interval_minutes} min · Última coleta: {source.last_fetched_at?new Date(source.last_fetched_at).toLocaleString('pt-BR'):'Ainda não coletada'}</small>{source.last_error?<p style={{color:'var(--danger,#d66)',fontSize:13}}>Falha: {source.last_error}</p>:null}<NewsSourceControls sourceId={source.id} enabled={source.enabled} pollIntervalMinutes={source.poll_interval_minutes}/></article>)}</div>}
    </section>
    <section className="panel" style={{padding:20,marginBottom:20}}>
      <h2>Histórico de coletas</h2>
      {runError?<p role="alert">{runError.message}</p>:!runs?.length?<p style={{color:'var(--muted)'}}>Nenhuma execução registrada até o momento.</p>:<div style={{display:'grid',gap:10}}>{runs.map(run=><article key={run.id} style={{borderTop:'1px solid var(--border)',paddingTop:10,display:'flex',justifyContent:'space-between',gap:12,flexWrap:'wrap'}}><span><strong>{run.status==='succeeded'?'Concluída':run.status==='failed'?'Falhou':run.status}</strong><small style={{display:'block',color:'var(--muted)'}}>{new Date(run.started_at).toLocaleString('pt-BR')}</small></span><small>{run.fetched_count} lidas · {run.inserted_count} novas · {run.error_count} falhas</small></article>)}</div>}
    </section>
    <section className="panel" style={{padding:20}}>
      <h2>Publicações coletadas</h2>
      {articleError?<p role="alert">{articleError.message}</p>:!articles?.length?<p style={{color:'var(--muted)'}}>Ainda não há publicações. Cadastre uma fonte e aguarde a próxima execução do coletor.</p>:<div style={{display:'grid',gap:16}}>{articles.map(article=><article key={article.id} style={{borderTop:'1px solid var(--border)',paddingTop:14}}><div style={{display:'flex',justifyContent:'space-between',gap:12,flexWrap:'wrap'}}><small style={{color:'var(--muted)'}}>{article.publisher||'Fonte aberta'} · {article.published_at?new Date(article.published_at).toLocaleString('pt-BR'):'Data não informada'}</small><small>{article.verification_status==='unverified'?'Não verificada':article.verification_status} · {article.processing_status==='indexed'?'Na memória':article.processing_status==='failed'?'Falha ao indexar':'Pendente'} · {article.analysis_status==='analyzed'?'Análise IA concluída':article.analysis_status==='failed'?'Análise IA falhou':'Aguardando análise IA'}</small></div><h3 style={{margin:'8px 0'}}><a href={article.url} target="_blank" rel="noreferrer" style={{color:'inherit',textDecoration:'none'}}>{article.title}</a></h3>{article.description?<p style={{color:'var(--muted)',margin:'0 0 8px'}}>{article.description}</p>:null}{article.ai_summary?<p style={{margin:'8px 0',lineHeight:1.5}}><strong>Resumo IA:</strong> {article.ai_summary}</p>:null}{Array.isArray(article.claim_analysis?.claims)&&article.claim_analysis.claims.length?<div style={{marginTop:8}}><strong style={{fontSize:13}}>Alegações extraídas (não verificadas)</strong><ul style={{margin:'6px 0',paddingLeft:20}}>{article.claim_analysis.claims.slice(0,4).map((claim:{text?:string;type?:string},index:number)=><li key={index}><small>{claim.type==='factual_claim'?'Alegação factual':claim.type==='opinion'?'Opinião':'Previsão'}: {claim.text}</small></li>)}</ul></div>:null}{Array.isArray(article.entities)&&article.entities.length?<small>Entidades: {article.entities.map((entity:{name?:string})=>entity.name).filter(Boolean).join(' · ')}</small>:null}<small style={{display:'block',marginTop:6}}>{article.categories?.join(' · ')||'geral'} · Idioma: {article.language||'und'}</small></article>)}</div>}
    </section>
  </main>;
}
