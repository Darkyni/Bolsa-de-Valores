'use client';

import { useEffect, useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, GraduationCap, Search, X, ChevronRight, Sparkles, Clock3, Target } from 'lucide-react';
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

  return <div className="academy-redesign">
    <style jsx>{`
      .academy-redesign{width:100%;max-width:1120px;min-width:0;margin:26px auto 0;display:grid;gap:22px;color:var(--text-primary,#182433);overflow:clip}
      .academy-hero{position:relative;isolation:isolate;display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:24px;padding:25px 28px;border:1px solid #dce8e5;border-radius:18px;background:linear-gradient(115deg,#f1f8f5 0%,#f8fafc 58%,#edf4fa 100%);overflow:hidden}
      .academy-hero:after{content:'';position:absolute;z-index:-1;width:230px;height:230px;border-radius:50%;right:8%;top:-150px;border:1px solid #b8d4cb;box-shadow:0 0 0 25px #dcebe455,0 0 0 55px #dcebe433}
      .hero-kicker{display:flex;align-items:center;gap:7px;color:#477b6b;font-size:10px;font-weight:800;letter-spacing:.13em;text-transform:uppercase}
      .academy-hero h2{font:800 clamp(21px,3vw,28px)/1.15 var(--display,Manrope,sans-serif);letter-spacing:-.045em;margin:9px 0 6px;color:#1c3540}
      .academy-hero p{margin:0;color:#637782;font-size:12px;line-height:1.6;max-width:510px}
      .hero-progress{width:178px;flex:none;padding:15px;border:1px solid #dce8e5;border-radius:14px;background:#ffffffc9;backdrop-filter:blur(8px)}
      .hero-progress-top{display:flex;justify-content:space-between;align-items:center;gap:8px;color:#61767a;font-size:10px}
      .hero-progress-top strong{font:700 17px var(--mono,monospace);color:#2d6e5c}
      .progress-track{height:6px;background:#e6eeeb;border-radius:20px;overflow:hidden;margin:10px 0 7px}
      .progress-track span{display:block;height:100%;background:linear-gradient(90deg,#4d9b7e,#78b79b);border-radius:20px;transition:width .25s}
      .hero-progress small{font-size:9px;color:#82918f}
      .academy-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
      .academy-stat{display:flex;align-items:center;gap:11px;padding:13px 15px;border:1px solid var(--border-subtle,#e5e9ed);border-radius:13px;background:var(--surface-primary,#fff);min-width:0}
      .stat-icon{width:34px;height:34px;display:grid;place-items:center;flex:none;border-radius:10px;background:#edf5f1;color:#3d8068}
      .academy-stat strong{display:block;font:700 15px var(--mono,monospace);color:var(--text-primary,#253746)}
      .academy-stat small{display:block;margin-top:2px;color:var(--text-secondary,#7a8792);font-size:10px}
      .library-heading{display:flex;align-items:flex-end;justify-content:space-between;gap:14px;margin-bottom:12px}
      .section-kicker{font-size:9px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#78918a}
      .library-heading h3{font:750 19px var(--display,Manrope,sans-serif);letter-spacing:-.035em;margin:5px 0 0;color:var(--text-primary,#22313e)}
      .library-heading p{font-size:11px;color:var(--text-secondary,#7b8792);margin:4px 0 0}
      .result-count{font-size:10px;color:#71847d;white-space:nowrap;padding:7px 10px;background:#f0f5f2;border-radius:99px}
      .library-controls{display:grid;grid-template-columns:minmax(0,1fr) minmax(220px,310px);gap:12px;align-items:center;margin-bottom:14px}
      .track-list{display:flex;gap:7px;flex-wrap:wrap;min-width:0}
      .track-chip{border:1px solid var(--border-subtle,#e4e8ec);border-radius:99px;padding:8px 12px;background:var(--surface-primary,#fff);color:var(--text-secondary,#687782);font:600 10px var(--sans,Arial);white-space:nowrap;cursor:pointer;transition:all .15s}
      .track-chip:hover{border-color:#a9c9bb;color:#356c59}
      .track-chip.active{border-color:#477f69;background:#eaf3ee;color:#2e6b55}
      .search-box{height:39px;display:flex;align-items:center;gap:9px;padding:0 12px;border:1px solid var(--border-subtle,#e3e8ec);border-radius:11px;background:var(--surface-primary,#fff);color:#82918e;min-width:0}
      .search-box:focus-within{border-color:#8eb5a3;box-shadow:0 0 0 3px #76a88d1a}
      .search-box input{width:100%;min-width:0;border:0;outline:0;background:transparent;color:var(--text-primary,#243440);font:12px var(--sans,Arial)}
      .search-box input::placeholder{color:#9aa6a8}
      .lesson-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;min-width:0}
      .lesson-card{display:flex;align-items:center;gap:12px;text-align:left;width:100%;min-width:0;padding:14px;border:1px solid var(--border-subtle,#e4e9ec);border-radius:13px;background:var(--surface-primary,#fff);color:inherit;cursor:pointer;transition:transform .16s,border-color .16s,box-shadow .16s}
      .lesson-card:hover{transform:translateY(-1px);border-color:#b5d0c2;box-shadow:0 7px 18px #294d3a0c}
      .lesson-icon{width:37px;height:37px;display:grid;place-items:center;flex:none;border-radius:11px;background:#f0f5f3;color:#52816e}
      .lesson-copy{min-width:0;flex:1}
      .lesson-copy strong{display:block;font-size:12px;line-height:1.4;font-weight:700;color:var(--text-primary,#263746);overflow-wrap:anywhere}
      .lesson-copy small{display:block;margin-top:5px;color:var(--text-secondary,#82909a);font-size:10px;line-height:1.3}
      .lesson-arrow{color:#a0ada8;flex:none}
      .empty-results{grid-column:1/-1;padding:26px;text-align:center;border:1px dashed #d9e2df;border-radius:13px;color:#82918e;font-size:12px}
      .show-more{justify-self:center;border:1px solid #dce7e1;border-radius:99px;background:transparent;color:#477662;padding:9px 16px;font:650 11px var(--sans,Arial);cursor:pointer}
      .academy-disclaimer{margin:0;padding-top:4px;color:var(--text-secondary,#8b969d);font-size:10px;line-height:1.6}
      .academy-dialog-backdrop{position:fixed;inset:0;background:rgba(12,22,28,.62);z-index:1000;display:flex;align-items:center;justify-content:center;padding:16px}
      .academy-dialog{width:min(760px,100%);max-height:min(88dvh,900px);overflow:auto;background:var(--surface-primary,#fff);color:var(--text-primary,#182433);border:1px solid var(--border-subtle,#e4e8ec);border-radius:18px;box-shadow:0 24px 80px rgba(0,0,0,.28)}
      .dialog-head{position:sticky;top:0;display:flex;justify-content:space-between;gap:14px;align-items:center;padding:16px 19px;background:var(--surface-primary,#fff);border-bottom:1px solid var(--border-subtle,#e4e8ec);z-index:1}
      .dialog-head h2{font-size:17px;line-height:1.35;margin:4px 0 0}
      .dialog-close{width:34px;height:34px;border:0;background:var(--surface-secondary,#f2f5f4);border-radius:10px;color:inherit;display:grid;place-items:center;cursor:pointer;flex:none}
      .dialog-body{padding:19px;display:grid;gap:15px}
      .dialog-body p{line-height:1.65;font-size:13px}
      .dialog-body li{margin:6px 0;font-size:12px;line-height:1.5}
      .dialog-callout{padding:14px;border-radius:12px;background:var(--surface-secondary,#f1f5f3)}
      .dialog-callout p{margin:6px 0}
      .dialog-action{border:0;border-radius:10px;padding:11px 14px;background:#397b63;color:white;font-weight:700;cursor:pointer}
      .dialog-action.done{background:#eaf3ee;color:#356e58;border:1px solid #cfe1d6}
      .review-grade-actions{display:flex;gap:7px;flex-wrap:wrap}
      .review-grade-actions button{border:1px solid var(--border-subtle,#e4e8ec);border-radius:8px;background:var(--surface-primary,#fff);padding:8px 10px;color:inherit;font-size:11px;cursor:pointer}
      @media(max-width:760px){
        .academy-redesign{margin-top:18px;gap:17px}
        .academy-hero{grid-template-columns:minmax(0,1fr);padding:20px;border-radius:15px;gap:15px}
        .hero-progress{width:100%}
        .academy-stats{gap:7px}
        .academy-stat{padding:10px;gap:8px}
        .stat-icon{width:30px;height:30px}
        .academy-stat strong{font-size:13px}
        .academy-stat small{font-size:9px}
        .library-controls{grid-template-columns:minmax(0,1fr);gap:11px}
        .track-list{flex-wrap:nowrap;overflow-x:auto;padding:1px 1px 7px;scrollbar-width:thin;overscroll-behavior-x:contain}
        .track-chip{flex:none}
        .lesson-grid{grid-template-columns:minmax(0,1fr);gap:8px}
        .lesson-card{padding:12px}
        .library-heading h3{font-size:17px}
      }
      @media(max-width:390px){.academy-stats{grid-template-columns:repeat(3,minmax(0,1fr))}.academy-stat{display:block}.stat-icon{margin-bottom:7px}.academy-stat small{line-height:1.25}}
      @media(prefers-reduced-motion:reduce){.academy-redesign *{transition:none!important}}
    `}</style>

    <section className="academy-hero">
      <div>
        <div className="hero-kicker"><Sparkles size={13}/> Sua jornada de conhecimento</div>
        <h2>Invista primeiro em conhecimento.</h2>
        <p>Aprenda a analisar oportunidades, entender riscos e tomar decisões financeiras com mais clareza — no seu ritmo.</p>
      </div>
      <div className="hero-progress">
        <div className="hero-progress-top"><span>Seu progresso</span><strong>{progress}%</strong></div>
        <div className="progress-track"><span style={{ width: `${progress}%` }}/></div>
        <small>{completed.length} de {lessons.length} aulas concluídas</small>
      </div>
    </section>

    <section className="academy-stats" aria-label="Resumo de aprendizagem">
      <div className="academy-stat"><span className="stat-icon"><BookOpen size={16}/></span><div><strong>{lessons.length}</strong><small>Aulas disponíveis</small></div></div>
      <div className="academy-stat"><span className="stat-icon"><CheckCircle2 size={16}/></span><div><strong>{completed.length}</strong><small>Aulas concluídas</small></div></div>
      <div className="academy-stat"><span className="stat-icon"><Target size={16}/></span><div><strong>{dueReviews}</strong><small>Revisões pendentes</small></div></div>
    </section>

    <section>
      <div className="library-heading">
        <div><span className="section-kicker">Biblioteca de aprendizagem</span><h3>Explore os conteúdos</h3><p>Escolha um tema ou continue de onde parou.</p></div>
        <span className="result-count">{filtered.length} {filtered.length === 1 ? 'aula' : 'aulas'}</span>
      </div>
      <div className="library-controls">
        <div className="track-list" aria-label="Filtrar por assunto">
          <button className={`track-chip ${activeTrack === 'all' ? 'active' : ''}`} onClick={() => { setActiveTrack('all'); setShowAll(false); }}>Todos os temas</button>
          {tracks.map((track) => <button key={track.id} className={`track-chip ${activeTrack === track.id ? 'active' : ''}`} onClick={() => { setActiveTrack(activeTrack === track.id ? 'all' : track.id); setShowAll(false); }}>{track.title}</button>)}
        </div>
        <label className="search-box"><Search size={15}/><input value={query} onChange={(e) => { setQuery(e.target.value); setShowAll(false); }} placeholder="Buscar aula ou conceito" aria-label="Buscar aula ou conceito"/></label>
      </div>
      <div className="lesson-grid">
        {visibleLessons.map((lesson) => {
          const done = completed.includes(lesson.id);
          return <button className="lesson-card" key={lesson.id} onClick={() => setActiveLesson(lesson.id)}>
            <span className="lesson-icon">{done ? <CheckCircle2 size={17}/> : <BookOpen size={17}/>}</span>
            <span className="lesson-copy"><strong>{lesson.title}</strong><small>{tracks.find((t) => t.id === lesson.track)?.title} <span aria-hidden="true">·</span> <Clock3 size={10} style={{display:'inline',verticalAlign:'-1px'}}/> {lesson.duration} min {done ? '· Concluída' : ''}</small></span>
            <ChevronRight className="lesson-arrow" size={16}/>
          </button>;
        })}
        {filtered.length === 0 && <div className="empty-results">Nenhuma aula encontrada. Tente outro termo ou assunto.</div>}
      </div>
      {!query.trim() && activeTrack === 'all' && filtered.length > 6 && <button className="show-more" onClick={() => setShowAll((value) => !value)}>{showAll ? 'Mostrar menos' : `Ver todas as ${filtered.length} aulas`}</button>}
    </section>

    <p className="academy-disclaimer">Conteúdo educacional geral. Confirme sempre a versão vigente de regulamentos, tributação e documentos dos produtos. Exemplos hipotéticos não representam resultados reais.</p>

    {selectedLesson && <div className="academy-dialog-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setActiveLesson(null); }}>
      <section className="academy-dialog" role="dialog" aria-modal="true" aria-labelledby="academy-dialog-title">
        <header className="dialog-head"><div><span className="section-kicker">{tracks.find((t) => t.id === selectedLesson.track)?.title} · {selectedLesson.level}</span><h2 id="academy-dialog-title">{selectedLesson.title}</h2></div><button className="dialog-close" aria-label="Fechar conteúdo" onClick={() => setActiveLesson(null)}><X size={18}/></button></header>
        <div className="dialog-body">
          <div><strong><GraduationCap size={15}/> Objetivos de aprendizagem</strong><ul>{selectedLesson.objectives.map((o) => <li key={o}>{o}</li>)}</ul></div>
          {selectedLesson.simpleExplanation && <div className="dialog-callout"><strong>Em palavras simples</strong><p>{selectedLesson.simpleExplanation}</p>{selectedLesson.everydayExample && <small>Exemplo: {selectedLesson.everydayExample}</small>}</div>}
          <div>{selectedLesson.content.map((paragraph, i) => <p key={i}>{paragraph}</p>)}</div>
          <div className="dialog-callout"><strong>Desafio de aprendizagem</strong><p>{selectedLesson.exercise}</p><small>Responda com suas próprias palavras antes de consultar outras fontes.</small></div>
          <div><strong>Revisão espaçada</strong><p>{reviews[selectedLesson.id] ? `Próxima revisão: ${new Date(reviews[selectedLesson.id].dueAt).toLocaleDateString('pt-BR')} · intervalo: ${reviews[selectedLesson.id].intervalDays} dia(s).` : 'Avalie sua lembrança para programar a próxima revisão.'}</p><div className="review-grade-actions"><button onClick={() => gradeLesson(selectedLesson.id, 1)}>Não lembrei</button><button onClick={() => gradeLesson(selectedLesson.id, 3)}>Com esforço</button><button onClick={() => gradeLesson(selectedLesson.id, 5)}>Lembrei bem</button></div></div>
          <div><strong>Fontes para aprofundamento</strong><ul>{selectedLesson.sources.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer">{s.label} ↗</a></li>)}</ul></div>
          <button className={`dialog-action ${completed.includes(selectedLesson.id) ? 'done' : ''}`} onClick={() => setCompleted((current) => completed.includes(selectedLesson.id) ? current.filter((id) => id !== selectedLesson.id) : [...current, selectedLesson.id])}>{completed.includes(selectedLesson.id) ? 'Aula concluída — desfazer' : 'Marcar aula como concluída'}</button>
        </div>
      </section>
    </div>}
  </div>;
}
