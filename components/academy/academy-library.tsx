'use client';

import { useEffect, useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, Clock3, GraduationCap, Search, X, ChevronRight, Layers3, Bookmark } from 'lucide-react';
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
  function gradeLesson(lessonId: string, grade: number) {
    setReviews((current) => ({ ...current, [lessonId]: reviewCard(current[lessonId] ?? createReviewState(), grade) }));
  }

  return <div className="academy-library academy-minimal">
    <style jsx>{`
      .academy-minimal{display:grid;gap:22px}.academy-hero{display:grid;grid-template-columns:1fr auto;gap:18px;align-items:center;padding:20px;border:1px solid var(--border-subtle);border-radius:18px;background:var(--surface-secondary)}
      .academy-hero h2{font-size:20px;margin:5px 0}.academy-hero p{margin:0;color:var(--text-secondary);font-size:13px}
      .academy-progress-ring{font-size:25px;font-weight:750;min-width:64px;text-align:center}.academy-progress-track{height:5px;border-radius:9px;background:var(--surface-tertiary);overflow:hidden;margin-top:14px}.academy-progress-track span{display:block;height:100%;background:var(--accent);border-radius:9px}
      .academy-section-head{display:flex;align-items:end;justify-content:space-between;gap:12px}.academy-section-head h2{font-size:17px;margin:3px 0}.academy-section-head p{margin:0;color:var(--text-secondary);font-size:12px}
      .academy-track-grid{display:flex;gap:10px;overflow-x:auto;padding:2px 2px 12px;scroll-snap-type:x mandatory}.academy-track{flex:0 0 220px;scroll-snap-align:start;text-align:left;border:1px solid var(--border-subtle);border-radius:15px;padding:14px;background:var(--surface-primary);color:var(--text-primary);display:grid;gap:7px;cursor:pointer}.academy-track.selected{border-color:var(--accent);background:var(--surface-secondary)}.academy-track span{font-size:10px;color:var(--accent);font-weight:700;text-transform:uppercase;letter-spacing:.06em}.academy-track strong{font-size:14px}.academy-track small,.academy-track em{font-size:11px;color:var(--text-secondary);font-style:normal;line-height:1.4}
      .academy-toolbar{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.academy-search{display:flex;align-items:center;gap:8px;max-width:340px;flex:1;border:1px solid var(--border-subtle);border-radius:12px;padding:9px 11px}.academy-search input{border:0;outline:0;background:transparent;color:inherit;width:100%;min-width:0}.academy-filter{border:1px solid var(--border-subtle);border-radius:999px;padding:8px 12px;background:transparent;color:inherit;font-size:12px;white-space:nowrap}
      .academy-results{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:10px}.academy-result{display:flex;align-items:center;gap:12px;text-align:left;padding:14px;border:1px solid var(--border-subtle);border-radius:14px;background:var(--surface-primary);color:inherit;cursor:pointer;min-width:0}.academy-result:hover{border-color:var(--accent)}.academy-result-icon{width:34px;height:34px;border-radius:10px;background:var(--surface-secondary);display:grid;place-items:center;flex:none;color:var(--accent)}.academy-result-copy{min-width:0;flex:1}.academy-result-copy strong{display:block;font-size:13px;line-height:1.35}.academy-result-copy small{display:block;color:var(--text-secondary);font-size:11px;margin-top:4px}.academy-dialog-backdrop{position:fixed;inset:0;background:rgba(8,10,20,.62);z-index:1000;display:flex;align-items:center;justify-content:center;padding:16px}.academy-dialog{width:min(760px,100%);max-height:min(88dvh,900px);overflow:auto;background:var(--surface-primary);color:var(--text-primary);border:1px solid var(--border-subtle);border-radius:20px;box-shadow:0 24px 80px rgba(0,0,0,.28)}.academy-dialog-head{position:sticky;top:0;display:flex;justify-content:space-between;gap:14px;align-items:center;padding:16px 20px;background:var(--surface-primary);border-bottom:1px solid var(--border-subtle);z-index:1}.academy-dialog-head h2{font-size:18px;margin:3px 0}.academy-dialog-close{border:0;background:var(--surface-secondary);border-radius:10px;padding:8px;color:inherit;cursor:pointer}.academy-dialog-body{padding:20px;display:grid;gap:16px}.academy-dialog-body p{line-height:1.65;font-size:14px}.academy-dialog-body li{margin:7px 0;font-size:13px;line-height:1.5}.academy-callout{padding:14px;border-radius:13px;background:var(--surface-secondary)}.academy-action{border:0;border-radius:11px;padding:11px 14px;background:var(--accent);color:white;font-weight:650;cursor:pointer}.academy-action.done{background:var(--surface-secondary);color:var(--text-primary);border:1px solid var(--border-subtle)}.academy-disclaimer{font-size:11px;color:var(--text-secondary);margin:0}
      @media(max-width:600px){.academy-hero{padding:15px}.academy-track{flex-basis:190px}.academy-dialog-backdrop{padding:7px;align-items:end}.academy-dialog{max-height:92dvh;border-radius:18px 18px 10px 10px}.academy-dialog-body{padding:15px}}
    `}</style>
    <section className="academy-hero">
      <div><span className="eyebrow">SUA JORNADA DE FORMAÇÃO</span><h2>Aprenda a investir com método.</h2><p>{completed.length} aulas concluídas · {dueReviews} revisões pendentes</p><div className="academy-progress-track"><span style={{width:`${progress}%`}}/></div></div>
      <div className="academy-progress-ring">{progress}%</div>
    </section>
    <section>
      <div className="academy-section-head"><div><span className="eyebrow">PERCURSOS</span><h2>Trilhas de aprendizagem</h2><p>Escolha um tema para filtrar a biblioteca.</p></div></div>
      <div className="academy-track-grid">
        <button className={`academy-track ${activeTrack==='all'?'selected':''}`} onClick={()=>setActiveTrack('all')}><span>Biblioteca completa</span><strong>Todos os conteúdos</strong><small>Explore todo o acervo da Academia.</small><em>{lessons.length} aulas disponíveis</em></button>
        {tracks.map((track)=><button className={`academy-track ${activeTrack===track.id?'selected':''}`} key={track.id} onClick={()=>setActiveTrack(activeTrack===track.id?'all':track.id)}><span>{track.level}</span><strong>{track.title}</strong><small>{track.description}</small><em>{completed.filter((id)=>lessons.find((l)=>l.id===id)?.track===track.id).length} concluídas</em></button>)}
      </div>
    </section>
    <section>
      <div className="academy-section-head"><div><span className="eyebrow">BIBLIOTECA DE CONHECIMENTO</span><h2>Materiais e exercícios</h2><p>Abra um conteúdo para estudar em uma janela dedicada.</p></div></div>
      <div className="academy-toolbar"><label className="academy-search"><Search size={15}/><input value={query} onChange={(e)=>setQuery(e.target.value)} placeholder="Buscar assunto ou conceito"/></label><button className="academy-filter" onClick={()=>setActiveTrack('all')}>Limpar filtros</button></div>
      <div className="academy-results">{filtered.map((lesson)=>{const done=completed.includes(lesson.id);return <button className="academy-result" key={lesson.id} onClick={()=>setActiveLesson(lesson.id)}><span className="academy-result-icon">{done?<CheckCircle2 size={17}/>:<BookOpen size={17}/>}</span><span className="academy-result-copy"><strong>{lesson.title}</strong><small>{tracks.find((t)=>t.id===lesson.track)?.title} · {lesson.level} · {lesson.duration} min</small></span><ChevronRight size={16}/></button>})}{filtered.length===0&&<p>Nenhum material encontrado.</p>}</div>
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
