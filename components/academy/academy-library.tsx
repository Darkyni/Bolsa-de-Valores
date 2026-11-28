'use client';

import { useEffect, useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, ChevronDown, ChevronUp, Clock3, GraduationCap, Search } from 'lucide-react';
import { lessons, tracks } from '@/lib/academy/curriculum';
import { createReviewState, isReviewDue, reviewCard, type ReviewState } from '@/lib/learning/spaced-repetition';

const STORAGE_KEY = 'finance-intelligence-academy-progress-v1';
const REVIEW_STORAGE_KEY = 'finance-intelligence-academy-reviews-v1';

export function AcademyLibrary() {
  const [completed, setCompleted] = useState<string[]>([]);
  const [reviews, setReviews] = useState<Record<string, ReviewState>>({});
  const [activeTrack, setActiveTrack] = useState('all');
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState<string | null>('f1');
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try { const raw = localStorage.getItem(STORAGE_KEY); if (raw) setCompleted(JSON.parse(raw) as string[]); } catch { /* local progress remains empty if storage is unavailable */ }
    try { const rawReviews = localStorage.getItem(REVIEW_STORAGE_KEY); if (rawReviews) setReviews(JSON.parse(rawReviews) as Record<string, ReviewState>); } catch { /* review queue remains empty if storage is unavailable */ }
    setReady(true);
  }, []);
  useEffect(() => { if (ready) { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(completed)); } catch { /* private browsing may disable storage */ } } }, [completed, ready]);
  useEffect(() => { if (ready) { try { localStorage.setItem(REVIEW_STORAGE_KEY, JSON.stringify(reviews)); } catch { /* private browsing may disable storage */ } } }, [reviews, ready]);

  const filtered = useMemo(() => lessons.filter((lesson) => (activeTrack === 'all' || lesson.track === activeTrack) && `${lesson.title} ${lesson.content.join(' ')}`.toLocaleLowerCase('pt-BR').includes(query.toLocaleLowerCase('pt-BR'))), [activeTrack, query]);
  const progress = Math.round((completed.length / lessons.length) * 100);
  const dueReviews = Object.values(reviews).filter((state) => isReviewDue(state)).length;
  function gradeLesson(lessonId: string, grade: number) {
    setReviews((current) => ({ ...current, [lessonId]: reviewCard(current[lessonId] ?? createReviewState(), grade) }));
  }

  return <div className="academy-library">
    <section className="academy-progress"><div className="academy-progress-top"><div><span className="eyebrow">SEU DESENVOLVIMENTO</span><h2>Progresso de aprendizagem</h2></div><strong>{progress}%</strong></div><div className="academy-progress-track"><span style={{ width: `${progress}%` }}/></div><small>{completed.length} de {lessons.length} aulas concluídas · progresso salvo neste dispositivo.</small><small>{dueReviews} revisões pendentes para hoje ou atrasadas.</small></section>
    <div className="academy-track-grid">{tracks.map((track) => <button className={`academy-track ${activeTrack === track.id ? 'selected' : ''}`} key={track.id} onClick={() => setActiveTrack(activeTrack === track.id ? 'all' : track.id)}><span>{track.level}</span><strong>{track.title}</strong><small>{track.description}</small><em>{completed.filter((id) => lessons.find((lesson) => lesson.id === id)?.track === track.id).length}/{track.lessons} aulas concluídas</em></button>)}</div>
    <div className="academy-lessons-heading"><div><span className="eyebrow">BIBLIOTECA DE CONTEÚDO</span><h2>Aulas e exercícios</h2></div><label className="academy-search"><Search size={15}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar assunto ou conceito"/></label></div>
    <div className="academy-lesson-list">{filtered.map((lesson) => { const isExpanded = expanded === lesson.id; const done = completed.includes(lesson.id); return <article className="academy-lesson" key={lesson.id}><button className="academy-lesson-toggle" onClick={() => setExpanded(isExpanded ? null : lesson.id)} aria-expanded={isExpanded}><span className="academy-lesson-icon">{done ? <CheckCircle2 size={18}/> : <BookOpen size={18}/>}</span><span className="academy-lesson-title"><strong>{lesson.title}</strong><small>{tracks.find((track) => track.id === lesson.track)?.title} · {lesson.level}</small></span><span className="academy-lesson-duration"><Clock3 size={13}/>{lesson.duration} min</span>{isExpanded ? <ChevronUp size={17}/> : <ChevronDown size={17}/>}</button>{isExpanded && <div className="academy-lesson-body"><div className="lesson-objectives"><strong>Ao concluir, você deverá:</strong><ul>{lesson.objectives.map((objective) => <li key={objective}>{objective}</li>)}</ul></div>{lesson.simpleExplanation && <div className="lesson-simple"><strong>Em palavras simples</strong><p>{lesson.simpleExplanation}</p>{lesson.everydayExample && <small>Exemplo do dia a dia: {lesson.everydayExample}</small>}</div>}<div className="lesson-theory">{lesson.content.map((paragraph, index) => <p key={index}>{paragraph}</p>)}</div><div className="lesson-exercise"><strong><GraduationCap size={16}/> Desafio de aprendizagem</strong><p>{lesson.exercise}</p><small>Responda em suas anotações e tente explicar seu raciocínio sem consultar o texto.</small></div><div className="lesson-exercise"><strong>Revisão espaçada</strong><p>{reviews[lesson.id] ? `Próxima revisão: ${new Date(reviews[lesson.id].dueAt).toLocaleDateString('pt-BR')} · intervalo atual: ${reviews[lesson.id].intervalDays} dia(s).` : 'Depois de tentar responder sem consultar o material, avalie como foi sua lembrança.'}</p><div className="review-grade-actions"><button type="button" onClick={() => gradeLesson(lesson.id, 1)}>Não lembrei</button><button type="button" onClick={() => gradeLesson(lesson.id, 3)}>Com esforço</button><button type="button" onClick={() => gradeLesson(lesson.id, 5)}>Lembrei bem</button></div><small>As revisões são programadas neste dispositivo; a nota é uma autoavaliação, não uma certificação de domínio.</small></div><div className="lesson-sources"><strong>Fontes para aprofundamento</strong>{lesson.sources.map((source) => <a key={source.url} href={source.url} target="_blank" rel="noreferrer">{source.label} ↗</a>)}</div><button className={`lesson-complete ${done ? 'done' : ''}`} onClick={() => setCompleted((current) => done ? current.filter((id) => id !== lesson.id) : [...current, lesson.id])}>{done ? 'Marcar como não concluída' : 'Marcar aula como concluída'}</button></div>}</article>; })}{filtered.length === 0 && <div className="academy-no-results">Nenhuma aula encontrada para essa busca.</div>}</div>
    <p className="academy-disclaimer">Conteúdo educacional geral. As fontes externas podem atualizar seus materiais e regras. Verifique sempre a versão vigente de regulamentos, tributação e documentos dos produtos.</p>
  </div>;
}
