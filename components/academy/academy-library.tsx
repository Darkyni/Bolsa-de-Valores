'use client';

import { useEffect, useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, GraduationCap, Search, X, ChevronRight } from 'lucide-react';
import { lessons, tracks } from '@/lib/academy/curriculum';
import { createReviewState, isReviewDue, reviewCard, type ReviewState } from '@/lib/learning/spaced-repetition';

const STORAGE_KEY = 'finance-intelligence-academy-progress-v1';
const REVIEW_STORAGE_KEY = 'finance-intelligence-academy-reviews-v1';

export function AcademyLibrary() {
  const [completed, setCompleted] = useState<string[]>([]);
  const [reviews, setReviews] = useState<Record<string, ReviewState>>({});
  const [activeTrack, setActiveTrack] = useState('all');
  const [query, setQuery] = useState('');
  const [activeLesson, setActiveLesson] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [showAll, setShowAll] = useState(false);
  useEffect(() => {
    try { const raw = localStorage.getItem(STORAGE_KEY); if (raw) setCompleted(JSON.parse(raw) as string[]); } catch {}
    try { const raw = localStorage.getItem(REVIEW_STORAGE_KEY); if (raw) setReviews(JSON.parse(raw) as Record<string, ReviewState>); } catch {}
    setReady(true);
  }, []);
  useEffect(() => { if (ready) { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(completed)); } catch {} } }, [completed, ready]);
  useEffect(() => { if (ready) { try { localStorage.setItem(REVIEW_STORAGE_KEY, JSON.stringify(reviews)); } catch {} } }, [reviews, ready]);

  const filtered = useMemo(() => lessons.filter((lesson) => (activeTrack === 'all' || lesson.track === activeTrack) && `${lesson.title} ${lesson.content.join(' ')}`.toLocaleLowerCase('pt-BR').includes(query.toLocaleLowerCase('pt-BR'))), [activeTrack, query]);
  const progress = lessons.length ? Math.round((completed.filter((id) => lessons.some((lesson) => lesson.id === id)).length / lessons.length) * 100) : 0;
  const dueReviews = Object.values(reviews).filter((review) => isReviewDue(review)).length;
  const selectedLesson = lessons.find((lesson) => lesson.id === activeLesson);
  const visibleLessons = showAll || query.trim() || activeTrack !== 'all' ? filtered : filtered.slice(0, 6);
  function gradeLesson(lessonId: string, grade: number) {
    setReviews((current) => ({ ...current, [lessonId]: reviewCard(current[lessonId] ?? createReviewState(), grade) }));
  }

  return <div className="academy-library academy-minimal">
    <style jsx>{`
      .academy-minimal{display:grid;gap:16px;max-width:1120px;margin:0 auto}
      .academy-top{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:2px 0 12px;border-bottom:1px solid var(--border-subtle)}
      .academy-top h2{font-size:21px;letter-spacing:-.035em;margin:3px 0 0}.academy-top p{margin:3px 0 0;color:var(--text-secondary);font-size:12px}
      .academy-progress{display:flex;align-items:center;gap:9px;min-width:120px}.academy-progress strong{font-size:13px;white-space:nowrap}.academy-progress-track{height:5px;width:76px;background:var(--surface-tertiary);border-radius:9px;overflow:hidden}.academy-progress-track span{display:block;height:100%;background:var(--accent);border-radius:9px}
      .academy-track-area{display:grid;gap:9px}.academy-label{font-size:10px;color:var(--text-secondary);font-weight:700;letter-spacing:.08em;text-transform:uppercase}
      .academy-track-grid{display:flex;gap:7px;overflow-x:auto;padding:0 0 3px;scrollbar-width:thin}
      .academy-track{flex:none;border:1px solid var(--border-subtle);border-radius:999px;padding:8px 12px;background:var(--surface-primary);color:var(--text-secondary);font-size:12px;white-space:nowrap;cursor:pointer}
      .academy-track.selected{border-color:var(--accent);background:var(--surface-secondary);color:var(--text-primary);font-weight:650}
      .academy-toolbar{display:flex;gap:8px;align-items:center;justify-content:space-between}
      .academy-search{display:flex;align-items:center;gap:8px;max-width:440px;flex:1;border:1px solid var(--border-subtle);border-radius:10px;padding:9px 11px;background:var(--surface-primary)}.academy-search input{border:0;outline:0;background:transparent;color:inherit;width:100%;min-width:0;font-size:13px}
      .academy-filter{border:0;background:transparent;color:var(--text-secondary);font-size:12px;padding:8px;cursor:pointer}
      .academy-results{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}
      .academy-result{display:flex;align-items:center;gap:10px;text-align:left;padding:11px 12px;border:1px solid var(--border-subtle);border-radius:11px;background:var(--surface-primary);color:inherit;cursor:pointer;min-width:0;transition:border-color .15s}
      .academy-result:hover{border-color:var(--accent)}.academy-result-icon{width:28px;height:28px;border-radius:8px;background:var(--surface-secondary);display:grid;place-items:center;flex:none;color:var(--accent)}
      .academy-result-copy{min-width:0;flex:1}.academy-result-copy strong{display:block;font-size:12px;line-height:1.35}.academy-result-copy small{display:block;color:var(--text-secondary);font-size:10px;margin-top:3px}
      .academy-more{justify-self:center;border:1px solid var(--border-subtle);background:transparent;color:var(--text-secondary);border-radius:999px;padding:8px 15px;font-size:12px;cursor:pointer}
      .academy-dialog-backdrop{position:fixed;inset:0;background:rgba(8,10,20,.62);z-index:1000;display:flex;align-items:center;justify-content:center;padding:16px}
      .academy-dialog{width:min(760px,100%);max-height:min(88dvh,900px);overflow:auto;background:var(--surface-primary);color:var(--text-primary);border:1px solid var(--border-subtle);border-radius:18px;box-shadow:0 24px 80px rgba(0,0,0,.28)}
      .academy-dialog-head{position:sticky;top:0;display:flex;justify-content:space-between;gap:14px;align-items:center;padding:14px 18px;background:var(--surface-primary);border-bottom:1px solid var(--border-subtle);z-index:1}
      .academy-dialog-head h2{font-size:17px;margin:3px 0}.academy-dialog-close{border:0;background:var(--surface-secondary);border-radius:9px;padding:8px;color:inherit;cursor:pointer}
      .academy-dialog-body{padding:18px;display:grid;gap:14px}.academy-dialog-body p{line-height:1.6;font-size:13px}.academy-dialog-body li{margin:6px 0;font-size:12px;line-height:1.5}
      .academy-callout{padding:12px;border-radius:11px;background:var(--surface-secondary)}.academy-action{border:0;border-radius:10px;padding:10px 13px;background:var(--accent);color:white;font-weight:650;cursor:pointer}.academy-action.done{background:var(--surface-secondary);color:var(--text-primary);border:1px solid var(--border-subtle)}
      .academy-disclaimer{font-size:10px;color:var(--text-secondary);margin:0;padding-top:3px}
      @media(max-width:640px){.academy-minimal{gap:13px}.academy-top h2{font-size:18px}.academy-progress{min-width:0;gap:6px}.academy-progress-track{width:44px}.academy-results{grid-template-columns:1fr}.academy-result{padding:10px}.academy-dialog-backdrop{padding:6px;align-items:end}.academy-dialog{max-height:92dvh;border-radius:16px 16px 9px 9px}.academy-dialog-body{padding:14px}}
    `}</style>
    <header className="academy-top">
      <div><span className="academy-label">Krypton Academy</span><h2>Aprenda no seu ritmo</h2><p>{completed.length} aulas concluídas · {dueReviews} revisões pendentes</p></div>
      <div className="academy-progress"><div className="academy-progress-track"><span style={{width:`${progress}%`}}/></div><strong>{progress}%</strong></div>
    </header>
    <section className="academy-track-area">
      <span className="academy-label">Explorar por assunto</span>
      <div className="academy-track-grid">
        <button className={`academy-track ${activeTrack==='all'?'selected':''}`} onClick={()=>{setActiveTrack('all');setShowAll(false)}}>Todos os temas</button>
        {tracks.map((track)=><button className={`academy-track ${activeTrack===track.id?'selected':''}`} key={track.id} onClick={()=>{setActiveTrack(activeTrack===track.id?'all':track.id);setShowAll(false)}}>{track.title}</button>)}
      </div>
    </section>
    <section className="academy-library-section">
      <div className="academy-toolbar"><label className="academy-search"><Search size={15}/><input value={query} onChange={(e)=>{setQuery(e.target.value);setShowAll(false)}} placeholder="Buscar aula ou conceito"/></label><button className="academy-filter" onClick={()=>{setQuery('');setActiveTrack('all');setShowAll(false)}}>Limpar</button></div>
      <div className="academy-results">{visibleLessons.map((lesson)=>{const done=completed.includes(lesson.id);return <button className="academy-result" key={lesson.id} onClick={()=>setActiveLesson(lesson.id)}><span className="academy-result-icon">{done?<CheckCircle2 size={15}/>:<BookOpen size={15}/>}</span><span className="academy-result-copy"><strong>{lesson.title}</strong><small>{tracks.find((t)=>t.id===lesson.track)?.title} · {lesson.duration} min</small></span><ChevronRight size={15}/></button>})}{filtered.length===0&&<p>Nenhum material encontrado.</p>}</div>
      {!query.trim()&&activeTrack==='all'&&filtered.length>6&&<button className="academy-more" onClick={()=>setShowAll((value)=>!value)}>{showAll?'Mostrar menos':`Ver todas as ${filtered.length} aulas`}</button>}
    </section>
    {selectedLesson&&<div className="academy-dialog-backdrop" role="presentation" onMouseDown={(e)=>{if(e.target===e.currentTarget)setActiveLesson(null)}}><section className="academy-dialog" role="dialog" aria-modal="true" aria-labelledby="academy-dialog-title"><header className="academy-dialog-head"><div><span className="eyebrow">{tracks.find((t)=>t.id===selectedLesson.track)?.title} · {selectedLesson.level}</span><h2 id="academy-dialog-title">{selectedLesson.title}</h2></div><button className="academy-dialog-close" aria-label="Fechar conteúdo" onClick={()=>setActiveLesson(null)}><X size={18}/></button></header><div className="academy-dialog-body">
      <div><strong><GraduationCap size={15}/> Objetivos de aprendizagem</strong><ul>{selectedLesson.objectives.map((o)=><li key={o}>{o}</li>)}</ul></div>
      {selectedLesson.simpleExplanation&&<div className="academy-callout"><strong>Em palavras simples</strong><p>{selectedLesson.simpleExplanation}</p>{selectedLesson.everydayExample&&<small>Exemplo: {selectedLesson.everydayExample}</small>}</div>}
      <div>{selectedLesson.content.map((paragraph,i)=><p key={i}>{paragraph}</p>)}</div>
      <div className="academy-callout"><strong>Desafio de aprendizagem</strong><p>{selectedLesson.exercise}</p><small>Responda com suas próprias palavras antes de consultar outras fontes.</small></div>
      <div><strong>Revisão espaçada</strong><p>{reviews[selectedLesson.id]? `Próxima revisão: ${new Date(reviews[selectedLesson.id].dueAt).toLocaleDateString('pt-BR')} · intervalo: ${reviews[selectedLesson.id].intervalDays} dia(s).`:'Avalie sua lembrança para programar a próxima revisão.'}</p><div className="review-grade-actions"><button onClick={()=>gradeLesson(selectedLesson.id,1)}>Não lembrei</button><button onClick={()=>gradeLesson(selectedLesson.id,3)}>Com esforço</button><button onClick={()=>gradeLesson(selectedLesson.id,5)}>Lembrei bem</button></div></div>
      <div><strong>Fontes para aprofundamento</strong><ul>{selectedLesson.sources.map((s)=><li key={s.url}><a href={s.url} target="_blank" rel="noreferrer">{s.label} ↗</a></li>)}</ul></div>
      <button className={`academy-action ${completed.includes(selectedLesson.id)?'done':''}`} onClick={()=>setCompleted((current)=>completed.includes(selectedLesson.id)?current.filter((id)=>id!==selectedLesson.id):[...current,selectedLesson.id])}>{completed.includes(selectedLesson.id)?'Aula concluída — desfazer':'Marcar aula como concluída'}</button>
    </div></section></div>}
    <p className="academy-disclaimer">Conteúdo educacional geral. Confirme sempre a versão vigente de regulamentos, tributação e documentos dos produtos. Exemplos hipotéticos não representam resultados reais.</p>
  </div>;
}
