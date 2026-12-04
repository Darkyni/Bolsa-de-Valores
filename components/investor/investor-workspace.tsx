'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowDownLeft, ArrowUpRight, BriefcaseBusiness, Plus, ShieldCheck, Wallet } from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { calculateInvestorLedger } from '@/lib/investor/ledger';

export type InvestorPortfolio = { id: string; name: string; base_currency: string; is_default: boolean };
export type InvestorAsset = { id: string; asset_class: string; symbol: string; name: string; currency: string };
type InvestorQuote = { symbol: string; price: number; currency: string; source: string; sourceUrl: string; asOf?: string; status: 'close' | 'delayed' | 'indicative'; notes?: string[] };

export type InvestorTransaction = {
  id: string; portfolio_id: string; asset_id: string | null; transaction_type: string;
  quantity: number | string; unit_price: number | string | null; gross_amount: number | string;
  fees: number | string; taxes: number | string; fx_to_base?: number | string; currency: string; happened_at: string; notes: string | null;
};

const transactionLabels: Record<string, string> = {
  buy: 'Compra', sell: 'Venda', contribution: 'Aporte', withdrawal: 'Retirada',
  dividend: 'Dividendos', jcp: 'JCP', fii_income: 'Rendimento de FII', interest: 'Juros',
  amortization: 'Amortização', fee: 'Taxa', tax: 'Imposto', transfer_in: 'Transferência recebida',
  transfer_out: 'Transferência enviada', subscription: 'Subscrição', redemption: 'Resgate',
  split: 'Desdobramento', bonus: 'Bonificação', other: 'Outro',
};
const assetLabels: Record<string, string> = {
  equity: 'Ação', fii: 'FII', etf: 'ETF', bdr: 'BDR', fixed_income: 'Renda fixa',
  treasury: 'Tesouro Direto', fund: 'Fundo', crypto: 'Criptoativo', cash: 'Caixa', other: 'Outro',
};
const money = (value: number, currency = 'BRL') => new Intl.NumberFormat('pt-BR', { style: 'currency', currency }).format(value);
const numberValue = (value: number | string | null) => Number(value ?? 0);
const requiredAssetTypes = new Set(['buy','sell','dividend','jcp','fii_income','interest','amortization','subscription','redemption','split','bonus']);
const quantityBasedTypes = new Set(['buy','sell','subscription','redemption','split','bonus']);

export function InvestorWorkspace({
  userId, email, initialPortfolios, initialAssets, initialTransactions, loadError,
}: {
  userId: string; email: string; initialPortfolios: InvestorPortfolio[];
  initialAssets: InvestorAsset[]; initialTransactions: InvestorTransaction[]; loadError: string;
}) {
  const router = useRouter();
  const [portfolios, setPortfolios] = useState(initialPortfolios);
  const [assets, setAssets] = useState(initialAssets);
  const [transactions, setTransactions] = useState(initialTransactions);
  const [activePortfolioId, setActivePortfolioId] = useState(initialPortfolios.find((item) => item.is_default)?.id ?? initialPortfolios[0]?.id ?? '');
  const [portfolioName, setPortfolioName] = useState('Minha carteira');
  const [assetClass, setAssetClass] = useState('equity');
  const [symbol, setSymbol] = useState('');
  const [assetName, setAssetName] = useState('');
  const [assetCurrency, setAssetCurrency] = useState('BRL');
  const [operationType, setOperationType] = useState('buy');
  const [assetId, setAssetId] = useState('');
  const [quantity, setQuantity] = useState('');
  const [unitPrice, setUnitPrice] = useState('');
  const [amount, setAmount] = useState('');
  const [fees, setFees] = useState('0');
  const [fxToBase, setFxToBase] = useState('1');
  const [operationDate, setOperationDate] = useState(() => {
    const now = new Date(); return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0,16);
  });
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [quotes, setQuotes] = useState<Record<string, InvestorQuote>>({});
  const [quotesLoading, setQuotesLoading] = useState(false);
  const [quotesError, setQuotesError] = useState('');
  const [quoteRefresh, setQuoteRefresh] = useState(0);
  const [quotesCheckedAt, setQuotesCheckedAt] = useState('');

  const currentPortfolio = portfolios.find((item) => item.id === activePortfolioId);
  const selectedAsset = assets.find((item) => item.id === assetId);
  const baseCurrency = currentPortfolio?.base_currency ?? 'BRL';
  const operationCurrency = selectedAsset?.currency ?? baseCurrency;
  const visibleTransactions = useMemo(() => transactions.filter((item) => item.portfolio_id === activePortfolioId), [transactions, activePortfolioId]);
  const ledger = useMemo(() => calculateInvestorLedger(visibleTransactions, currentPortfolio?.base_currency ?? 'BRL'), [visibleTransactions, currentPortfolio?.base_currency]);
  useEffect(() => {
    let active = true;
    async function loadQuotes() {
      if (!ledger.positions.length) {
        setQuotes({});
        setQuotesError('');
        setQuotesCheckedAt('');
        return;
      }
      setQuotesLoading(true);
      setQuotesError('');
      const next: Record<string, InvestorQuote> = {};
      const failures: string[] = [];
      const supported = new Map<string, InvestorAsset[]>();
      for (const position of ledger.positions) {
        const asset = assets.find((item) => item.id === position.assetId);
        if (!asset || !['equity', 'fii', 'crypto'].includes(asset.asset_class)) continue;
        const group = supported.get(asset.asset_class) ?? [];
        group.push(asset);
        supported.set(asset.asset_class, group);
      }
      try {
        for (const [assetClass, group] of supported) {
          for (let index = 0; index < group.length; index += 10) {
            const batch = group.slice(index, index + 10);
            const params = new URLSearchParams({ class: assetClass, symbols: batch.map((item) => item.symbol).join(',') });
            const response = await fetch('/api/market-data/quotes?' + params.toString(), { cache: 'no-store' });
            if (!response.ok) {
              failures.push(assetClass + ': HTTP ' + response.status);
              continue;
            }
            const payload = await response.json() as { results?: InvestorQuote[] };
            for (const quote of payload.results ?? []) {
              for (const asset of batch) {
                if (asset.symbol === quote.symbol) next[asset.id] = quote;
              }
            }
          }
        }
        if (active) {
          setQuotes(next);
          setQuotesError(failures.join(' · '));
          setQuotesCheckedAt(new Date().toLocaleString('pt-BR'));
        }
      } catch (quoteError) {
        if (active) setQuotesError(quoteError instanceof Error ? quoteError.message : 'Não foi possível atualizar as cotações.');
      } finally {
        if (active) setQuotesLoading(false);
      }
    }
    void loadQuotes();
    return () => { active = false; };
  }, [ledger.positions, assets, quoteRefresh]);

  const metrics = useMemo(() => ({
    operations: visibleTransactions.length,
    volume: visibleTransactions.reduce((sum, item) => sum + numberValue(item.gross_amount) * numberValue(item.fx_to_base || 1), 0),
    income: visibleTransactions.filter((item) => ['dividend','jcp','fii_income','interest'].includes(item.transaction_type)).reduce((sum, item) => sum + numberValue(item.gross_amount) * numberValue(item.fx_to_base || 1), 0),
  }), [visibleTransactions]);

  async function createPortfolio(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setNotice('');
    const supabase = createSupabaseBrowserClient(); if (!supabase) return setError('Conexão Supabase não configurada neste ambiente.');
    setBusy(true);
    const { data, error: insertError } = await supabase.from('investor_portfolios').insert({
      user_id: userId, name: portfolioName.trim(), base_currency: 'BRL', is_default: portfolios.length === 0,
    }).select('id,name,base_currency,is_default').single();
    setBusy(false);
    if (insertError) return setError(insertError.message);
    const created = data as InvestorPortfolio;
    setPortfolios((items) => [...items, created]); setActivePortfolioId(created.id);
    setNotice('Carteira criada e salva no Supabase.'); setPortfolioName(''); router.refresh();
  }

  async function createAsset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setNotice('');
    const supabase = createSupabaseBrowserClient(); if (!supabase) return setError('Conexão Supabase não configurada neste ambiente.');
    setBusy(true);
    const { data, error: insertError } = await supabase.from('investor_assets').insert({
      user_id: userId, asset_class: assetClass, symbol: symbol.trim().toUpperCase(),
      name: assetName.trim(), currency: assetCurrency,
    }).select('id,asset_class,symbol,name,currency').single();
    setBusy(false);
    if (insertError) return setError(insertError.message);
    const created = data as InvestorAsset;
    setAssets((items) => [...items, created].sort((a,b) => a.symbol.localeCompare(b.symbol)));
    setAssetId(created.id); setSymbol(''); setAssetName('');
    setNotice('Ativo cadastrado na sua conta.'); router.refresh();
  }

  async function createTransaction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setNotice('');
    const supabase = createSupabaseBrowserClient(); if (!supabase) return setError('Conexão Supabase não configurada neste ambiente.');
    if (!activePortfolioId) return setError('Crie ou selecione uma carteira antes de registrar operações.');
    const qty = Number(quantity || 0); const price = unitPrice === '' ? null : Number(unitPrice);
    const feeValue = Number(fees || 0);
    const fxValue = operationCurrency === baseCurrency ? 1 : Number(fxToBase);
    const gross = ['buy','sell','subscription','redemption'].includes(operationType) ? qty * (price ?? 0) : ['split','bonus'].includes(operationType) ? 0 : Number(amount || 0);
    if (requiredAssetTypes.has(operationType) && !assetId) return setError('Selecione o ativo desta operação.');
    if (!Number.isFinite(fxValue) || fxValue <= 0) return setError('Informe uma taxa de câmbio válida para converter o valor à moeda base da carteira.');
    if (!Number.isFinite(gross) || (gross <= 0 && !['split','bonus'].includes(operationType)) || !Number.isFinite(feeValue) || feeValue < 0) return setError('Informe um valor válido e maior que zero.');
    if (quantityBasedTypes.has(operationType) && qty <= 0) return setError('Informe uma quantidade válida e maior que zero.');
    if (['buy','sell','subscription','redemption'].includes(operationType) && (price === null || price < 0)) return setError('Informe um preço unitário válido.');
    setBusy(true);
    const { data, error: insertError } = await supabase.from('investor_transactions').insert({
      user_id: userId, portfolio_id: activePortfolioId, asset_id: assetId || null,
      transaction_type: operationType, quantity: qty, unit_price: price,
      gross_amount: gross, fees: feeValue, taxes: 0, fx_to_base: fxValue,
      currency: operationCurrency,
      happened_at: new Date(operationDate).toISOString(), notes: notes.trim() || null,
      idempotency_key: crypto.randomUUID(),
    }).select('id,portfolio_id,asset_id,transaction_type,quantity,unit_price,gross_amount,fees,taxes,fx_to_base,currency,happened_at,notes').single();
    setBusy(false);
    if (insertError) return setError(insertError.message);
    setTransactions((items) => [data as InvestorTransaction, ...items]);
    setQuantity(''); setUnitPrice(''); setAmount(''); setFees('0'); setFxToBase('1'); setNotes('');
    setNotice('Operação registrada no livro imutável e incluída na trilha de auditoria.'); router.refresh();
  }

  async function signOut() {
    const supabase = createSupabaseBrowserClient(); if (!supabase) return;
    await supabase.auth.signOut(); router.replace('/login'); router.refresh();
  }

  return (
    <main className="content">
      <section className="page-heading">
        <div><span className="eyebrow">KRYPTON INVESTOR · AMBIENTE PRIVADO</span><h1>Gestão patrimonial</h1><p>Conta: {email || 'usuário autenticado'} · Registros privados vinculados à sua conta.</p></div>
        <button type="button" className="text-button" onClick={signOut}>Sair da conta</button>
      </section>

      {loadError && <div className="notice" role="alert"><div><strong>Não foi possível carregar todos os dados</strong><p>{loadError}</p></div></div>}
      {error && <div className="notice" role="alert"><div><strong>Operação não concluída</strong><p>{error}</p></div></div>}
      {notice && <div className="notice" role="status"><div><strong>{notice}</strong></div></div>}

      <section className="section-block">
        <div className="section-heading"><div><span className="eyebrow">VISÃO DA CARTEIRA</span><h2>Resumo patrimonial</h2></div>
          {portfolios.length > 0 && <label>Carteira<select value={activePortfolioId} onChange={(event) => setActivePortfolioId(event.target.value)}>{portfolios.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
        </div>
        <div className="portfolio-summary">
          <article><span>Ativos cadastrados</span><strong>{assets.length}</strong><small>Instrumentos registrados na conta</small></article>
          <article><span>Operações registradas</span><strong>{metrics.operations}</strong><small>Livro de movimentações</small></article>
          <article><span>Volume movimentado</span><strong>{money(metrics.volume, baseCurrency)}</strong><small>Volume convertido pela taxa registrada em cada operação; não é patrimônio atual</small></article>
          <article><span>Rendimentos lançados</span><strong>{money(metrics.income, baseCurrency)}</strong><small>Rendimentos convertidos para a moeda-base</small></article>
        </div>
        <p className="tool-legal">O valor de mercado e a rentabilidade consolidada só serão exibidos após integrar cotações e preços históricos validados. Não há estimativas inventadas nesta etapa.</p>
      </section>

      {portfolios.length === 0 ? (
        <section className="panel" style={{padding:24}}>
          <div className="tool-title"><BriefcaseBusiness size={20}/><div><span className="eyebrow">PRIMEIRO PASSO</span><h2>Criar sua carteira</h2></div></div>
          <p>Crie uma carteira para começar a registrar ativos e operações. Os dados ficam isolados por usuário no banco.</p>
          <form className="portfolio-form" onSubmit={createPortfolio}><label>Nome da carteira<input required maxLength={80} value={portfolioName} onChange={(event) => setPortfolioName(event.target.value)} placeholder="Ex.: Carteira principal"/></label><button className="primary-tool-button" disabled={busy}><Plus size={15}/> Criar carteira</button></form>
        </section>
      ) : (
        <div className="portfolio-grid">
          <section className="finance-tool-panel">
            <div className="tool-title"><Plus size={18}/><div><span className="eyebrow">CADASTRO</span><h2>Adicionar ativo</h2></div></div>
            <form className="portfolio-form" onSubmit={createAsset}>
              <label>Classe<select value={assetClass} onChange={(event) => setAssetClass(event.target.value)}>{Object.entries(assetLabels).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></label>
              <label>Ticker ou identificador<input required maxLength={32} value={symbol} onChange={(event) => setSymbol(event.target.value)} placeholder="Ex.: ITUB4"/></label>
              <label>Nome do ativo<input required maxLength={160} value={assetName} onChange={(event) => setAssetName(event.target.value)} placeholder="Ex.: Itaú Unibanco PN"/></label>
              <label>Moeda<select value={assetCurrency} onChange={(event) => setAssetCurrency(event.target.value)}><option value="BRL">BRL · Real</option><option value="USD">USD · Dólar</option><option value="EUR">EUR · Euro</option></select></label>
              <button className="primary-tool-button" disabled={busy}><Plus size={15}/> Salvar ativo</button>
            </form>
          </section>

          <section className="finance-tool-panel">
            <div className="tool-title"><Wallet size={18}/><div><span className="eyebrow">LIVRO DE OPERAÇÕES</span><h2>Registrar movimentação</h2></div></div>
            <form className="portfolio-form" onSubmit={createTransaction}>
              <label>Tipo de operação<select value={operationType} onChange={(event) => setOperationType(event.target.value)}>{Object.entries(transactionLabels).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></label>
              <label>Ativo {requiredAssetTypes.has(operationType) ? '(obrigatório)' : '(opcional)'}<select value={assetId} onChange={(event) => { const nextId = event.target.value; setAssetId(nextId); const nextAsset = assets.find((item) => item.id === nextId); setFxToBase(!nextAsset || nextAsset.currency === baseCurrency ? '1' : ''); }}><option value="">Selecione um ativo</option>{assets.map((item) => <option key={item.id} value={item.id}>{item.symbol} · {item.name}</option>)}</select></label>
              {quantityBasedTypes.has(operationType) ? <><label>{operationType === 'split' ? 'Fator do desdobramento (ex.: 2 para 2:1)' : operationType === 'bonus' ? 'Quantidade bonificada' : 'Quantidade'}<input required type="number" min="0.00000001" step="any" value={quantity} onChange={(event) => setQuantity(event.target.value)}/></label>{['buy','sell','subscription','redemption'].includes(operationType) && <label>Preço unitário<input required type="number" min="0" step="any" value={unitPrice} onChange={(event) => setUnitPrice(event.target.value)}/></label>}</> : <label>Valor bruto ({operationCurrency})<input required type="number" min="0.01" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)}/></label>}
              {selectedAsset && selectedAsset.currency !== baseCurrency && <label>Câmbio {selectedAsset.currency} → {baseCurrency}<input required type="number" min="0.00000001" step="any" value={fxToBase} onChange={(event) => setFxToBase(event.target.value)} placeholder="Ex.: 5,20"/></label>}
              <label>Taxas ({operationCurrency})<input type="number" min="0" step="0.01" value={fees} onChange={(event) => setFees(event.target.value)}/></label>
              <label>Data e hora<input type="datetime-local" required value={operationDate} onChange={(event) => setOperationDate(event.target.value)}/></label>
              <label>Observação (opcional)<input maxLength={2000} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Detalhes da operação"/></label>
              <button className="primary-tool-button" disabled={busy}><Plus size={15}/> Registrar no livro</button>
            </form>
          </section>
        </div>
      )}

      <section className="section-block">
        <div className="section-heading"><div><span className="eyebrow">POSIÇÕES CONSOLIDADAS</span><h2>Quantidade, custo e mercado</h2><small>{quotesCheckedAt ? 'Cotações consultadas em ' + quotesCheckedAt : 'Cotações sob consulta'}</small></div><button type="button" className="text-button" onClick={() => setQuoteRefresh((value) => value + 1)} disabled={quotesLoading}>{quotesLoading ? 'Atualizando…' : 'Atualizar cotações'}</button></div>
        {quotesError && <div className="notice" role="status"><div><strong>Algumas cotações não foram atualizadas</strong><p>{quotesError}</p></div></div>}
        {ledger.positions.length === 0 ? <div className="tool-empty"><BriefcaseBusiness size={22}/><strong>Sem posições calculáveis</strong><span>Registre compras, subscrições ou bonificações para consolidar seus ativos.</span></div> : <div className="panel"><div className="portfolio-holdings">{ledger.positions.map((position) => {
          const asset = assets.find((entry) => entry.id === position.assetId);
          return <article className="holding-row" key={position.assetId}>
            <div className="holding-top"><div><strong>{asset?.symbol ?? 'Ativo'}</strong><span>{asset?.name ?? position.assetId}</span></div><strong>{position.quantity.toLocaleString('pt-BR', { maximumFractionDigits: 8 })} cotas/ações</strong></div>
            <div className="holding-metrics"><span>Custo médio <b>{money(position.averageCost, position.currency)}</b></span><span>Custo acumulado <b>{money(position.costBasis, position.currency)}</b></span><span>Resultado realizado <b className={position.realizedPnl >= 0 ? 'positive-value' : ''}>{money(position.realizedPnl, position.currency)}</b></span><span>Proventos líquidos <b>{money(position.income, position.currency)}</b></span>
              {quotes[position.assetId] && quotes[position.assetId].currency === position.currency ? <><span>Preço de referência <b>{money(quotes[position.assetId].price, position.currency)}</b></span><span>Valor de mercado estimado <b>{money(position.quantity * quotes[position.assetId].price, position.currency)}</b></span><span>Resultado não realizado <b className={position.quantity * quotes[position.assetId].price - position.costBasis >= 0 ? 'positive-value' : ''}>{money(position.quantity * quotes[position.assetId].price - position.costBasis, position.currency)}</b></span><span>Fonte <b>{quotes[position.assetId].source} · {quotes[position.assetId].status === 'delayed' ? 'atrasada' : quotes[position.assetId].status === 'indicative' ? 'indicativa' : 'fechamento'}</b></span></> : <span>Preço de mercado <b>{quotes[position.assetId] ? 'Moeda da cotação diferente da moeda do ativo' : 'Indisponível para esta classe ou ticker'}</b></span>}
            </div>
          </article>;
        })}</div></div>}
        {ledger.warnings.length > 0 && <div className="notice" role="status"><div><strong>Revisão necessária no livro</strong><ul>{ledger.warnings.slice(0,5).map((warning, index) => <li key={index}>{warning}</li>)}</ul></div></div>}
        <p className="tool-legal">O custo médio usa média ponderada móvel e os valores são apurados na moeda de cada ativo. Desdobramentos usam fator multiplicador; bonificações adicionam quantidade sem custo adicional. Confira eventos corporativos e lançamentos antes de usar os números para fins fiscais.</p>
      </section>

      <section className="section-block">
        <div className="section-heading"><div><span className="eyebrow">HISTÓRICO AUDITÁVEL</span><h2>Últimas movimentações</h2></div></div>
        {visibleTransactions.length === 0 ? <div className="tool-empty"><ShieldCheck size={22}/><strong>Nenhuma movimentação registrada</strong><span>Quando você registrar compras, vendas, aportes ou rendimentos, eles aparecerão aqui.</span></div> : <div className="panel"><div className="portfolio-holdings">{visibleTransactions.slice(0,50).map((item) => {
          const asset = assets.find((entry) => entry.id === item.asset_id);
          const isInflow = ['sell','contribution','dividend','jcp','fii_income','interest','amortization','transfer_in','redemption'].includes(item.transaction_type);
          return <article className="holding-row" key={item.id}>
            <div className="holding-top"><div><strong>{transactionLabels[item.transaction_type] ?? item.transaction_type}</strong><span>{asset ? asset.symbol + ' · ' + asset.name : 'Movimentação de caixa'}</span></div><strong className={isInflow ? 'positive-value' : ''}>{money(numberValue(item.gross_amount), item.currency)}</strong></div>
            <div className="holding-metrics"><span>Data <b>{new Date(item.happened_at).toLocaleString('pt-BR')}</b></span><span>Quantidade <b>{numberValue(item.quantity).toLocaleString('pt-BR')}</b></span><span>Taxas <b>{money(numberValue(item.fees), item.currency)}</b></span></div>
            {item.notes && <small className="holding-timestamp">{item.notes}</small>}
          </article>;
        })}</div></div>}
      </section>

      <div className="tool-legal"><ArrowDownLeft size={13}/> Operações são adicionadas ao livro e não podem ser apagadas ou editadas diretamente. Correções serão registradas por estorno vinculado, preservando a trilha de auditoria. <ArrowUpRight size={13}/> O Krypton não executa ordens nem movimenta dinheiro.</div>
    </main>
  );
}
