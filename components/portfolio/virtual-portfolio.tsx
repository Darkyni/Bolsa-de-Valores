'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Plus, Trash2, Wallet } from 'lucide-react';
import { analyzePortfolio } from '@/lib/analytics/portfolio';

type Holding = { id: string; symbol: string; name: string; quantity: number; averageCost: number; referencePrice: number | null; updatedAt: string | null };
const KEY = 'finance-intelligence-virtual-portfolio-v1';
const currency = (value: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);

export function VirtualPortfolio() {
  const [holdings, setHoldings] = useState<Holding[]>([]);
  const [symbol, setSymbol] = useState('');
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState('');
  const [averageCost, setAverageCost] = useState('');
  const [referencePrice, setReferencePrice] = useState('');
  const [ready, setReady] = useState(false);
  useEffect(() => { try { const saved = localStorage.getItem(KEY); if (saved) setHoldings(JSON.parse(saved) as Holding[]); } catch { /* keep an empty local portfolio */ } setReady(true); }, []);
  useEffect(() => { if (ready) { try { localStorage.setItem(KEY, JSON.stringify(holdings)); } catch { /* local storage can be unavailable */ } } }, [holdings, ready]);
  const totals = useMemo(() => holdings.reduce((sum, item) => ({ cost: sum.cost + item.quantity * item.averageCost, market: sum.market + (item.referencePrice === null ? 0 : item.quantity * item.referencePrice), priced: sum.priced + (item.referencePrice === null ? 0 : 1) }), { cost: 0, market: 0, priced: 0 }), [holdings]);
  const portfolioAnalysis = useMemo(() => analyzePortfolio(holdings.filter((item) => item.referencePrice !== null).map((item) => ({ id: item.id, value: item.quantity * (item.referencePrice ?? 0), currency: 'BRL' }))), [holdings]);
  const concentrationPct = portfolioAnalysis.concentration === null ? '—' : `${(portfolioAnalysis.concentration * 100).toFixed(1).replace('.', ',')}%`;
  const effectivePositions = portfolioAnalysis.effectivePositions === null ? '—' : portfolioAnalysis.effectivePositions.toFixed(1).replace('.', ',');

  function addHolding(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const qty = Number(quantity); const cost = Number(averageCost); const price = referencePrice.trim() === '' ? null : Number(referencePrice);
    if (!symbol.trim() || !name.trim() || !Number.isFinite(qty) || qty <= 0 || !Number.isFinite(cost) || cost < 0 || (price !== null && (!Number.isFinite(price) || price < 0))) return;
    setHoldings((current) => [...current, { id: crypto.randomUUID(), symbol: symbol.trim().toUpperCase(), name: name.trim(), quantity: qty, averageCost: cost, referencePrice: price, updatedAt: price === null ? null : new Date().toISOString() }]);
    setSymbol(''); setName(''); setQuantity(''); setAverageCost(''); setReferencePrice('');
  }
  function updatePrice(id: string, value: string) {
    const parsed = value.trim() === '' ? null : Number(value);
    if (parsed !== null && (!Number.isFinite(parsed) || parsed < 0)) return;
    setHoldings((current) => current.map((item) => item.id === id ? { ...item, referencePrice: parsed, updatedAt: parsed === null ? null : new Date().toISOString() } : item));
  }

  return <div className="portfolio-workspace">
    <div className="portfolio-summary"><article><span>Capital de custo</span><strong>{currency(totals.cost)}</strong></article><article><span>Valor de referência informado</span><strong>{currency(totals.market)}</strong><small>{totals.priced} de {holdings.length} ativos com preço manual</small></article><article><span>Ativos registrados</span><strong>{holdings.length}</strong><small>Carteira hipotética</small></article></div>
    <div className="portfolio-summary portfolio-risk-summary"><article><span>Concentração (HHI)</span><strong>{concentrationPct}</strong><small>Calculada apenas sobre posições com preço manual.</small></article><article><span>Número efetivo de posições</span><strong>{effectivePositions}</strong><small>Medida de concentração; não é contagem literal de ativos.</small></article></div>
    {portfolioAnalysis.warnings.map((warning) => <div className="tool-intro" key={warning}>{warning}</div>)}
    <div className="portfolio-grid"><section className="finance-tool-panel"><div className="tool-title"><Plus size={18}/><div><span className="eyebrow">REGISTRO HIPOTÉTICO</span><h2>Adicionar ativo</h2></div></div><form className="portfolio-form" onSubmit={addHolding}><label>Ativo / ticker<input required value={symbol} onChange={(e) => setSymbol(e.target.value)} placeholder="Ex.: ABCD11" maxLength={20}/></label><label>Nome ou descrição<input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome do ativo" maxLength={100}/></label><label>Quantidade<input required type="number" min="0.000001" step="any" value={quantity} onChange={(e) => setQuantity(e.target.value)}/></label><label>Preço médio de aquisição (R$)<input required type="number" min="0" step="0.0001" value={averageCost} onChange={(e) => setAverageCost(e.target.value)}/></label><label>Preço de referência atual (R$) — opcional<input type="number" min="0" step="0.0001" value={referencePrice} onChange={(e) => setReferencePrice(e.target.value)} placeholder="Informe manualmente"/></label><button className="primary-tool-button" type="submit"><Plus size={15}/> Adicionar à carteira</button></form></section>
    <section className="finance-tool-panel"><div className="tool-title"><Wallet size={18}/><div><span className="eyebrow">ACOMPANHAMENTO</span><h2>Ativos registrados</h2></div></div>{holdings.length === 0 ? <div className="tool-empty"><Wallet size={22}/><strong>Sua carteira está vazia</strong><span>Adicione ativos hipotéticos para acompanhar custo e preços de referência inseridos por você.</span></div> : <div className="portfolio-holdings">{holdings.map((item) => { const cost = item.quantity * item.averageCost; const value = item.referencePrice === null ? null : item.quantity * item.referencePrice; const pnl = value === null ? null : value - cost; return <article className="holding-row" key={item.id}><div className="holding-top"><div><strong>{item.symbol}</strong><span>{item.name}</span></div><button aria-label={`Remover ${item.symbol}`} onClick={() => setHoldings((current) => current.filter((holding) => holding.id !== item.id))}><Trash2 size={15}/></button></div><div className="holding-metrics"><span>Quantidade <b>{item.quantity.toLocaleString('pt-BR')}</b></span><span>Custo <b>{currency(cost)}</b></span><span>Referência <b>{value === null ? 'Não informada' : currency(value)}</b></span>{pnl !== null && <span>Variação não realizada <b className={pnl >= 0 ? 'positive-value' : 'negative-value'}>{currency(pnl)}</b></span>}</div><label className="holding-price">Atualizar preço manual (R$)<input type="number" min="0" step="0.0001" value={item.referencePrice ?? ''} placeholder="Sem cotação" onChange={(e) => updatePrice(item.id, e.target.value)}/></label><small className="holding-timestamp">{item.updatedAt ? `Preço informado em ${new Date(item.updatedAt).toLocaleString('pt-BR')}` : 'Sem preço de referência informado.'}</small></article>; })}</div>}</section></div>
    <div className="tool-legal">A carteira é armazenada apenas neste navegador e não sincroniza entre dispositivos. Os preços são informados manualmente e não representam cotações oficiais. Não há envio de ordens, custódia ou movimentação financeira.</div>
  </div>;
}
