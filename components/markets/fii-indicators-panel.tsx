'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';

type FiiIndicator = {
  symbol: string;
  name: string;
  price: number | null;
  navPerShare: number | null;
  priceToNav: number | null;
  dividendYield12m: number | null;
  dividendYield1m: number | null;
  monthlyReturn: number | null;
  totalInvestors: number | null;
  equity: number | null;
  totalAssets: number | null;
  segmentType: string | null;
  segment: string | null;
  asOfDate: string | null;
  fundamentalScore?: { score: number | null; label: string; coveragePct: number; reason: string };
};
type Payload = {
  status: string;
  results: FiiIndicator[];
  missingSymbols?: string[];
  message?: string;
  requestedAt?: string;
  source?: string;
  sourceUrl?: string;
  methodology?: string;
};

const brl = (value: number | null) => value === null
  ? '—'
  : new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 2 }).format(value);
const integer = (value: number | null) => value === null ? '—' : new Intl.NumberFormat('pt-BR').format(value);
const percent = (value: number | null) => value === null
  ? '—'
  : new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 2 }).format(value);

export function FiiIndicatorsPanel({ symbols }: { symbols: string }) {
  const [items, setItems] = useState<FiiIndicator[]>([]);
  const [symbolsInput, setSymbolsInput] = useState(symbols);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [missing, setMissing] = useState<string[]>([]);
  const [requestedAt, setRequestedAt] = useState('');

  const load = useCallback(async (requested: string) => {
    const normalized = requested.split(',').map((item) => item.trim().toUpperCase()).filter(Boolean);
    if (!normalized.length) return;
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/market-data/fii/indicators?symbols=' + encodeURIComponent(normalized.join(',')), { cache: 'no-store' });
      const payload = await response.json() as Payload;
      if (!response.ok) throw new Error(payload.message || 'Não foi possível consultar os indicadores.');
      setItems(payload.results ?? []);
      setMissing(payload.missingSymbols ?? []);
      setRequestedAt(payload.requestedAt ?? '');
      if (!payload.results?.length) setError(payload.message || 'A fonte não retornou indicadores para os tickers informados.');
    } catch (cause) {
      setItems([]);
      setError(cause instanceof Error ? cause.message : 'Falha ao consultar indicadores.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(symbols);
  }, [load, symbols]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalized = symbolsInput.split(',').map((item) => item.trim().toUpperCase()).filter(Boolean);
    if (!normalized.length) {
      setError('Informe ao menos um ticker de FII.');
      return;
    }
    if (normalized.length > 10) {
      setError('Consulte no máximo 10 tickers por vez.');
      return;
    }
    void load(normalized.join(','));
  }

  return (
    <section className="finance-tool-panel market-live-panel">
      <div className="market-history-heading">
        <div>
          <span className="eyebrow">FUNDAMENTOS · INFORMES CVM</span>
          <h3>Indicadores dos fundos imobiliários</h3>
        </div>
      </div>
      <form className="market-quote-search" onSubmit={submit}>
        <label htmlFor="fii-indicator-symbols">Tickers de FIIs (separados por vírgula)</label>
        <div>
          <input id="fii-indicator-symbols" value={symbolsInput} onChange={(event) => setSymbolsInput(event.target.value.toUpperCase())} placeholder="Ex.: MXRF11,HGLG11" maxLength={120}/>
          <button type="submit" disabled={loading || !symbolsInput.trim()}>{loading ? 'Consultando…' : 'Consultar indicadores'}</button>
        </div>
      </form>
      <p>Valuation, rendimento, dimensão patrimonial e Data Score fundamentalista com cobertura explícita. Não confunda yield passado com rendimento futuro garantido.</p>
      {loading && <p className="market-quote-message">Consultando indicadores dos FIIs…</p>}
      {error && <p className="market-quote-error" role="alert">{error}</p>}
      {items.length > 0 && (
        <div className="market-quote-table-wrap">
          <table className="market-quote-table">
            <thead><tr><th>FII</th><th>Data Score</th><th>Preço</th><th>VP/cota</th><th>P/VP</th><th>DY 12m</th><th>DY 1m</th><th>Cotistas</th><th>Patrimônio</th><th>Segmento</th><th>Data do informe</th></tr></thead>
            <tbody>{items.map((item) => (
              <tr key={item.symbol}>
                <td><strong>{item.symbol}</strong><small>{item.name}</small></td>
                <td>{item.fundamentalScore?.score === null || item.fundamentalScore?.score === undefined ? '—' : item.fundamentalScore.score + '/100'}<small>{item.fundamentalScore?.label ?? 'Não calculado'} · {item.fundamentalScore?.coveragePct ?? 0}%</small></td>
                <td>{brl(item.price)}</td>
                <td>{brl(item.navPerShare)}</td>
                <td>{item.priceToNav === null ? '—' : item.priceToNav.toFixed(2) + 'x'}</td>
                <td>{percent(item.dividendYield12m)}</td>
                <td>{percent(item.dividendYield1m)}</td>
                <td>{integer(item.totalInvestors)}</td>
                <td>{brl(item.equity)}</td>
                <td>{item.segment || item.segmentType || '—'}</td>
                <td>{item.asOfDate ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeZone: 'UTC' }).format(new Date(item.asOfDate)) : '—'}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
      {missing.length > 0 && <p className="market-quote-message">Sem indicadores para: {missing.join(', ')}.</p>}
      <p className="market-quote-meta">Fonte: <a href="https://brapi.dev/docs/fiis/indicadores" target="_blank" rel="noreferrer">brapi.dev · indicadores de FIIs</a>. Sem chave, a fonte limita indicadores a MXRF11 e HGLG11; cobertura maior exige chave e plano compatível. {requestedAt ? 'Consulta: ' + new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(requestedAt)) + '.' : ''}</p>
      <p className="market-quote-meta">P/VP abaixo de 1 indica preço abaixo do valor patrimonial informado, mas não significa que o fundo esteja barato ou seja seguro. DY histórico não prevê pagamentos futuros.</p>
    </section>
  );
}
