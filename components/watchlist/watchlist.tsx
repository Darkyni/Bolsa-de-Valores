'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Bookmark, Plus, Trash2, RefreshCw } from 'lucide-react';

type WatchItem = { id: string; symbol: string; name: string; category: string; note: string; createdAt: string };
type WatchQuote = { price:number; currency:string; changePercent?:number; source:string; asOf?:string; status:string };
const STORAGE_KEY = 'finance-intelligence-watchlist-v1';
const categories = ['Ação', 'FII', 'ETF', 'Fundo', 'Renda fixa', 'Criptoativo', 'Índice', 'Outro'];

export function Watchlist() {
  const [items, setItems] = useState<WatchItem[]>([]);
  const [symbol, setSymbol] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Ação');
  const [note, setNote] = useState('');
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState('');
  const [quotes, setQuotes] = useState<Record<string,WatchQuote>>({});
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteMessage, setQuoteMessage] = useState('');

  async function refreshQuotes() {
    setQuoteLoading(true); setQuoteMessage('');
    const classes:Record<string,string>={'Ação':'equity','FII':'fii','Criptoativo':'crypto'};
    const groups = Object.entries(classes).map(([category,assetClass])=>({assetClass,symbols:items.filter(item=>item.category===category).map(item=>item.symbol)})).filter(group=>group.symbols.length);
    const next:Record<string,WatchQuote>={}; const failures:string[]=[];
    for (const group of groups) {
      for (let index=0; index<group.symbols.length; index+=10) {
        const batch=group.symbols.slice(index,index+10);
        try {
          const response=await fetch('/api/market-data/quotes?class='+group.assetClass+'&symbols='+encodeURIComponent(batch.join(',')),{cache:'no-store'});
          const payload=await response.json();
          if(!response.ok) throw new Error(payload.message||'Fonte indisponível');
          for(const quote of payload.results??[]) next[quote.symbol]={price:quote.price,currency:quote.currency,changePercent:quote.changePercent,source:quote.source,asOf:quote.asOf,status:quote.status};
          if(payload.missingSymbols?.length) failures.push(...payload.missingSymbols);
        } catch { failures.push(...batch); }
      }
    }
    setQuotes(current=>({...current,...next}));
    setQuoteMessage(Object.keys(next).length?`${Object.keys(next).length} cotação(ões) atualizada(s).${failures.length?` Sem retorno para: ${failures.join(', ')}.`:''}`: 'Não foi possível atualizar as cotações. Confira a disponibilidade das fontes.');
    setQuoteLoading(false);
  }

  useEffect(() => {
    const sync = () => {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed: unknown = JSON.parse(saved);
          if (Array.isArray(parsed)) setItems(parsed.filter((item): item is WatchItem => Boolean(item && typeof item.id === 'string' && typeof item.symbol === 'string' && typeof item.name === 'string' && typeof item.category === 'string' && typeof item.note === 'string' && typeof item.createdAt === 'string')));
        } else setItems([]);
      } catch { setMessage('Não foi possível recuperar a lista salva neste navegador.'); }
    };
    sync();
    setReady(true);
    window.addEventListener('storage', sync);
    window.addEventListener('finance-watchlist-updated', sync);
    return () => { window.removeEventListener('storage', sync); window.removeEventListener('finance-watchlist-updated', sync); };
  }, []);

  useEffect(() => {
    if (ready) {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(items)); }
      catch { setMessage('O navegador não permitiu salvar as alterações. Verifique o espaço disponível ou as permissões.'); }
    }
  }, [items, ready]);

  const sortedItems = useMemo(() => [...items].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')), [items]);

  function addItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanSymbol = symbol.trim().toUpperCase();
    const cleanName = name.trim();
    if (cleanSymbol.length < 1 || cleanName.length < 2) return;
    if (items.some((item) => item.symbol.toLocaleLowerCase('pt-BR') === cleanSymbol.toLocaleLowerCase('pt-BR'))) {
      setMessage('Este código já está na sua lista.');
      return;
    }
    setItems((current) => [...current, { id: crypto.randomUUID(), symbol: cleanSymbol, name: cleanName, category, note: note.trim(), createdAt: new Date().toISOString() }]);
    setSymbol(''); setName(''); setNote(''); setMessage('Ativo adicionado à sua lista.');
  }

  return <div className="watchlist-workspace">
    <div className="watchlist-layout">
      <section className="finance-tool-panel">
        <div className="tool-title"><Plus size={18}/><div><span className="eyebrow">ACOMPANHAMENTO PESSOAL</span><h2>Adicionar à lista</h2></div></div>
        <form className="watchlist-form" onSubmit={addItem}>
          <label htmlFor="watch-symbol">Código ou identificador<input id="watch-symbol" required value={symbol} onChange={(event) => setSymbol(event.target.value)} placeholder="Ex.: ITUB4, HGLG11, BTC" maxLength={30}/></label>
          <label htmlFor="watch-name">Nome do ativo ou investimento<input id="watch-name" required value={name} onChange={(event) => setName(event.target.value)} placeholder="Ex.: Itaú Unibanco" maxLength={100}/></label>
          <label htmlFor="watch-category">Categoria<select id="watch-category" value={category} onChange={(event) => setCategory(event.target.value)}>{categories.map((item) => <option key={item}>{item}</option>)}</select></label>
          <label htmlFor="watch-note">Anotação pessoal (opcional)<textarea id="watch-note" value={note} onChange={(event) => setNote(event.target.value)} placeholder="Por que deseja acompanhar este ativo?" rows={3} maxLength={300}/></label>
          <button type="submit" className="primary-tool-button"><Plus size={15}/> Adicionar à lista</button>
        </form>
        {message ? <p className="watchlist-message" role="status">{message}</p> : null}
      </section>
      <section className="finance-tool-panel">
        <div className="tool-title"><Bookmark size={18}/><div><span className="eyebrow">SEUS FAVORITOS</span><h2>Lista de observação <span className="watchlist-count">{items.length}</span></h2></div></div>
        <button type="button" className="primary-tool-button" onClick={()=>void refreshQuotes()} disabled={quoteLoading||!items.some(item=>['Ação','FII','Criptoativo'].includes(item.category))}><RefreshCw size={15}/> {quoteLoading?'Consultando fontes…':'Atualizar cotações'}</button>
        {quoteMessage?<p className="watchlist-message" role="status">{quoteMessage}</p>:null}
        {!items.length ? <div className="tool-empty"><Bookmark size={22}/><strong>Sua lista ainda está vazia</strong><span>Adicione ativos que deseja estudar ou acompanhar. Não exibimos preços sem uma fonte de dados conectada.</span></div> : <div className="watchlist-items">{sortedItems.map((item) => <article className="watchlist-item" key={item.id}><div className="watchlist-item-main"><span className="watchlist-symbol">{item.symbol}</span><div><strong>{item.name}</strong><small>{item.category}{item.note ? ` · ${item.note}` : ''}</small>{(() => { const quote = quotes[item.symbol]; if (!quote) return null; const price = Number.isFinite(quote.price) ? quote.price : null; const currency = quote.currency || 'BRL'; const dateLabel = typeof quote.asOf === 'string' && quote.asOf.length > 0 ? new Date(quote.asOf).toLocaleDateString('pt-BR') : ''; return <small>{price !== null ? <strong>{new Intl.NumberFormat('pt-BR',{style:'currency',currency,maximumFractionDigits:2}).format(price)}</strong> : 'Preço indisponível'}{typeof quote.changePercent === 'number' ? ` · ${quote.changePercent > 0 ? '+' : ''}${quote.changePercent.toLocaleString('pt-BR',{maximumFractionDigits:2})}%` : ''} · {quote.source}{dateLabel ? ` · ${dateLabel}` : ''}</small>; })()}</div></div><button type="button" className="watchlist-remove" aria-label={`Remover ${item.symbol}`} onClick={() => setItems((current) => current.filter((candidate) => candidate.id !== item.id))}><Trash2 size={15}/></button></article>)}</div>}
      </section>
    </div>
    <p className="watchlist-disclaimer">A lista é salva somente neste navegador e não sincroniza entre dispositivos. As cotações são consultadas sob demanda nas fontes disponíveis; podem ser fechamentos diários ou preços de uma exchange específica. Não há alertas automáticos nem execução de ordens.</p>
  </div>;
}
