'use client';

import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowUp, Bot, LoaderCircle, MessageSquare, ShieldCheck, Sparkles } from 'lucide-react';

type Evidence = { id: string; type: string; title: string; url?: string; publisher?: string; verification?: string; date?: string | null };
type ChatEntry = {
  webSearch?: { providers?: string[]; failures?: string[]; checkedAt?: string; results?: number; archived?: number };
  id: string;
  userMessage: string;
  answer: string;
  evidence: Evidence[];
  model: string | null;
  status: string;
  createdAt: string;
  limitations?: string[];
};
type ProviderStatus = { configured: boolean; freeMode?: boolean; model: string | null };

export function ChatInterface({ workspaceId }: { workspaceId: string }) {
  const [messages, setMessages] = useState<ChatEntry[]>([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [error, setError] = useState('');
  const [provider, setProvider] = useState<ProviderStatus | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch('/api/intelligence/chat', { cache: 'no-store' }).then(async (response) => {
        if (!response.ok) throw new Error('Não foi possível carregar o histórico.');
        return response.json();
      }),
      fetch('/api/intelligence/providers', { cache: 'no-store' }).then((response) => response.ok ? response.json() : null),
    ]).then(([history, status]) => {
      if (!active) return;
      setMessages(Array.isArray(history.messages) ? history.messages : []);
      setProvider(status?.provider || null);
    }).catch((cause) => {
      if (active) setError(cause instanceof Error ? cause.message : 'Falha ao carregar o Krypton.');
    }).finally(() => {
      if (active) setHistoryLoading(false);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, loading]);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const content = draft.trim();
    if (!content || loading || !(provider?.configured || provider?.freeMode)) return;
    setLoading(true);
    setError('');
    setDraft('');
    try {
      const response = await fetch('/api/intelligence/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspaceId, message: content }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Não foi possível enviar a mensagem.');
      setMessages((current) => [...current, data.message as ChatEntry]);
    } catch (cause) {
      setDraft(content);
      setError(cause instanceof Error ? cause.message : 'Falha inesperada.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="panel" style={{ padding: 0, marginBottom: 20, overflow: 'hidden' }}>
      <header style={{ padding: '18px 20px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <div style={{ width: 42, height: 42, display: 'grid', placeItems: 'center', borderRadius: 12, background: 'var(--surface-muted, rgba(120,140,160,.12))' }}><Bot size={22}/></div>
          <div><span className="eyebrow">KRYPTON ADAPTIVE INTELLIGENCE</span><h2 style={{ margin: '4px 0 0' }}>Converse com o Krypton</h2></div>
        </div>
        <span className="intelligence-status">{provider?.configured ? provider.model || 'Modelo conectado' : provider?.freeMode ? 'Web ao vivo · modo gratuito' : 'Indisponível'}</span>
      </header>

      <div aria-live="polite" style={{ minHeight: 220, maxHeight: 620, overflowY: 'auto', padding: 18, display: 'grid', gap: 18 }}>
        {historyLoading ? <p style={{ color: 'var(--muted)', textAlign: 'center' }}>Carregando histórico...</p> : null}
        {!historyLoading && messages.length === 0 ? (
          <div style={{ textAlign: 'center', maxWidth: 520, margin: 'auto', padding: '22px 10px' }}>
            <Sparkles size={28} style={{ margin: '0 auto 10px' }}/>
            <h3 style={{ margin: '0 0 8px' }}>Sua central de pesquisa</h3>
            <p style={{ color: 'var(--muted)', margin: 0 }}>Faça perguntas sobre empresas, ativos, economia, tecnologia ou acontecimentos. O Krypton pesquisa a web a cada pergunta e guarda referências úteis na sua memória privada.</p>
          </div>
        ) : null}
        {messages.map((entry) => (
          <article key={entry.id} style={{ display: 'grid', gap: 10 }}>
            <div style={{ justifySelf: 'end', maxWidth: '88%', padding: '12px 15px', borderRadius: '16px 16px 4px 16px', background: 'var(--surface-muted, rgba(120,140,160,.14))', whiteSpace: 'pre-wrap', lineHeight: 1.55 }}>{entry.userMessage}</div>
            <div style={{ display: 'flex', gap: 9, alignItems: 'flex-start', maxWidth: '96%' }}>
              <span style={{ width: 28, height: 28, flex: '0 0 28px', display: 'grid', placeItems: 'center', borderRadius: 9, background: 'var(--surface-muted, rgba(120,140,160,.12))' }}><Bot size={16}/></span>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.65, overflowWrap: 'anywhere' }}>{entry.answer}</div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
                  <small style={{ color: 'var(--muted)' }}>{entry.model || 'Modelo não identificado'} · {entry.status === 'partial' ? 'Resposta parcial' : 'Resposta registrada'}</small>
                  {entry.evidence?.length ? <small style={{ color: 'var(--muted)' }}>· {entry.evidence.length} evidências</small> : null}
                  {entry.webSearch ? <small style={{ color: 'var(--muted)' }}>· Pesquisa web: {entry.webSearch.results || 0} resultados · {entry.webSearch.providers?.join(', ') || 'fontes indisponíveis'} · {entry.webSearch.archived || 0} arquivados</small> : null}
                </div>
                {entry.evidence?.length ? <details style={{ marginTop: 9 }}>
                  <summary style={{ cursor: 'pointer', color: 'var(--muted)', fontSize: 13 }}>Ver evidências utilizadas</summary>
                  <div style={{ display: 'grid', gap: 7, marginTop: 8 }}>
                    {entry.evidence.map((item) => <div key={item.id} style={{ borderLeft: '2px solid var(--border)', paddingLeft: 10 }}>
                      <small style={{ color: 'var(--muted)' }}>{item.id} · {item.type} · {item.verification || 'status desconhecido'}</small>
                      <div>{item.url ? <a href={item.url} target="_blank" rel="noreferrer">{item.title}</a> : item.title}</div>
                      {item.publisher ? <small style={{ color: 'var(--muted)' }}>{item.publisher}</small> : null}
                    </div>)}
                  </div>
                </details> : null}
                {entry.limitations?.length ? <small style={{ display: 'block', color: 'var(--muted)', marginTop: 7 }}>{entry.limitations.join(' ')}</small> : null}
              </div>
            </div>
          </article>
        ))}
        {loading ? <div style={{ display: 'flex', alignItems: 'center', gap: 9, color: 'var(--muted)' }}><LoaderCircle size={17} className="animate-spin"/> O Krypton está analisando...</div> : null}
        <div ref={bottomRef}/>
      </div>

      <div style={{ borderTop: '1px solid var(--border)', padding: 16 }}>
        {provider?.freeMode ? <div role="status" style={{ display: 'flex', gap: 9, alignItems: 'flex-start', color: 'var(--muted)', marginBottom: 12 }}>
          <ShieldCheck size={18}/><span>Pesquisa automática na web a cada pergunta (DuckDuckGo, Google Notícias e Bing Notícias, quando disponíveis), com links e trechos. Resultados úteis são arquivados na memória privada. Sem um provedor generativo, o modo gratuito apresenta evidências estruturadas, mas ainda não faz síntese analítica livre.</span>
        </div> : null}
        {error ? <p role="alert" style={{ color: 'var(--danger, #d66)', margin: '0 0 10px' }}>{error}</p> : null}
        <form onSubmit={send} style={{ display: 'flex', gap: 10, alignItems: 'flex-end' }}>
          <label htmlFor="krypton-chat-message" style={{ position: 'absolute', width: 1, height: 1, padding: 0, margin: -1, overflow: 'hidden', clip: 'rect(0,0,0,0)', whiteSpace: 'nowrap', border: 0 }}>Mensagem para o Krypton</label>
          <textarea id="krypton-chat-message" value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={4000} rows={2} placeholder={provider?.configured || provider?.freeMode ? 'Pergunte sobre qualquer assunto. O Krypton pesquisará na internet...' : 'Chat indisponível no momento...'} disabled={!(provider?.configured || provider?.freeMode) || loading} style={{ flex: 1, resize: 'vertical', minHeight: 52, maxHeight: 160, border: '1px solid var(--border)', borderRadius: 12, padding: '12px 13px', background: 'var(--background, transparent)', color: 'inherit', font: 'inherit' }}/>
          <button type="submit" className="primary-button" aria-label="Enviar mensagem" disabled={!(provider?.configured || provider?.freeMode) || loading || draft.trim().length < 2} style={{ width: 48, height: 48, display: 'grid', placeItems: 'center', padding: 0 }}><ArrowUp size={19}/></button>
        </form>
        <small style={{ color: 'var(--muted)', display: 'flex', gap: 6, alignItems: 'center', marginTop: 9 }}><MessageSquare size={13}/> Histórico privado · <ShieldCheck size={13}/> Dados protegidos por RLS</small>
      </div>
    </section>
  );
}
