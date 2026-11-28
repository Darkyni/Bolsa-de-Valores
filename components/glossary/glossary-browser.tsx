'use client';

import { useMemo, useState } from 'react';
import { BookOpen, ChevronDown, Search } from 'lucide-react';
import { glossaryCategories, searchGlossary, type GlossaryCategory } from '@/lib/glossary/terms';

export function GlossaryBrowser() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<GlossaryCategory | 'todos'>('todos');
  const [expanded, setExpanded] = useState<string | null>(null);
  const results = useMemo(() => searchGlossary(query, category), [query, category]);

  return <div className="glossary-workspace">
    <section className="glossary-search-panel">
      <label htmlFor="glossary-search">Qual termo você quer entender?</label>
      <div className="glossary-search-control"><Search size={17}/><input id="glossary-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Ex.: CDI, liquidez, volatilidade…" autoComplete="off"/></div>
      <div className="glossary-categories" aria-label="Filtrar por categoria">
        {glossaryCategories.map((item) => <button key={item.id} type="button" className={category === item.id ? 'selected' : ''} onClick={() => setCategory(item.id)} aria-pressed={category === item.id}>{item.label}</button>)}
      </div>
      <p className="glossary-result-count">{results.length} {results.length === 1 ? 'termo encontrado' : 'termos encontrados'}</p>
    </section>
    <section className="glossary-results" aria-live="polite">
      {results.length ? results.map((item) => <article className="glossary-term" key={item.term}>
        <button type="button" className="glossary-term-trigger" onClick={() => setExpanded((current) => current === item.term ? null : item.term)} aria-expanded={expanded === item.term}>
          <span className="glossary-term-icon"><BookOpen size={16}/></span><span className="glossary-term-copy"><strong>{item.term}</strong><small>{item.short}</small></span><ChevronDown size={17}/>
        </button>
        {expanded === item.term ? <div className="glossary-term-detail"><p>{item.detail}</p><div className="glossary-example"><strong>Exemplo simples</strong><span>{item.example}</span></div>{item.related?.length ? <div className="glossary-related"><strong>Termos relacionados:</strong> {item.related.join(' · ')}</div> : null}</div> : null}
      </article>) : <div className="glossary-empty"><BookOpen size={22}/><strong>Nenhum termo encontrado</strong><span>Tente outra palavra ou escolha a categoria “Todos”.</span></div>}
    </section>
    <p className="glossary-disclaimer">As definições são educativas e resumidas. O significado e o cálculo de um indicador podem variar conforme o produto, a fonte e a metodologia. Consulte sempre os documentos oficiais.</p>
  </div>;
}
