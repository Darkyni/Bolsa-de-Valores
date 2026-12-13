'use client';

import { useMemo, useRef } from 'react';
import { ArrowDownRight, ArrowLeft, ArrowRight, ArrowUpRight, BarChart3, RotateCcw } from 'lucide-react';

type RotorAsset = {
  symbol: string;
  name: string;
  close: number | null;
  changePercent: number | null;
  changeAbsolute: number | null;
  volume: number | null;
  marketCap: number | null;
  sector: string | null;
  subsector: string | null;
  subType: string | null;
  logo: string | null;
};

type Props = {
  assets: RotorAsset[];
  selectedSymbol: string;
  loading?: boolean;
  onSelect: (symbol: string) => void;
};

const brl = (value: number | null) => value == null || !Number.isFinite(value)
  ? '—'
  : new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 2 }).format(value);

const compact = (value: number | null) => value == null || !Number.isFinite(value)
  ? '—'
  : new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 }).format(value);

const pct = (value: number | null) => value == null || !Number.isFinite(value)
  ? 'Variação indisponível'
  : `${value > 0 ? '+' : ''}${value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;

export function EquityRotor({ assets, selectedSymbol, loading = false, onSelect }: Props) {
  const pointerStart = useRef<number | null>(null);
  const suppressClick = useRef(false);
  const activeIndex = Math.max(0, assets.findIndex((asset) => asset.symbol === selectedSymbol));
  const active = assets[activeIndex] ?? null;
  const visible = useMemo(() => {
    if (!assets.length) return [];
    const seen = new Set<number>();
    return [0, -1, 1, -2, 2].flatMap((offset) => {
      const index = (activeIndex + offset + assets.length) % assets.length;
      if (seen.has(index)) return [];
      seen.add(index);
      return [{ asset: assets[index], index, offset }];
    });
  }, [assets, activeIndex]);

  const move = (direction: -1 | 1) => {
    if (!assets.length) return;
    onSelect(assets[(activeIndex + direction + assets.length) % assets.length].symbol);
  };

  return (
    <section className="equity-rotor panel" aria-label="Navegação rotativa de ações">
      <div className="equity-rotor-heading">
        <div>
          <span className="equities-kicker">NAVEGAÇÃO INTERATIVA · B3</span>
          <h3>Explore as ações</h3>
          <p>Gire o seletor para percorrer o catálogo. Selecione uma empresa para abrir sua análise completa.</p>
        </div>
        <div className="equity-rotor-count"><strong>{assets.length.toLocaleString('pt-BR')}</strong><span>ativos nesta seleção</span></div>
      </div>

      {loading && !assets.length ? (
        <div className="equity-rotor-state"><RotateCcw size={18} className="equity-rotor-spin"/> Carregando ações disponíveis…</div>
      ) : !active ? (
        <div className="equity-rotor-state"><BarChart3 size={20}/><span>Nenhuma ação corresponde aos filtros atuais. Ajuste a busca ou o setor para continuar.</span></div>
      ) : (
        <>
          <div
            className="equity-rotor-stage"
            role="group"
            aria-label="Carrossel circular de ações. Use as setas do teclado para navegar."
            tabIndex={0}
            onKeyDown={(event) => {
              if (event.key === 'ArrowLeft') { event.preventDefault(); move(-1); }
              if (event.key === 'ArrowRight') { event.preventDefault(); move(1); }
            }}
            onPointerDown={(event) => { suppressClick.current = false; pointerStart.current = event.clientX; event.currentTarget.setPointerCapture(event.pointerId); }}
            onPointerUp={(event) => {
              if (pointerStart.current == null) return;
              const delta = event.clientX - pointerStart.current;
              pointerStart.current = null;
              if (Math.abs(delta) > 38) { suppressClick.current = true; move(delta > 0 ? -1 : 1); }
            }}
            onPointerCancel={() => { pointerStart.current = null; }}
          >
            <div className="equity-rotor-track" aria-live="polite">
              {visible.map(({ asset, index, offset }) => {
                const selected = offset === 0;
                const positive = asset.changePercent == null ? null : asset.changePercent >= 0;
                return (
                  <button
                    type="button"
                    key={asset.symbol}
                    className={'equity-rotor-card offset-' + (offset < 0 ? 'minus' + Math.abs(offset) : 'plus' + offset) + (selected ? ' is-active' : ' is-side')}
                    style={{ zIndex: 10 - Math.abs(offset), opacity: selected ? 1 : Math.max(0.34, 0.78 - Math.abs(offset) * 0.16) }}
                    onClick={(event) => { if (suppressClick.current && event.detail > 0) { event.preventDefault(); suppressClick.current = false; return; } onSelect(asset.symbol); }}
                    aria-pressed={selected}
                    aria-label={`${asset.symbol}, ${asset.name}, ${brl(asset.close)}, ${pct(asset.changePercent)}`}
                  >
                    <div className="equity-rotor-card-top">
                      <span className="equity-rotor-logo">
                        {asset.logo ? <img src={asset.logo} alt="" loading="lazy" referrerPolicy="no-referrer" onError={(event) => { event.currentTarget.style.display = 'none'; }}/> : <span>{asset.symbol.slice(0, 1)}</span>}
                      </span>
                      <span className="equity-rotor-position">{String(index + 1).padStart(2, '0')} / {assets.length.toLocaleString('pt-BR')}</span>
                    </div>
                    <span className="equity-rotor-ticker">{asset.symbol}</span>
                    <strong className="equity-rotor-company">{asset.name}</strong>
                    <span className="equity-rotor-price">{brl(asset.close)}</span>
                    <span className={'equity-rotor-change ' + (positive === null ? 'neutral' : positive ? 'positive' : 'negative')}>
                      {positive === null ? null : positive ? <ArrowUpRight size={14}/> : <ArrowDownRight size={14}/>}
                      {pct(asset.changePercent)}
                    </span>
                    <span className="equity-rotor-metrics">
                      <span><small>Variação</small><b>{asset.changeAbsolute == null ? '—' : brl(asset.changeAbsolute)}</b></span>
                      <span><small>Volume</small><b>{compact(asset.volume)}</b></span>
                    </span>
                    <span className="equity-rotor-sector">{asset.sector || asset.subsector || 'Setor não informado'}</span>
                    {selected && <span className="equity-rotor-open">Abrir análise da ação <ArrowRight size={13}/></span>}
                  </button>
                );
              })}
            </div>
            <button type="button" className="equity-rotor-arrow previous" onClick={() => move(-1)} aria-label="Ação anterior"><ArrowLeft size={19}/></button>
            <button type="button" className="equity-rotor-arrow next" onClick={() => move(1)} aria-label="Próxima ação"><ArrowRight size={19}/></button>
          </div>
          <div className="equity-rotor-controls">
            <button type="button" onClick={() => move(-1)}><ArrowLeft size={15}/> Anterior</button>
            <span><b>{(activeIndex + 1).toLocaleString('pt-BR')}</b> de {assets.length.toLocaleString('pt-BR')}</span>
            <button type="button" onClick={() => move(1)}>Próxima <ArrowRight size={15}/></button>
          </div>
          <p className="equity-rotor-footnote">Valores provenientes do catálogo de ações consultado pela plataforma. A variação e o preço podem refletir o último fechamento publicado; abra a análise para consultar cotação individual, histórico e fonte.</p>
        </>
      )}
    </section>
  );
}
