'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { BrainCircuit, Plus, LoaderCircle } from 'lucide-react';

export function IntelligenceWorkspaceSetup() {
  const router = useRouter();
  const [name, setName] = useState('Núcleo Geral');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function createWorkspace() {
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/intelligence/workspaces', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      });
      const payload = await response.json() as { message?: string };
      if (!response.ok) throw new Error(payload.message ?? 'Não foi possível criar o espaço.');
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Falha inesperada.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="panel" style={{ padding: 24, display: 'grid', gap: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <BrainCircuit size={24}/>
        <div><h2 style={{ margin: 0 }}>Crie seu espaço de inteligência</h2><p style={{ margin: '4px 0 0', color: 'var(--muted)' }}>Seu ambiente privado para pesquisas, memória, hipóteses e experimentos.</p></div>
      </div>
      <label style={{ display: 'grid', gap: 6, maxWidth: 420 }}>
        <span>Nome do espaço</span>
        <input value={name} maxLength={100} onChange={(event) => setName(event.target.value)} className="intelligence-input" />
      </label>
      <div>
        <button type="button" className="intelligence-primary-button" onClick={createWorkspace} disabled={loading || !name.trim()}>
          {loading ? <LoaderCircle size={16} className="spin"/> : <Plus size={16}/>}
          {loading ? 'Criando...' : 'Criar espaço'}
        </button>
      </div>
      {error ? <p role="alert" style={{ color: 'var(--danger, #c2410c)', margin: 0 }}>{error}</p> : null}
    </section>
  );
}
