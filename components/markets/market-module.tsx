'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Activity, ArrowUpRight, BookOpen, Database, Info, ShieldCheck } from 'lucide-react';

type Provider = { id: string; label: string; configured: boolean; status: string; note: string; coverage: string[] };
type Payload = { providers: Provider[] };
type Props = { providerId: string; title: string; eyebrow: string; description: string; coverage: string[]; capabilities: string[]; learningTrack?: string; };

export function MarketModule({ providerId, title, eyebrow, description, coverage, capabilities, learningTrack }: Props) {
  const [provider, setProvider] = useState<Provider | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const refresh = useCallback(async () => {
    setLoading(true); setFailed(false);
    try {
      const response = await fetch('/api/market-data/status', { cache: 'no-store' });
      if (!response.ok) throw new Error('status unavailable');
      const payload = await response.json() as Payload;
      setProvider(payload.providers.find((item) => item.id === providerId) ?? null);
    } catch { setFailed(true); }
    finally { setLoading(false); }
  }, [providerId]);
  useEffect(() => { void refresh(); }, [refresh]);

  return <div className="market-module">
    <section className="market-module-status">
      <div className="market-module-status-icon"><Database size={20}/></div>
      <div className="market-module-status-copy"><span className="eyebrow">{eyebrow} · STATUS DA INTEGRAÇÃO</span><h2>{title}</h2><p>{description}</p><strong>{loading ? 'Consultando fontes…' : failed ? 'Status indisponível' : provider?.configured ? 'Configuração detectada · não verificada' : 'Fonte ainda não conectada'}</strong><p>{provider?.note || (failed ? 'Não foi possível consultar o registro de fontes.' : 'A fonte correspondente não possui configuração cadastrada.')}</p></div>
      <span className={provider?.configured ? 'market-module-badge pending' : 'market-module-badge'}>{provider?.configured ? 'A validar' : 'Pendente'}</span>
    </section>
    <div className="market-module-grid">
      <section className="finance-tool-panel"><div className="tool-title"><Activity size={18}/><div><span className="eyebrow">COBERTURA PLANEJADA</span><h2>O que esta área acompanha</h2></div></div><ul className="market-module-list">{coverage.map((item) => <li key={item}>{item}</li>)}</ul></section>
      <section className="finance-tool-panel"><div className="tool-title"><ShieldCheck size={18}/><div><span className="eyebrow">ANÁLISE E CONTROLES</span><h2>Funcionalidades do módulo</h2></div></div><ul className="market-module-list">{capabilities.map((item) => <li key={item}>{item}</li>)}</ul></section>
    </div>
    <div className="market-module-notice"><Info size={17}/><p>Não há cotações ou rankings publicados nesta área enquanto uma fonte apropriada não estiver conectada e validada. Nenhum preço de exemplo será apresentado como dado real.</p></div>
    <div className="market-module-actions"><Link href="/data-sources">Consultar fontes e integrações <ArrowUpRight size={14}/></Link><Link href="/analysis-lab">Abrir laboratório de análise <ArrowUpRight size={14}/></Link>{learningTrack && <Link href="/academy"><BookOpen size={14}/> Estudar na academia <ArrowUpRight size={14}/></Link>}</div>
  </div>;
}
