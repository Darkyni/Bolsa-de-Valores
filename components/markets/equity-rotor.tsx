'use client';

import { useMemo, useRef } from 'react';
import { ArrowDownRight, ArrowRight, ArrowUpRight, BarChart3, RotateCcw } from 'lucide-react';

type RotorAsset = {
  symbol: string; name: string; close: number | null; changePercent: number | null;
  changeAbsolute: number | null; volume: number | null; marketCap: number | null;
  sector: string | null; subsector: string | null; subType: string | null; logo: string | null;
};
type Props = {
  assets: RotorAsset[];
  selectedSymbol: string;
  loading?: boolean;
  onNavigate: (symbol: string) => void;
  onOpenDetails: (symbol: string) => void;
};
const brl = (value: number | null) => value == null || !Number.isFinite(value)
  ? '—' : new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 2 }).format(value);
const compact = (value: number | null) => value == null || !Number.isFinite(value)
  ? '—' : new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 }).format(value);
const pct = (value: number | null) => value == null || !Number.isFinite(value)
  ? 'Variação indisponível'
  : (value > 0 ? '+' : '') + value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '%';

export function EquityRotor({ assets, selectedSymbol, loading = false, onNavigate, onOpenDetails }: Props) {
  const pointerStart = useRef<number | null>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const dragging = useRef(false);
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

  const navigateBySwipe = (deltaX: number) => {
    if (Math.abs(deltaX) < 32 || assets.length < 2) return;
    suppressClick.current = true;
    window.setTimeout(() => { suppressClick.current = false; }, 450);
    const direction = deltaX < 0 ? 1 : -1;
    onNavigate(assets[(activeIndex + direction + assets.length) % assets.length].symbol);
  };

  return (
    <section className="equity-rotor panel" aria-label="Navegação por gesto das ações">
      <div className="equity-rotor-heading">
        <div>
          <span className="equities-kicker">NAVEGAÇÃO INTERATIVA · B3</span>
          <h3>Explore as ações</h3>
          <p>Arraste para os lados para trocar de ação. Toque no cartão central para abrir a análise.</p>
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
            aria-label="Carrossel de ações. Arraste horizontalmente ou use as setas do teclado."
            tabIndex={0}
            onKeyDown={(event) => {
              if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
                event.preventDefault();
                const direction = event.key === 'ArrowRight' ? 1 : -1;
                onNavigate(assets[(activeIndex + direction + assets.length) % assets.length].symbol);
              }
            }}
            onPointerDown={(event) => {
              if (event.pointerType === 'touch' || (event.pointerType === 'mouse' && event.button !== 0)) return;
              pointerStart.current = event.clientX;
              dragging.current = false;
            }}
            onPointerMove={(event) => {
              if (pointerStart.current == null) return;
              if (Math.abs(event.clientX - pointerStart.current) > 8 && !dragging.current) {
                dragging.current = true;
                event.currentTarget.setPointerCapture(event.pointerId);
              }
            }}
            onPointerUp={(event) => {
              if (pointerStart.current == null) return;
              const delta = event.clientX - pointerStart.current;
              pointerStart.current = null;
              if (dragging.current) navigateBySwipe(delta);
              dragging.current = false;
            }}
            onPointerCancel={() => { pointerStart.current = null; dragging.current = false; }}
            onTouchStart={(event) => {
              const touch = event.touches[0];
              if (touch) touchStart.current = { x: touch.clientX, y: touch.clientY };
            }}
            onTouchMove={(event) => {
              const touch = event.touches[0];
              const start = touchStart.current;
              if (!touch || !start) return;
              const dx = touch.clientX - start.x;
              const dy = touch.clientY - start.y;
              if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) event.preventDefault();
            }}
            onTouchEnd={(event) => {
              const touch = event.changedTouches[0];
              const start = touchStart.current;
              touchStart.current = null;
              if (touch && start) navigateBySwipe(touch.clientX - start.x);
            }}
            onTouchCancel={() => { touchStart.current = null; }}
            onClickCapture={(event) => {
              if (suppressClick.current) {
                event.preventDefault();
                event.stopPropagation();
                suppressClick.current = false;
              }
            }}
          >
            <div className="equity-rotor-track" aria-live="polite">
              {visible.map(({ asset, index, offset }) => {
                const selected = offset === 0;
                const positive = asset.changePercent == null ? null : asset.changePercent >= 0;
                const content = (
                  <>
                    <span className="equity-rotor-card-top">
                      <span className="equity-rotor-logo">
                        {asset.logo ? <img src={asset.logo} alt="" loading="lazy" referrerPolicy="no-referrer" onError={(event) => { event.currentTarget.style.display = 'none'; }}/> : <span>{asset.symbol.slice(0, 1)}</span>}
                      </span>
                      <span className="equity-rotor-position">{String(index + 1).padStart(2, '0')} / {assets.length.toLocaleString('pt-BR')}</span>
                    </span>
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
                  </>
                );
                return selected ? (
                  <button type="button" key={asset.symbol} className="equity-rotor-card is-active offset-plus0"
                    aria-label={'Abrir análise de ' + asset.symbol + ' — ' + asset.name}
                    onClick={() => onOpenDetails(asset.symbol)}>
                    {content}
                  </button>
                ) : (
                  <div key={asset.symbol}
                    className={'equity-rotor-card is-side offset-' + (offset < 0 ? 'minus' + Math.abs(offset) : 'plus' + offset)}
                    aria-hidden="true">
                    {content}
                  </div>
                );
              })}
            </div>
          </div>
          <div className="equity-rotor-controls" aria-live="polite">
            <span><b>{(activeIndex + 1).toLocaleString('pt-BR')}</b> de {assets.length.toLocaleString('pt-BR')} ações</span>
            <span className="equity-rotor-swipe-hint">← Arraste para navegar →</span>
          </div>
          <p className="equity-rotor-footnote">Os cartões laterais são prévias. Toque no cartão central para abrir a análise. Valores provenientes do catálogo consultado pela plataforma.</p>
        </>
      )}
    </section>
  );
}
