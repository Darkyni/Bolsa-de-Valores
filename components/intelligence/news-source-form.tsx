'use client';
import { useState } from 'react';
import type { FormEvent } from 'react';

const presets = [
  { name: 'Agência Brasil — Economia', url: 'https://agenciabrasil.ebc.com.br/rss/economia/feed.xml', category: 'economia' },
  { name: 'Agência Brasil — Últimas notícias', url: 'https://agenciabrasil.ebc.com.br/rss/ultimasnoticias/feed.xml', category: 'geral' },
  { name: 'BBC World News', url: 'https://feeds.bbci.co.uk/news/world/rss.xml', category: 'world' },
  { name: 'Deutsche Welle', url: 'https://rss.dw.com/rdf/rss-en-all', category: 'world' },
  { name: 'The Guardian World', url: 'https://www.theguardian.com/world/rss', category: 'world' },
  { name: 'NPR News', url: 'https://feeds.npr.org/1001/rss.xml', category: 'world' },
];

export function NewsSourceForm({ workspaceId }: { workspaceId: string }) {
  const [selected, setSelected] = useState('0');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const source = presets[Number(selected)];
    if (!source) return;
    setBusy(true); setMessage('');
    try {
      const response = await fetch('/api/intelligence/news/sources', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspaceId, name: source.name, feedUrl: source.url, category: source.category }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'Não foi possível cadastrar a fonte.');
      setMessage('Fonte cadastrada. A próxima coleta automática ocorrerá pelo agendador.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Falha ao cadastrar fonte.');
    } finally { setBusy(false); }
  }
  return <form onSubmit={submit} style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'end' }}>
    <label style={{ display: 'grid', gap: 6, flex: '1 1 240px' }}>
      <span className="eyebrow">FONTE RSS/ATOM</span>
      <select value={selected} onChange={e => setSelected(e.target.value)} style={{ minHeight: 42, padding: '8px 10px', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--foreground)' }}>
        {presets.map((item, index) => <option key={item.url} value={index}>{item.name}</option>)}
      </select>
    </label>
    <button type="submit" disabled={busy} className="primary-button" style={{ minHeight: 42 }}>{busy ? 'Cadastrando…' : 'Adicionar fonte'}</button>
    {message ? <p role="status" style={{ flexBasis: '100%', margin: 0, color: 'var(--muted)' }}>{message}</p> : null}
  </form>;
}
