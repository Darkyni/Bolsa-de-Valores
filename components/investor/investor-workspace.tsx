'use client';

import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowDownLeft, ArrowUpRight, BriefcaseBusiness, Plus, ShieldCheck, Wallet } from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { calculateInvestorLedger } from '@/lib/investor/ledger';
import { calculatePortfolioValuation } from '@/lib/investor/valuation';
import { calculateInvestorAllocation } from '@/lib/investor/allocation';
import { calculateSnapshotPerformance } from '@/lib/investor/performance';

export type InvestorGoal = { id: string; portfolio_id: string | null; name: string; target_amount: number | string; current_amount: number | string; currency: string; target_date: string | null; status: string };
export type InvestorSnapshot = { id: string; portfolio_id: string; reference_date: string; invested_capital: number | string; market_value: number | string; cash_balance: number | string; accrued_income: number | string; currency: string; valuation_source: string };
export type InvestorIncomeEvent = { id: string; portfolio_id: string; asset_id: string | null; income_type: string; estimated_amount: number | string; actual_amount: number | string | null; currency: string; ex_date: string | null; payment_date: string | null; status: string; notes: string | null };
export type InvestorPortfolio = { id: string; name: string; base_currency: string; is_default: boolean };
export type InvestorAsset = { id: string; asset_class: string; symbol: string; name: string; currency: string; metadata: Record<string, unknown> };
type InvestorQuote = { symbol: string; price: number; currency: string; source: string; sourceUrl: string; asOf?: string; status: 'close' | 'delayed' | 'indicative' | 'manual'; notes?: string[] };

export type InvestorTransaction = {
  id: string; portfolio_id: string; asset_id: string | null; transaction_type: string;
  quantity: number | string; unit_price: number | string | null; gross_amount: number | string;
  fees: number | string; taxes: number | string; fx_to_base?: number | string; currency: string; happened_at: string; notes: string | null; reversal_of?: string | null;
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
  userId, email, initialPortfolios, initialAssets, initialTransactions, initialGoals, initialIncomeEvents, initialSnapshots, loadError,
}: {
  userId: string; email: string; initialPortfolios: InvestorPortfolio[];
  initialAssets: InvestorAsset[]; initialTransactions: InvestorTransaction[]; initialGoals: InvestorGoal[]; initialIncomeEvents: InvestorIncomeEvent[]; initialSnapshots: InvestorSnapshot[]; loadError: string;
}) {
  const router = useRouter();
  const deepLinkHandled = useRef(false);
  const prefillDisclosureHandled = useRef(false);
  const autoSnapshotAttempted = useRef<string>('');
  const [portfolios, setPortfolios] = useState(initialPortfolios);
  const [assets, setAssets] = useState(initialAssets);
  const [transactions, setTransactions] = useState(initialTransactions);
  const [goals, setGoals] = useState(initialGoals);
  const [incomeEvents, setIncomeEvents] = useState(initialIncomeEvents);
  const [snapshots, setSnapshots] = useState(initialSnapshots);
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
  const [fxRates, setFxRates] = useState<Record<string, number>>({ BRL: 1 });
  const [fxError, setFxError] = useState('');
  const [manualPriceInputs, setManualPriceInputs] = useState<Record<string, string>>({});
  const [goalName, setGoalName] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalDate, setGoalDate] = useState('');
  const [goalProgressInputs, setGoalProgressInputs] = useState<Record<string, string>>({});
  const [incomeType, setIncomeType] = useState('dividend');
  const [incomeAssetId, setIncomeAssetId] = useState('');
  const [incomeAmount, setIncomeAmount] = useState('');
  const [incomeExDate, setIncomeExDate] = useState('');
  const [incomePaymentDate, setIncomePaymentDate] = useState('');
  const [incomeNotes, setIncomeNotes] = useState('');
  const [selectedAssetId, setSelectedAssetId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'portfolio' | 'history' | 'projections' | 'goals' | 'income' | 'allocation'>('portfolio');
  const [projectionHorizon, setProjectionHorizon] = useState('1');
  const [focusExpectations, setFocusExpectations] = useState<Array<{indicator:string;referenceYear:string;median:number;minimum:number|null;maximum:number|null;respondents:number|null;surveyDate:string|null}>>([]);
  const [focusStatus, setFocusStatus] = useState<'loading'|'ready'|'unavailable'>('loading');
  const [focusMessage, setFocusMessage] = useState('');

  const currentPortfolio = portfolios.find((item) => item.id === activePortfolioId);
  const baseCurrency = currentPortfolio?.base_currency ?? 'BRL';

  useEffect(() => {
    if (deepLinkHandled.current) return;
    const params = new URLSearchParams(window.location.search);
    const incomingSymbol = params.get('symbol')?.trim().toUpperCase();
    if (!incomingSymbol) { deepLinkHandled.current = true; return; }
    deepLinkHandled.current = true;
    const incomingCurrency = (params.get('currency') ?? 'USD').trim().toUpperCase();
    const incomingName = (params.get('name') ?? incomingSymbol).trim();
    const incomingPrice = Number(params.get('price') ?? '');
    const existing = assets.find((item) => item.asset_class === 'equity' && item.symbol.toUpperCase() === incomingSymbol);
    setAssetClass('equity');
    setOperationType('buy');
    setAssetCurrency(existing?.currency ?? incomingCurrency);
    setAssetName(existing?.name ?? incomingName);
    setSymbol(existing?.symbol ?? incomingSymbol);
    setAssetId(existing?.id ?? '');
    if (Number.isFinite(incomingPrice) && incomingPrice > 0) setUnitPrice(String(incomingPrice));
    setNotes('Preço de referência consultado no módulo Ações Globais. Confirme o preço efetivamente executado antes de registrar.');
    setNotice(existing ? `${incomingSymbol} selecionada para registrar uma operação na carteira.` : `${incomingSymbol} preparada para cadastro na sua carteira. Cadastre o ativo e depois registre a compra.`);
    const details = document.querySelector<HTMLDetailsElement>('.ki-tools');
    if (details) details.open = true;
  }, [assets]);

  useEffect(() => {
    if (!deepLinkHandled.current || !portfolios.length || prefillDisclosureHandled.current) return;
    const params = new URLSearchParams(window.location.search);
    if (params.has('symbol')) {
      const details = document.querySelector<HTMLDetailsElement>('.ki-tools');
      if (details) details.open = true;
      prefillDisclosureHandled.current = true;
    }
  }, [portfolios.length]);

  useEffect(() => {
    if (assetCurrency === baseCurrency) { setFxToBase('1'); return; }
    let active = true;
    const operationDay = operationDate.slice(0, 10);
    const fromDate = new Date(operationDay + 'T12:00:00');
    fromDate.setDate(fromDate.getDate() - 7);
    const params = new URLSearchParams({
      base: assetCurrency,
      quotes: baseCurrency,
      from: fromDate.toISOString().slice(0, 10),
      to: operationDay,
    });
    fetch('/api/market-data/fx?' + params.toString(), { cache: 'no-store' })
      .then(async (response) => {
        if (!response.ok) throw new Error('Câmbio de referência indisponível.');
        const payload = await response.json() as { results?: Array<{ date: string; base: string; quote: string; rate: number }> };
        const rate = payload.results?.filter((item) => item.base === assetCurrency && item.quote === baseCurrency && item.date <= operationDay).sort((a,b) => b.date.localeCompare(a.date))[0]?.rate;
        if (active && rate && Number.isFinite(rate) && rate > 0) setFxToBase(String(rate));
      })
      .catch(() => { if (active) setFxToBase(''); });
    return () => { active = false; };
  }, [assetCurrency, baseCurrency, operationDate]);

  const selectedAsset = assets.find((item) => item.id === assetId);
  const operationCurrency = requiredAssetTypes.has(operationType) ? selectedAsset?.currency ?? baseCurrency : baseCurrency;
  const visibleTransactions = useMemo(() => transactions.filter((item) => item.portfolio_id === activePortfolioId), [transactions, activePortfolioId]);
  const ledger = useMemo(() => calculateInvestorLedger(visibleTransactions, currentPortfolio?.base_currency ?? 'BRL'), [visibleTransactions, currentPortfolio?.base_currency]);
  useEffect(() => {
    let active = true;
    async function loadQuotes() {
      if (!ledger.positions.length) {
        setQuotesLoading(false);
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
        for (const asset of assets) {
          if (next[asset.id]) continue;
          const manualPrice = Number(asset.metadata?.manualPrice);
          if (Number.isFinite(manualPrice) && manualPrice > 0) {
            next[asset.id] = {
              symbol: asset.symbol, price: manualPrice, currency: asset.currency,
              source: 'Valoração manual', sourceUrl: '', status: 'manual',
              asOf: typeof asset.metadata?.manualPriceUpdatedAt === 'string' ? asset.metadata.manualPriceUpdatedAt : undefined,
            };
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

  useEffect(() => {
    let active = true;
    async function loadReferenceFx() {
      const next: Record<string, number> = { [baseCurrency]: 1 };
      const currencies = [...new Set([...ledger.positions.map((position) => position.currency), ...Object.keys(ledger.cashByCurrency)])].filter((currency) => currency !== baseCurrency);
      const failures: string[] = [];
      for (const currency of currencies) {
        try {
          const params = new URLSearchParams({ base: currency, quotes: baseCurrency });
          const response = await fetch('/api/market-data/fx?' + params.toString(), { cache: 'no-store' });
          if (!response.ok) throw new Error('HTTP ' + response.status);
          const payload = await response.json() as { results?: Array<{ base: string; quote: string; rate: number }> };
          const rate = payload.results?.find((item) => item.base === currency && item.quote === baseCurrency)?.rate;
          if (!rate || !Number.isFinite(rate) || rate <= 0) throw new Error('taxa indisponível');
          next[currency] = rate;
        } catch {
          failures.push(currency + ' → ' + baseCurrency);
        }
      }
      if (active) {
        setFxRates(next);
        setFxError(failures.length ? 'Câmbio de referência indisponível: ' + failures.join(', ') : '');
      }
    }
    void loadReferenceFx();
    return () => { active = false; };
  }, [ledger.positions, ledger.cashByCurrency, baseCurrency]);

  useEffect(() => {
    let active = true;
    async function saveDailySnapshotIfReady() {
      const hasCash = Object.values(ledger.cashByCurrency).some((value) => Math.abs(value) > 0.00000001);
      if (!activePortfolioId || (!ledger.positions.length && !hasCash) || quotesLoading || (ledger.positions.length > 0 && !quotesCheckedAt) || fxError) return;
      const dateParts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Recife', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
      const part = (type: string) => dateParts.find((item) => item.type === type)?.value ?? '';
      const referenceDate = part('year') + '-' + part('month') + '-' + part('day');
      const key = activePortfolioId + ':' + referenceDate;
      if (autoSnapshotAttempted.current === key) return;
      if (snapshots.some((item) => item.portfolio_id === activePortfolioId && item.reference_date === referenceDate)) {
        autoSnapshotAttempted.current = key;
        return;
      }
      const missing = ledger.positions.some((position) => {
        const asset = assets.find((item) => item.id === position.assetId);
        const quote = quotes[position.assetId];
        return !asset || !quote || quote.currency !== position.currency || !Number.isFinite(quote.price);
      });
      if (missing) return;
      const valuation = calculatePortfolioValuation(ledger.positions, quotes, ledger.cashByCurrency, baseCurrency, fxRates);
      if (!valuation.complete) return;
      const supabase = createSupabaseBrowserClient();
      if (!supabase) return;
      autoSnapshotAttempted.current = key;
      const { data, error: insertError } = await supabase.from('investor_portfolio_snapshots').insert({
        user_id: userId,
        portfolio_id: activePortfolioId,
        reference_date: referenceDate,
        invested_capital: valuation.investedCapital,
        market_value: valuation.marketValue,
        cash_balance: valuation.cashBalance,
        accrued_income: ledger.incomeBase,
        currency: baseCurrency,
        valuation_source: ledger.positions.some((position) => quotes[position.assetId]?.status === 'manual') ? 'manual' : 'market_feed',
      }).select('id,portfolio_id,reference_date,invested_capital,market_value,cash_balance,accrued_income,currency,valuation_source').maybeSingle();
      if (!active) return;
      if (insertError) {
        if (insertError.code !== '23505') setError('Fotografia diária automática não concluída: ' + insertError.message);
        return;
      }
      if (data) {
        setSnapshots((items) => [data as InvestorSnapshot, ...items].sort((a,b) => b.reference_date.localeCompare(a.reference_date)));
        setNotice('Fotografia patrimonial diária registrada com cobertura completa de cotações e câmbio.');
        router.refresh();
      }
    }
    void saveDailySnapshotIfReady();
    return () => { active = false; };
  }, [activePortfolioId, assets, baseCurrency, fxError, fxRates, ledger.cashByCurrency, ledger.incomeBase, ledger.positions, quotes, quotesCheckedAt, quotesLoading, router, snapshots, userId]);

  const performance = useMemo(
    () => calculateSnapshotPerformance(
      snapshots.filter((item) => item.portfolio_id === activePortfolioId),
      visibleTransactions,
      baseCurrency,
    ),
    [snapshots, activePortfolioId, visibleTransactions, baseCurrency],
  );
  const allocation = useMemo(
    () => calculateInvestorAllocation(ledger.positions, assets, quotes, ledger.cashByCurrency, baseCurrency, fxRates),
    [ledger.positions, assets, quotes, ledger.cashByCurrency, baseCurrency, fxRates],
  );
  const portfolioValuation = useMemo(() => calculatePortfolioValuation(ledger.positions, quotes, ledger.cashByCurrency, baseCurrency, fxRates), [ledger.positions, quotes, ledger.cashByCurrency, baseCurrency, fxRates]);
  const investedCapital = ledger.positions.reduce((sum, position) => sum + position.costBasisBase, 0);
  const unrealizedResult = ledger.positions.reduce((sum, position) => {
    const quote = quotes[position.assetId];
    const fx = position.currency === baseCurrency ? 1 : fxRates[position.currency];
    if (!quote || quote.currency !== position.currency || !Number.isFinite(fx)) return sum;
    return sum + (position.quantity * quote.price - position.costBasis) * fx;
  }, 0);
  const totalInvestmentResult = portfolioValuation.complete ? unrealizedResult + ledger.realizedPnlBase + ledger.incomeBase : null;
  const totalReturnPercent = investedCapital > 0 && totalInvestmentResult !== null ? totalInvestmentResult / investedCapital * 100 : null;
  const currentMarketValue = portfolioValuation.complete ? portfolioValuation.marketValue : null;
  const selectedPosition = ledger.positions.find((position) => position.assetId === selectedAssetId) ?? null;
  const detailAsset = assets.find((asset) => asset.id === selectedAssetId) ?? null;
  const selectedQuote = selectedAssetId ? quotes[selectedAssetId] : undefined;

  useEffect(() => {
    let active = true;
    fetch('/api/market-data/expectations', { cache: 'no-store' }).then(async (response) => {
      const payload = await response.json() as { results?: Array<{indicator:string;referenceYear:string;median:number;minimum:number|null;maximum:number|null;respondents:number|null;surveyDate:string|null}>; message?: string };
      if (!response.ok || !payload.results?.length) throw new Error(payload.message || 'Expectativas Focus indisponíveis.');
      if (active) { setFocusExpectations(payload.results); setFocusStatus('ready'); }
    }).catch((reason: unknown) => {
      if (active) { setFocusStatus('unavailable'); setFocusMessage(reason instanceof Error ? reason.message : 'Consulta indisponível.'); }
    });
    return () => { active = false; };
  }, []);

  const projectionYears = Number(projectionHorizon);
  const currentYear = new Date().getFullYear();
  const firstProjectionYear = currentYear + (new Date().getUTCMonth() >= 9 ? 1 : 0);
  const focusMedian = (indicator: string) => {
    const rows = focusExpectations.filter((row) => row.indicator === indicator);
    const values = Array.from({length:Math.max(1,Math.ceil(projectionYears))},(_,i) => rows.find((row)=>Number(row.referenceYear)===firstProjectionYear+i)?.median ?? null);
    const validValues = values.filter((value): value is number => value !== null && Number.isFinite(value));
    if (validValues.length !== values.length || validValues.length === 0) return null;
    return validValues.reduce((sum,value) => sum + value,0)/validValues.length;
  };
  const focusSelic = focusMedian('Selic');
  const focusIpca = focusMedian('IPCA');
  const projectionScenarios = currentMarketValue === null || focusSelic === null ? [] : [
    {label:'Conservador',rate:Math.max(-90,focusSelic-2.5)},
    {label:'Base',rate:focusSelic},
    {label:'Otimista',rate:focusSelic+2.5},
  ].map((scenario) => {
    const nominal = currentMarketValue * Math.pow(1+scenario.rate/100,projectionYears);
    const real = focusIpca === null ? null : nominal/Math.pow(1+focusIpca/100,projectionYears);
    return {...scenario,nominal,real,gain:nominal-currentMarketValue};
  });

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

  async function archivePortfolio() {
    if (!currentPortfolio) return;
    if (!window.confirm('Arquivar a carteira "' + currentPortfolio.name + '"? Ela sairá da lista ativa, mas o histórico e as operações serão preservados.')) return;
    setError(''); setNotice('');
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return setError('Conexão Supabase não configurada neste ambiente.');
    setBusy(true);
    const { error: archiveError } = await supabase
      .from('investor_portfolios')
      .update({ archived_at: new Date().toISOString(), is_default: false })
      .eq('id', currentPortfolio.id)
      .eq('user_id', userId);
    setBusy(false);
    if (archiveError) return setError(archiveError.message);
    const remaining = portfolios.filter((item) => item.id !== currentPortfolio.id);
    setPortfolios(remaining);
    setActivePortfolioId(remaining.find((item) => item.is_default)?.id ?? remaining[0]?.id ?? '');
    setNotice('Carteira arquivada. O livro patrimonial e os registros históricos foram preservados.');
    router.refresh();
  }

  async function createAsset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setNotice('');
    const normalizedSymbol = symbol.trim().toUpperCase();
    if (assets.some((item) => item.asset_class === assetClass && item.symbol.toUpperCase() === normalizedSymbol)) {
      return setError('Este ativo já está cadastrado nesta conta para a classe selecionada. Selecione-o no formulário de operações.');
    }
    const supabase = createSupabaseBrowserClient(); if (!supabase) return setError('Conexão Supabase não configurada neste ambiente.');
    setBusy(true);
    const { data, error: insertError } = await supabase.from('investor_assets').insert({
      user_id: userId, asset_class: assetClass, symbol: normalizedSymbol,
      name: assetName.trim(), currency: assetCurrency, metadata: {},
    }).select('id,asset_class,symbol,name,currency,metadata').single();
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
      user_id: userId, portfolio_id: activePortfolioId, asset_id: requiredAssetTypes.has(operationType) ? assetId : null,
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

  async function saveManualPrice(asset: InvestorAsset) {
    const price = Number(manualPriceInputs[asset.id] ?? asset.metadata?.manualPrice ?? '');
    if (!Number.isFinite(price) || price <= 0) return setError('Informe um preço manual maior que zero.');
    const supabase = createSupabaseBrowserClient(); if (!supabase) return setError('Conexão Supabase não configurada neste ambiente.');
    const metadata = { ...asset.metadata, manualPrice: price, manualPriceUpdatedAt: new Date().toISOString() };
    setBusy(true);
    const { data, error: updateError } = await supabase.from('investor_assets')
      .update({ metadata }).eq('user_id', userId).eq('id', asset.id)
      .select('id,asset_class,symbol,name,currency,metadata').single();
    setBusy(false);
    if (updateError) return setError(updateError.message);
    const updated = data as InvestorAsset;
    setAssets((items) => items.map((item) => item.id === asset.id ? updated : item));
    setQuotes((items) => ({
      ...items,
      [asset.id]: { symbol: asset.symbol, price, currency: asset.currency, source: 'Valoração manual', sourceUrl: '', status: 'manual', asOf: String(metadata.manualPriceUpdatedAt) },
    }));
    setNotice('Preço manual salvo para ' + asset.symbol + '.'); router.refresh();
  }

  function exportPortfolioBackup() {
    if (!currentPortfolio) return setError('Selecione uma carteira para exportar.');
    const assetIds = new Set([...visibleTransactions.map((item) => item.asset_id), ...incomeEvents.filter((item) => item.portfolio_id === activePortfolioId).map((item) => item.asset_id)].filter((id): id is string => Boolean(id)));
    const backup = {
      format: 'krypton-investor-backup',
      version: 1,
      exportedAt: new Date().toISOString(),
      portfolio: currentPortfolio,
      assets: assets.filter((asset) => assetIds.has(asset.id)),
      transactions: visibleTransactions,
      snapshots: snapshots.filter((item) => item.portfolio_id === activePortfolioId),
      goals: goals.filter((item) => item.portfolio_id === activePortfolioId),
      incomeEvents: incomeEvents.filter((item) => item.portfolio_id === activePortfolioId),
      note: 'Backup versionado. A restauração cria uma nova carteira e preserva o livro original.',
    };
    const content = JSON.stringify(backup, null, 2);
    const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'krypton-investor-' + currentPortfolio.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice('Arquivo de segurança exportado. Guarde-o em local privado e protegido.');
  }


  async function importPortfolioBackup(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) return setError('O arquivo excede o limite de 10 MB.');
    setError(''); setNotice('');
    let backup: unknown;
    try {
      backup = JSON.parse(await file.text());
    } catch {
      return setError('O arquivo não contém um JSON válido.');
    }
    if (!backup || typeof backup !== 'object') return setError('Estrutura de backup inválida.');
    const payload = backup as Record<string, unknown>;
    if (payload.format !== 'krypton-investor-backup' || payload.version !== 1
      || !payload.portfolio || typeof payload.portfolio !== 'object'
      || !Array.isArray(payload.assets) || !Array.isArray(payload.transactions)
      || !Array.isArray(payload.snapshots) || !Array.isArray(payload.goals)
      || !Array.isArray(payload.incomeEvents)) {
      return setError('Formato ou versão de backup não reconhecidos.');
    }
    const portfolio = payload.portfolio as { name?: string };
    if (!window.confirm('Restaurar "' + (portfolio.name ?? 'carteira') + '" como uma nova carteira? O arquivo não substituirá nem apagará dados existentes.')) return;
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return setError('Conexão Supabase não configurada neste ambiente.');
    setBusy(true);
    try {
      const { data, error: restoreError } = await supabase.rpc('investor_restore_portfolio_backup', { p_payload: payload });
      if (restoreError) {
        setError('Restauração cancelada sem gravação parcial: ' + restoreError.message);
        return;
      }
      const result = data as { status?: string; message?: string; counts?: Record<string, number> } | null;
      if (result?.status === 'already_imported') {
        setNotice(result.message ?? 'Este backup já foi restaurado nesta conta.');
        return;
      }
      setNotice('Backup restaurado em uma nova carteira. Recarregando os dados…');
      window.location.assign('/investor');
    } catch (cause) {
      setError(cause instanceof Error ? 'Falha de comunicação durante a restauração: ' + cause.message : 'Falha de comunicação durante a restauração.');
    } finally {
      setBusy(false);
    }
  }

  async function createPortfolioSnapshot() {
    setError(''); setNotice('');
    if (!activePortfolioId) return setError('Selecione uma carteira antes de salvar uma fotografia patrimonial.');
    const hasCash = Object.values(ledger.cashByCurrency).some((value) => Math.abs(value) > 0.00000001);
    if (!ledger.positions.length && !hasCash) return setError('Registre uma posição ou saldo de caixa antes de criar uma fotografia patrimonial.');
    if (quotesLoading) return setError('Aguarde a atualização das cotações.');
    const missing = ledger.positions.filter((position) => {
      const asset = assets.find((item) => item.id === position.assetId);
      const quote = quotes[position.assetId];
      return !asset || !quote || quote.currency !== position.currency || !Number.isFinite(quote.price);
    });
    if (missing.length) {
      const names = missing.map((position) => assets.find((item) => item.id === position.assetId)?.symbol ?? position.assetId).join(', ');
      return setError('Fotografia não criada: faltam cotações compatíveis para ' + names + '. O total não será estimado.');
    }
    setBusy(true);
    try {
      if (fxError) throw new Error(fxError);
      const valuation = calculatePortfolioValuation(ledger.positions, quotes, ledger.cashByCurrency, baseCurrency, fxRates);
      if (!valuation.complete) {
        const missing = [...valuation.missingAssets.map((id) => assets.find((asset) => asset.id === id)?.symbol ?? id), ...valuation.missingCurrencies].join(', ');
        throw new Error(valuation.error ?? 'Fotografia incompleta. Faltam cotações ou câmbios para: ' + missing + '.');
      }
      const dateParts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Recife', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
      const part = (type: string) => dateParts.find((item) => item.type === type)?.value ?? '';
      const referenceDate = part('year') + '-' + part('month') + '-' + part('day');
      const supabase = createSupabaseBrowserClient();
      if (!supabase) throw new Error('Conexão Supabase não configurada neste ambiente.');
      const { data, error: insertError } = await supabase.from('investor_portfolio_snapshots').insert({
        user_id: userId, portfolio_id: activePortfolioId, reference_date: referenceDate,
        invested_capital: valuation.investedCapital,
        market_value: valuation.marketValue, cash_balance: valuation.cashBalance,
        accrued_income: ledger.incomeBase, currency: baseCurrency, valuation_source: ledger.positions.some((position) => quotes[position.assetId]?.status === 'manual') ? 'manual' : 'market_feed',
      }).select('id,portfolio_id,reference_date,invested_capital,market_value,cash_balance,accrued_income,currency,valuation_source').single();
      if (insertError) throw new Error(insertError.message);
      setSnapshots((items) => [data as InvestorSnapshot, ...items].sort((a,b) => b.reference_date.localeCompare(a.reference_date)));
      setNotice('Fotografia patrimonial salva com cotações e câmbio de referência.'); router.refresh();
    } catch (snapshotError) {
      setError(snapshotError instanceof Error ? snapshotError.message : 'Não foi possível salvar a fotografia patrimonial.');
    } finally {
      setBusy(false);
    }
  }

  async function createGoal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setNotice('');
    if (!activePortfolioId) return setError('Selecione uma carteira antes de criar uma meta.');
    const target = Number(goalTarget);
    if (!goalName.trim() || !Number.isFinite(target) || target <= 0) return setError('Informe um nome e um valor-alvo válido para a meta.');
    const supabase = createSupabaseBrowserClient(); if (!supabase) return setError('Conexão Supabase não configurada neste ambiente.');
    setBusy(true);
    const { data, error: insertError } = await supabase.from('investor_goals').insert({
      user_id: userId, portfolio_id: activePortfolioId, name: goalName.trim(), target_amount: target,
      current_amount: 0, currency: baseCurrency, target_date: goalDate || null, status: 'active',
    }).select('id,portfolio_id,name,target_amount,current_amount,currency,target_date,status').single();
    setBusy(false);
    if (insertError) return setError(insertError.message);
    setGoals((items) => [data as InvestorGoal, ...items]);
    setGoalName(''); setGoalTarget(''); setGoalDate('');
    setNotice('Meta financeira criada.'); router.refresh();
  }

  async function updateGoalProgress(goal: InvestorGoal) {
    const current = Number(goalProgressInputs[goal.id] ?? goal.current_amount);
    if (!Number.isFinite(current) || current < 0) return setError('Informe um progresso válido para a meta.');
    const supabase = createSupabaseBrowserClient(); if (!supabase) return setError('Conexão Supabase não configurada neste ambiente.');
    setBusy(true);
    const { data, error: updateError } = await supabase.from('investor_goals')
      .update({ current_amount: current, status: current >= numberValue(goal.target_amount) ? 'completed' : 'active' })
      .eq('user_id', userId).eq('id', goal.id)
      .select('id,name,target_amount,current_amount,currency,target_date,status').single();
    setBusy(false);
    if (updateError) return setError(updateError.message);
    setGoals((items) => items.map((item) => item.id === goal.id ? data as InvestorGoal : item));
    setNotice('Progresso da meta atualizado.'); router.refresh();
  }

  async function createIncomeEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setNotice('');
    if (!activePortfolioId) return setError('Selecione uma carteira antes de cadastrar um provento.');
    const amountValue = Number(incomeAmount);
    if (!Number.isFinite(amountValue) || amountValue < 0) return setError('Informe um valor estimado válido.');
    if (['dividend','jcp','fii_income','interest','amortization'].includes(incomeType) && !incomeAssetId) return setError('Este tipo de rendimento precisa estar vinculado a um ativo.');
    const selectedIncomeAsset = assets.find((item) => item.id === incomeAssetId);
    const currency = selectedIncomeAsset?.currency ?? baseCurrency;
    const supabase = createSupabaseBrowserClient(); if (!supabase) return setError('Conexão Supabase não configurada neste ambiente.');
    setBusy(true);
    const { data, error: insertError } = await supabase.from('investor_income_events').insert({
      user_id: userId, portfolio_id: activePortfolioId, asset_id: incomeAssetId || null,
      income_type: incomeType, estimated_amount: amountValue, currency,
      ex_date: incomeExDate || null, payment_date: incomePaymentDate || null,
      status: 'expected', notes: incomeNotes.trim() || null,
    }).select('id,portfolio_id,asset_id,income_type,estimated_amount,actual_amount,currency,ex_date,payment_date,status,notes').single();
    setBusy(false);
    if (insertError) return setError(insertError.message);
    setIncomeEvents((items) => [...items, data as InvestorIncomeEvent].sort((a,b) => (a.payment_date ?? '9999-12-31').localeCompare(b.payment_date ?? '9999-12-31')));
    setIncomeAmount(''); setIncomeExDate(''); setIncomePaymentDate(''); setIncomeNotes('');
    setNotice('Evento de rendimento adicionado ao calendário.'); router.refresh();
  }

  async function markIncomePaid(item: InvestorIncomeEvent) {
    const actualInput = window.prompt('Informe o valor efetivamente recebido em ' + item.currency + ':', String(numberValue(item.actual_amount ?? item.estimated_amount)));
    if (actualInput === null) return;
    const actual = Number(actualInput);
    const fx = item.currency === baseCurrency ? 1 : Number(window.prompt('Informe a taxa de conversão de ' + item.currency + ' para ' + baseCurrency + ' na data do recebimento:') ?? '');
    if (!Number.isFinite(actual) || actual <= 0 || !Number.isFinite(fx) || fx <= 0) return setError('Recebimento cancelado: informe um valor recebido e uma taxa de câmbio válidos quando as moedas forem diferentes.');
    const supabase = createSupabaseBrowserClient(); if (!supabase) return setError('Conexão Supabase não configurada neste ambiente.');
    setBusy(true);
    const happenedAt = new Date((item.payment_date ?? new Date().toISOString().slice(0,10)) + 'T12:00:00-03:00').toISOString();
    const idempotencyKey = 'income-event:' + item.id;
    const transactionSelect = 'id,portfolio_id,asset_id,transaction_type,quantity,unit_price,gross_amount,fees,taxes,fx_to_base,currency,happened_at,notes,reversal_of';
    let transactionData: InvestorTransaction | null = null;
    const { data: insertedTransaction, error: transactionError } = await supabase.from('investor_transactions').insert({
      user_id: userId, portfolio_id: item.portfolio_id, asset_id: item.asset_id,
      transaction_type: item.income_type, quantity: 0, unit_price: null, gross_amount: actual,
      fees: 0, taxes: 0, currency: item.currency, fx_to_base: fx, happened_at: happenedAt,
      notes: 'Recebimento do evento de rendimento ' + item.id,
      idempotency_key: idempotencyKey,
    }).select(transactionSelect).single();
    if (transactionError && transactionError.code !== '23505') {
      setBusy(false); return setError(transactionError.message);
    }
    if (insertedTransaction) transactionData = insertedTransaction as InvestorTransaction;
    else {
      const { data: existingTransaction } = await supabase.from('investor_transactions')
        .select(transactionSelect).eq('user_id', userId).eq('idempotency_key', idempotencyKey).maybeSingle();
      if (existingTransaction) transactionData = existingTransaction as InvestorTransaction;
    }
    if (transactionData) setTransactions((items) => items.some((entry) => entry.id === transactionData?.id) ? items : [transactionData as InvestorTransaction, ...items]);
    const { data, error: updateError } = await supabase.from('investor_income_events')
      .update({ status: 'paid', actual_amount: actual })
      .eq('user_id', userId).eq('id', item.id)
      .select('id,portfolio_id,asset_id,income_type,estimated_amount,actual_amount,currency,ex_date,payment_date,status,notes').single();
    setBusy(false);
    if (updateError) return setError(updateError.message);
    setIncomeEvents((items) => items.map((entry) => entry.id === item.id ? data as InvestorIncomeEvent : entry));
    setNotice('Recebimento confirmado e lançado no livro patrimonial.'); router.refresh();
  }

  async function signOut() {
    const supabase = createSupabaseBrowserClient(); if (!supabase) return;
    await supabase.auth.signOut(); router.replace('/login'); router.refresh();
  }

  return (
    <main className="content krypton-investor-compact">
      <section className="page-heading">
        <div><span className="eyebrow">KRYPTON INVESTOR · AMBIENTE PRIVADO</span><h1>Gestão patrimonial</h1><p>Conta: {email || 'usuário autenticado'} · Registros privados vinculados à sua conta.</p></div>
        <button type="button" className="text-button" onClick={signOut}>Sair da conta</button>
      </section>

      {loadError && <div className="notice" role="alert"><div><strong>Não foi possível carregar todos os dados</strong><p>{loadError}</p></div></div>}
      {error && <div className="notice" role="alert"><div><strong>Operação não concluída</strong><p>{error}</p></div></div>}
      {notice && <div className="notice" role="status"><div><strong>{notice}</strong></div></div>}

      <section className="section-block">
        <div className="section-heading"><div><span className="eyebrow">VISÃO DA CARTEIRA</span><h2>Resumo patrimonial</h2></div>
          {portfolios.length > 0 && <div className="section-actions"><label>Carteira<select value={activePortfolioId} onChange={(event) => setActivePortfolioId(event.target.value)}>{portfolios.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><button type="button" className="text-button" onClick={() => void archivePortfolio()} disabled={busy}>Arquivar carteira</button></div>}
        </div>
        <div className="portfolio-summary ki-summary">
          <article><span>Patrimônio atual</span><strong>{currentMarketValue === null ? '—' : money(currentMarketValue, baseCurrency)}</strong><small>{currentMarketValue === null ? 'Aguardando cotações/câmbio completos' : 'Valor de mercado + caixa'}</small></article>
          <article><span>Capital investido</span><strong>{money(investedCapital, baseCurrency)}</strong><small>Custo das posições abertas</small></article>
          <article><span>Resultado acumulado</span><strong className={totalInvestmentResult === null ? '' : totalInvestmentResult >= 0 ? 'positive-value' : 'negative-value'}>{totalInvestmentResult === null ? '—' : money(totalInvestmentResult, baseCurrency)}</strong><small>{totalInvestmentResult === null ? 'Cobertura de cotação incompleta' : 'Realizado, não realizado e proventos'}</small></article>
          <article><span>Rentabilidade</span><strong>{totalReturnPercent === null ? '—' : (totalReturnPercent > 0 ? '+' : '') + totalReturnPercent.toFixed(2) + '%'}</strong><small>Sobre o custo das posições abertas</small></article>
        </div>
        <p className="tool-legal">Cotações e câmbio são identificados por fonte; dados incompletos não são estimados.</p>
      </section>
      <nav className="ki-tabs" aria-label="Navegação da carteira">
        <button type="button" className={activeTab === 'portfolio' ? 'active' : ''} onClick={() => setActiveTab('portfolio')}>Meus ativos <span>{ledger.positions.length}</span></button>
        <button type="button" className={activeTab === 'history' ? 'active' : ''} onClick={() => setActiveTab('history')}>Histórico</button>
        <button type="button" className={activeTab === 'projections' ? 'active' : ''} onClick={() => setActiveTab('projections')}>Projeções</button>
        <button type="button" className={activeTab === 'goals' ? 'active' : ''} onClick={() => setActiveTab('goals')}>Metas</button>
        <button type="button" className={activeTab === 'income' ? 'active' : ''} onClick={() => setActiveTab('income')}>Rendimentos</button>
        <button type="button" className={activeTab === 'allocation' ? 'active' : ''} onClick={() => setActiveTab('allocation')}>Alocação</button>
      </nav>

      {portfolios.length === 0 ? (
        <section className="panel" style={{padding:24}}>
          <div className="tool-title"><BriefcaseBusiness size={20}/><div><span className="eyebrow">PRIMEIRO PASSO</span><h2>Criar sua carteira</h2></div></div>
          <p>Crie uma carteira para começar a registrar ativos e operações. Os dados ficam isolados por usuário no banco.</p>
          <form className="portfolio-form" onSubmit={createPortfolio}><label>Nome da carteira<input required maxLength={80} value={portfolioName} onChange={(event) => setPortfolioName(event.target.value)} placeholder="Ex.: Carteira principal"/></label><button className="primary-tool-button" disabled={busy}><Plus size={15}/> Criar carteira</button></form>
        </section>
      ) : (
        <details className="ki-tools">
          <summary>Gerenciar ativos e movimentações <span>Adicionar ativo · Registrar compra ou venda</span></summary>
          <div className="portfolio-grid">
          <section className="finance-tool-panel">
            <div className="tool-title"><Plus size={18}/><div><span className="eyebrow">CADASTRO</span><h2>Adicionar ativo</h2></div></div>
            <form className="portfolio-form" onSubmit={createAsset}>
              <label>Classe<select value={assetClass} onChange={(event) => setAssetClass(event.target.value)}>{Object.entries(assetLabels).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></label>
              <label>Ticker ou identificador<input required maxLength={32} value={symbol} onChange={(event) => setSymbol(event.target.value)} placeholder="Ex.: ITUB4"/></label>
              <label>Nome do ativo<input required maxLength={160} value={assetName} onChange={(event) => setAssetName(event.target.value)} placeholder="Ex.: Itaú Unibanco PN"/></label>
              <label>Moeda<select value={assetCurrency} onChange={(event) => setAssetCurrency(event.target.value)}><option value="BRL">BRL · Real</option><option value="USD">USD · Dólar</option><option value="EUR">EUR · Euro</option><option value="GBP">GBP · Libra</option><option value="JPY">JPY · Iene</option><option value="CHF">CHF · Franco suíço</option><option value="CAD">CAD · Dólar canadense</option><option value="AUD">AUD · Dólar australiano</option><option value="HKD">HKD · Dólar de Hong Kong</option><option value="CNY">CNY · Yuan</option><option value="TWD">TWD · Dólar taiwanês</option><option value="KRW">KRW · Won sul-coreano</option><option value="MXN">MXN · Peso mexicano</option></select></label>
              <button className="primary-tool-button" disabled={busy}><Plus size={15}/> Salvar ativo</button>
            </form>
          </section>

          <section className="finance-tool-panel">
            <div className="tool-title"><Wallet size={18}/><div><span className="eyebrow">LIVRO DE OPERAÇÕES</span><h2>Registrar movimentação</h2></div></div>
            <form className="portfolio-form" onSubmit={createTransaction}>
              <label>Tipo de operação<select value={operationType} onChange={(event) => setOperationType(event.target.value)}>{Object.entries(transactionLabels).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></label>
              <label>Ativo {requiredAssetTypes.has(operationType) ? '(obrigatório)' : '(opcional)'}<select value={assetId} onChange={(event) => { const nextId = event.target.value; setAssetId(nextId); const nextAsset = assets.find((item) => item.id === nextId); setFxToBase(!nextAsset || nextAsset.currency === baseCurrency ? '1' : ''); }}><option value="">Selecione um ativo</option>{assets.map((item) => <option key={item.id} value={item.id}>{item.symbol} · {item.name}</option>)}</select></label>
              {quantityBasedTypes.has(operationType) ? <><label>{operationType === 'split' ? 'Fator do desdobramento (ex.: 2 para 2:1)' : operationType === 'bonus' ? 'Quantidade bonificada' : 'Quantidade'}<input required type="number" min="0.00000001" step="any" value={quantity} onChange={(event) => setQuantity(event.target.value)}/></label>{['buy','sell','subscription','redemption'].includes(operationType) && <label>Preço unitário<input required type="number" min="0" step="any" value={unitPrice} onChange={(event) => setUnitPrice(event.target.value)}/></label>}</> : <label>Valor bruto ({operationCurrency})<input required type="number" min="0.01" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)}/></label>}
              {requiredAssetTypes.has(operationType) && selectedAsset && selectedAsset.currency !== baseCurrency && <label>Câmbio de referência na data da operação · {selectedAsset.currency} → {baseCurrency}<input required type="number" min="0.00000001" step="any" value={fxToBase} onChange={(event) => setFxToBase(event.target.value)} placeholder="Ex.: 5,20"/></label>}
              <label>Taxas ({operationCurrency})<input type="number" min="0" step="0.01" value={fees} onChange={(event) => setFees(event.target.value)}/></label>
              <label>Data e hora<input type="datetime-local" required value={operationDate} onChange={(event) => setOperationDate(event.target.value)}/></label>
              <label>Observação (opcional)<input maxLength={2000} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Detalhes da operação"/></label>
              <button className="primary-tool-button" disabled={busy}><Plus size={15}/> Registrar no livro</button>
            </form>
          </section>
          </div>
        </details>
      )}

      <section className="section-block" hidden={activeTab !== 'portfolio'}>
        <div className="section-heading"><div><span className="eyebrow">POSIÇÕES CONSOLIDADAS</span><h2>Quantidade, custo e mercado</h2><small>{quotesCheckedAt ? 'Cotações consultadas em ' + quotesCheckedAt : 'Cotações sob consulta'}</small></div><div className="section-actions"><button id="investor-transaction-trigger" type="button" className="text-button" onClick={() => { const tools = document.querySelector<HTMLDetailsElement>('.ki-tools'); if (tools) { tools.open = true; tools.scrollIntoView({behavior:'smooth'}); } }}>Gerenciar operações</button><input id="investor-backup-file" type="file" accept="application/json,.json" style={{display:"none"}} onChange={importPortfolioBackup}/><button type="button" className="text-button" onClick={() => document.getElementById("investor-backup-file")?.click()} disabled={busy}>Importar backup JSON</button><button type="button" className="text-button" onClick={exportPortfolioBackup} disabled={busy}>Exportar backup JSON</button><button type="button" className="text-button" onClick={() => setQuoteRefresh((value) => value + 1)} disabled={quotesLoading}>{quotesLoading ? 'Atualizando…' : 'Atualizar cotações'}</button><button type="button" className="secondary-tool-button" onClick={() => void createPortfolioSnapshot()} disabled={busy || quotesLoading || (ledger.positions.length === 0 && !Object.values(ledger.cashByCurrency).some((value) => Math.abs(value) > 0.00000001))}>Salvar fotografia</button></div></div>
        {quotesError && <div className="notice" role="status"><div><strong>Algumas cotações não foram atualizadas</strong><p>{quotesError}</p></div></div>}
        {ledger.positions.length === 0 ? <div className="tool-empty"><BriefcaseBusiness size={22}/><strong>Sem posições calculáveis</strong><span>Registre compras, subscrições ou bonificações para consolidar seus ativos.</span></div> : <div className="panel"><div className="portfolio-holdings ki-carousel">{ledger.positions.map((position) => {
          const asset = assets.find((entry) => entry.id === position.assetId);
          return <article className="holding-row" key={position.assetId}>
            <div className="holding-top ki-asset-click" role="button" tabIndex={0} onClick={() => setSelectedAssetId(position.assetId)} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') setSelectedAssetId(position.assetId); }}><div><strong>{asset?.symbol ?? 'Ativo'}</strong><span>{asset?.name ?? position.assetId}</span></div><strong>{position.quantity.toLocaleString('pt-BR', { maximumFractionDigits: 8 })} unidades</strong></div>
            <div className="holding-metrics"><span>Custo médio <b>{money(position.averageCost, position.currency)}</b></span><span>Custo acumulado <b>{money(position.costBasis, position.currency)}</b></span><span>Resultado realizado <b className={position.realizedPnl >= 0 ? 'positive-value' : ''}>{money(position.realizedPnl, position.currency)}</b></span><span>Proventos líquidos <b>{money(position.income, position.currency)}</b></span>
              {quotes[position.assetId] && quotes[position.assetId].currency === position.currency ? <><span>Preço de referência <b>{money(quotes[position.assetId].price, position.currency)}</b></span><span>Valor de mercado estimado <b>{money(position.quantity * quotes[position.assetId].price, position.currency)}</b></span><span>Resultado não realizado <b className={position.quantity * quotes[position.assetId].price - position.costBasis >= 0 ? 'positive-value' : ''}>{money(position.quantity * quotes[position.assetId].price - position.costBasis, position.currency)}</b></span><span>Fonte <b>{quotes[position.assetId].source} · {quotes[position.assetId].status === 'delayed' ? 'atrasada' : quotes[position.assetId].status === 'indicative' ? 'indicativa' : quotes[position.assetId].status === 'manual' ? 'manual' : 'fechamento'}</b></span></> : <span>Preço de mercado <b>{quotes[position.assetId] ? 'Moeda da cotação diferente da moeda do ativo' : 'Indisponível para esta classe ou ticker'}</b></span>}
            </div>
            {asset && (!quotes[position.assetId] || quotes[position.assetId].status === 'manual') && <form className="portfolio-form manual-price-form" onSubmit={(event) => { event.preventDefault(); void saveManualPrice(asset); }}>
              <label>Preço de referência manual ({asset.currency})<input required type="number" min="0.00000001" step="any" value={manualPriceInputs[asset.id] ?? String(asset.metadata?.manualPrice ?? '')} onChange={(event) => setManualPriceInputs((items) => ({...items, [asset.id]: event.target.value}))} placeholder="Informe o valor atual"/></label>
              <button type="submit" className="secondary-tool-button" disabled={busy}>Salvar preço manual</button>
            </form>}
          </article>;
        })}</div></div>}
        {ledger.warnings.length > 0 && <div className="notice" role="status"><div><strong>Revisão necessária no livro</strong><ul>{ledger.warnings.slice(0,5).map((warning, index) => <li key={index}>{warning}</li>)}</ul></div></div>}
        <p className="tool-legal">O custo médio usa média ponderada móvel e os valores são apurados na moeda de cada ativo. Desdobramentos usam fator multiplicador; bonificações adicionam quantidade sem custo adicional. Confira eventos corporativos e lançamentos antes de usar os números para fins fiscais.</p>
      </section>

      <section className="section-block ki-projections" hidden={activeTab !== 'projections'}>
        <div className="section-heading"><div><span className="eyebrow">EXPECTATIVAS MACROECONÔMICAS</span><h2>Projeção patrimonial</h2><small>Referência: Banco Central · Boletim Focus</small></div>
          <label>Horizonte<select value={projectionHorizon} onChange={(event) => setProjectionHorizon(event.target.value)}><option value="0.5">6 meses</option><option value="1">1 ano</option><option value="2">2 anos</option><option value="5">5 anos</option></select></label>
        </div>
        {focusStatus === 'loading' && <div className="tool-empty">Consultando expectativas públicas do Banco Central…</div>}
        {focusStatus === 'unavailable' && <div className="notice" role="status"><div><strong>Expectativas econômicas indisponíveis</strong><p>{focusMessage}. Não serão exibidos valores inventados.</p></div></div>}
        {focusStatus === 'ready' && <>
          <div className="portfolio-summary">
            <article><span>Selic Focus média</span><strong>{focusSelic === null ? '—' : focusSelic.toFixed(2) + '%'}</strong><small>Mediana do mercado</small></article>
            <article><span>IPCA Focus médio</span><strong>{focusIpca === null ? '—' : focusIpca.toFixed(2) + '%'}</strong><small>Inflação esperada</small></article>
            <article><span>Valor de referência</span><strong>{currentMarketValue === null ? '—' : money(currentMarketValue,baseCurrency)}</strong><small>Patrimônio de mercado atual</small></article>
          </div>
          {currentMarketValue === null ? <div className="tool-empty">A projeção depende de cotações e câmbio completos para todas as posições.</div> : projectionScenarios.length === 0 ? <div className="tool-empty">Não há dados Focus suficientes para este horizonte.</div> : <div className="ki-projection-grid">
            {projectionScenarios.map((scenario) => <article className="ki-projection-card" key={scenario.label}>
              <span>{scenario.label}</span><strong>{money(scenario.nominal,baseCurrency)}</strong><small>{scenario.rate.toFixed(2)}% a.a. de referência</small>
              <div><span>Variação nominal</span><b>{money(scenario.gain,baseCurrency)}</b></div>
              <div><span>Valor real estimado</span><b>{scenario.real === null ? '—' : money(scenario.real,baseCurrency)}</b></div>
            </article>)}
          </div>}
          <p className="tool-legal">Sensibilidade ilustrativa baseada na mediana anual da Selic Focus, com bandas de ±2,5 pontos percentuais; IPCA Focus desconta a inflação estimada. Não é previsão específica de ações, FIIs, fundos ou criptoativos, nem promessa de retorno. Não considera aportes, tributos, taxas ou volatilidade.</p>
          <a className="ki-source-link" href="https://www.bcb.gov.br/publicacoes/focus" target="_blank" rel="noreferrer">Consultar fonte oficial: Banco Central do Brasil · Boletim Focus ↗</a>
        </>}
      </section>

      <section className="section-block" hidden={activeTab !== 'goals'}>
        <div className="section-heading"><div><span className="eyebrow">PLANEJAMENTO</span><h2>Metas financeiras</h2></div></div>
        <div className="portfolio-grid">
          <section className="finance-tool-panel">
            <div className="tool-title"><BriefcaseBusiness size={18}/><div><span className="eyebrow">OBJETIVOS</span><h3>Criar meta</h3></div></div>
            <form className="portfolio-form" onSubmit={createGoal}>
              <label>Nome da meta<input required maxLength={120} value={goalName} onChange={(event) => setGoalName(event.target.value)} placeholder="Ex.: Reserva de emergência"/></label>
              <label>Valor-alvo ({baseCurrency})<input required type="number" min="0.01" step="0.01" value={goalTarget} onChange={(event) => setGoalTarget(event.target.value)}/></label>
              <label>Data desejada<input type="date" value={goalDate} onChange={(event) => setGoalDate(event.target.value)}/></label>
              <button className="primary-tool-button" disabled={busy}><Plus size={15}/> Criar meta</button>
            </form>
          </section>
          <section className="finance-tool-panel">
            <div className="tool-title"><Wallet size={18}/><div><span className="eyebrow">ACOMPANHAMENTO</span><h3>Progresso das metas</h3></div></div>
            {goals.length === 0 ? <div className="tool-empty"><span>Nenhuma meta cadastrada.</span></div> : <div className="portfolio-holdings">{goals.filter((goal) => !goal.portfolio_id || goal.portfolio_id === activePortfolioId).map((goal) => {
              const target = numberValue(goal.target_amount); const current = numberValue(goal.current_amount);
              const percent = target > 0 ? Math.min(100, Math.max(0, current / target * 100)) : 0;
              return <article className="holding-row" key={goal.id}>
                <div className="holding-top"><div><strong>{goal.name}</strong><span>{goal.target_date ? 'Prazo: ' + new Date(goal.target_date + 'T12:00:00').toLocaleDateString('pt-BR') : 'Sem prazo definido'}</span></div><strong>{percent.toFixed(1)}%</strong></div>
                <div className="holding-metrics"><span>Acumulado <b>{money(current, goal.currency)}</b></span><span>Objetivo <b>{money(target, goal.currency)}</b></span><span>Status <b>{goal.status === 'completed' ? 'Concluída' : goal.status === 'paused' ? 'Pausada' : 'Em andamento'}</b></span></div>
                <div className="portfolio-goal-track" role="progressbar" aria-valuenow={Math.round(percent)} aria-valuemin={0} aria-valuemax={100}><span style={{width: percent + '%'}}/></div>
                <form className="portfolio-form" onSubmit={(event) => { event.preventDefault(); void updateGoalProgress(goal); }}>
                  <label>Atualizar valor acumulado<input type="number" min="0" step="0.01" value={goalProgressInputs[goal.id] ?? String(current)} onChange={(event) => setGoalProgressInputs((items) => ({...items, [goal.id]: event.target.value}))}/></label>
                  <button className="secondary-tool-button" disabled={busy}>Salvar progresso</button>
                </form>
              </article>;
            })}</div>}
          </section>
        </div>
      </section>

      <section className="section-block" hidden={activeTab !== 'income'}>
        <div className="section-heading"><div><span className="eyebrow">RENDA PASSIVA</span><h2>Calendário de rendimentos</h2></div></div>
        <div className="portfolio-grid">
          <section className="finance-tool-panel">
            <div className="tool-title"><Plus size={18}/><div><span className="eyebrow">AGENDA</span><h3>Adicionar evento</h3></div></div>
            <form className="portfolio-form" onSubmit={createIncomeEvent}>
              <label>Tipo<select value={incomeType} onChange={(event) => setIncomeType(event.target.value)}><option value="dividend">Dividendos</option><option value="jcp">JCP</option><option value="fii_income">Rendimento de FII</option><option value="interest">Juros</option><option value="amortization">Amortização</option><option value="other">Outro</option></select></label>
              <label>Ativo (opcional)<select value={incomeAssetId} onChange={(event) => setIncomeAssetId(event.target.value)}><option value="">Sem ativo vinculado</option>{assets.map((item) => <option key={item.id} value={item.id}>{item.symbol} · {item.name}</option>)}</select></label>
              <label>Valor estimado<input required type="number" min="0" step="0.01" value={incomeAmount} onChange={(event) => setIncomeAmount(event.target.value)}/></label>
              <label>Data-com / ex-date<input type="date" value={incomeExDate} onChange={(event) => setIncomeExDate(event.target.value)}/></label>
              <label>Data prevista de pagamento<input type="date" value={incomePaymentDate} onChange={(event) => setIncomePaymentDate(event.target.value)}/></label>
              <label>Observação<input maxLength={1000} value={incomeNotes} onChange={(event) => setIncomeNotes(event.target.value)}/></label>
              <button className="primary-tool-button" disabled={busy}><Plus size={15}/> Salvar evento</button>
            </form>
          </section>
          <section className="finance-tool-panel">
            <div className="tool-title"><ArrowDownLeft size={18}/><div><span className="eyebrow">PRÓXIMOS E RECENTES</span><h3>Eventos registrados</h3></div></div>
            {incomeEvents.filter((item) => item.portfolio_id === activePortfolioId).length === 0 ? <div className="tool-empty"><span>Nenhum rendimento agendado.</span></div> : <div className="portfolio-holdings">{incomeEvents.filter((item) => item.portfolio_id === activePortfolioId).map((item) => {
              const asset = assets.find((entry) => entry.id === item.asset_id);
              return <article className="holding-row" key={item.id}>
                <div className="holding-top"><div><strong>{transactionLabels[item.income_type] ?? item.income_type} · {asset?.symbol ?? 'Carteira'}</strong><span>{item.payment_date ? 'Pagamento: ' + new Date(item.payment_date + 'T12:00:00').toLocaleDateString('pt-BR') : 'Data de pagamento não informada'}</span></div><strong>{money(numberValue(item.actual_amount ?? item.estimated_amount), item.currency)}</strong></div>
                <div className="holding-metrics"><span>Ex-date <b>{item.ex_date ? new Date(item.ex_date + 'T12:00:00').toLocaleDateString('pt-BR') : '—'}</b></span><span>Status <b>{item.status === 'paid' ? 'Pago' : item.status === 'confirmed' ? 'Confirmado' : item.status === 'cancelled' ? 'Cancelado' : 'Previsto'}</b></span></div>
                {item.status !== 'paid' && item.status !== 'cancelled' && <button type="button" className="secondary-tool-button" disabled={busy} onClick={() => void markIncomePaid(item)}>Confirmar recebimento e lançar no livro</button>}
                {item.notes && <small className="holding-timestamp">{item.notes}</small>}
              </article>;
            })}</div>}
          </section>
        </div>
        <p className="tool-legal">Os eventos são cadastrados manualmente nesta versão. Ao confirmar o recebimento, o sistema cria uma operação idempotente no livro e atualiza o evento; para moeda estrangeira, informe a taxa de conversão da data do pagamento.</p>
      </section>

      <section className="section-block" hidden={activeTab !== 'allocation'}>
        <div className="section-heading"><div><span className="eyebrow">DIVERSIFICAÇÃO</span><h2>Alocação e concentração</h2></div></div>
        {!allocation.complete ? <div className="tool-empty"><strong>Alocação ainda incompleta</strong><span>{fxError || (allocation.missingAssets.length ? 'Faltam cotações ou preços manuais para: ' + allocation.missingAssets.map((id) => assets.find((asset) => asset.id === id)?.symbol ?? id).join(', ') : allocation.missingCurrencies.length ? 'Falta câmbio para: ' + allocation.missingCurrencies.join(', ') : 'A carteira ainda não tem valor de mercado positivo calculável.')}</span></div> : <div className="finance-tool-panel">
          <div className="portfolio-summary">
            <article><span>Patrimônio de referência</span><strong>{money(allocation.totalMarketValue, baseCurrency)}</strong><small>Inclui caixa líquido</small></article>
            <article><span>Maior classe</span><strong>{allocation.largestClass?.percent.toFixed(1) ?? '—'}%</strong><small>{allocation.largestClass?.label ?? 'Sem posições'}</small></article>
            <article><span>Maior ativo</span><strong>{allocation.largestAsset?.percent.toFixed(1) ?? '—'}%</strong><small>{allocation.largestAsset?.symbol ?? 'Sem posições'}</small></article>
          </div>
          <div className="allocation-groups">{allocation.groups.map((group) => <article className="allocation-row" key={group.key}>
            <div className="allocation-row-head"><strong>{group.label}</strong><span>{money(group.value, baseCurrency)}</span><b>{group.percent.toFixed(1)}%</b></div>
            <div className="portfolio-goal-track" aria-hidden="true"><span style={{width: Math.max(0, Math.min(100, group.percent)) + '%'}}/></div>
          </article>)}</div>
          <p className="tool-legal">Percentuais calculados sobre cotações/preços manuais e câmbio de referência. Não representam recomendação de alocação nem avaliação de risco completa.</p>
        </div>}
      </section>

      <section className="section-block" hidden={activeTab !== 'history'}>
        <div className="section-heading"><div><span className="eyebrow">EVOLUÇÃO PATRIMONIAL</span><h2>Fotografias da carteira</h2></div></div>
        {performance.periods.length > 0 && <div className="finance-tool-panel performance-summary">
          <div className="portfolio-summary">
            <article><span>Resultado no período</span><strong className={performance.totalProfitLoss === null ? '' : performance.totalProfitLoss >= 0 ? 'positive-value' : 'negative-value'}>{performance.totalProfitLoss === null ? '—' : money(performance.totalProfitLoss, baseCurrency)}</strong><small>Após fluxos externos</small></article>
            <article><span>Retorno acumulado</span><strong>{performance.cumulativeReturnPercent === null ? '—' : (performance.cumulativeReturnPercent > 0 ? '+' : '') + performance.cumulativeReturnPercent.toFixed(2) + '%'}</strong><small>{performance.validPeriods} intervalo(s) calculado(s)</small></article>
            <article><span>Fluxo externo líquido</span><strong>{money(performance.totalExternalFlows, baseCurrency)}</strong><small>Aportes menos retiradas</small></article>
          </div>
          <p className="tool-legal">Retorno por Modified Dietz entre fotografias: aportes e retiradas são ponderados pelo tempo; compras, vendas e rendimentos não são tratados como novos aportes. O primeiro registro é a linha de base e não gera retorno isoladamente.</p>
          <div className="portfolio-holdings">{performance.periods.slice().reverse().map((period) => <article className="holding-row" key={period.startDate + period.endDate}>
            <div className="holding-top"><div><strong>{new Date(period.startDate + 'T12:00:00').toLocaleDateString('pt-BR')} → {new Date(period.endDate + 'T12:00:00').toLocaleDateString('pt-BR')}</strong><span>{period.flowCount} fluxo(s) externo(s) · aportes líquidos {money(period.netExternalFlow, baseCurrency)}</span></div><strong className={period.profitLoss >= 0 ? 'positive-value' : 'negative-value'}>{period.returnPercent === null ? '—' : (period.returnPercent > 0 ? '+' : '') + period.returnPercent.toFixed(2) + '%'}</strong></div>
            <div className="holding-metrics"><span>Variação ajustada <b>{money(period.profitLoss, baseCurrency)}</b></span><span>Patrimônio inicial <b>{money(period.startValue, baseCurrency)}</b></span><span>Patrimônio final <b>{money(period.endValue, baseCurrency)}</b></span></div>
          </article>)}</div>
        </div>}

        {snapshots.filter((item) => item.portfolio_id === activePortfolioId).length === 0 ? <div className="tool-empty"><span>Nenhuma fotografia salva. Atualize as cotações e salve uma fotografia para iniciar o histórico.</span></div> : <div className="panel"><div className="portfolio-holdings">{snapshots.filter((item) => item.portfolio_id === activePortfolioId).map((item) => <article className="holding-row" key={item.id}>
          <div className="holding-top"><div><strong>{new Date(item.reference_date + 'T12:00:00').toLocaleDateString('pt-BR')}</strong><span>{item.valuation_source === 'market_feed' ? 'Cotações de mercado + câmbio de referência' : item.valuation_source === 'manual' ? 'Inclui preços informados manualmente' : item.valuation_source}</span></div><strong>{money(numberValue(item.market_value), item.currency)}</strong></div>
          <div className="holding-metrics"><span>Custo das posições <b>{money(numberValue(item.invested_capital), item.currency)}</b></span><span>Caixa pelo livro <b>{money(numberValue(item.cash_balance), item.currency)}</b></span><span>Rendimentos acumulados <b>{money(numberValue(item.accrued_income), item.currency)}</b></span></div>
        </article>)}</div></div>}
        <p className="tool-legal">As fotografias são gravadas sob demanda, não automaticamente. O valor de mercado inclui posições cotadas e saldo de caixa calculado pelo livro; ativos sem cotação compatível impedem o registro. Câmbio estrangeiro usa taxa de referência Frankfurter, não preço executável. Ativos sem feed compatível podem receber preço manual; fotografias com algum preço manual ficam identificadas como manuais.</p>
      </section>

      <section className="section-block" hidden={activeTab !== 'history'}>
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

      {detailAsset && selectedPosition && (
        <div className="ki-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedAssetId(null); }}>
          <section className="ki-modal" role="dialog" aria-modal="true" aria-labelledby="ki-asset-detail-title">
            <div className="ki-modal-heading"><div><span className="eyebrow">{assetLabels[detailAsset.asset_class] ?? 'ATIVO'}</span><h2 id="ki-asset-detail-title">{detailAsset.symbol}</h2><p>{detailAsset.name}</p></div><button type="button" className="ki-close" onClick={() => setSelectedAssetId(null)} aria-label="Fechar">×</button></div>
            <div className="ki-detail-grid">
              <article><span>Quantidade</span><strong>{selectedPosition.quantity.toLocaleString('pt-BR',{maximumFractionDigits:8})}</strong></article>
              <article><span>Preço médio</span><strong>{money(selectedPosition.averageCost,selectedPosition.currency)}</strong></article>
              <article><span>Cotação atual</span><strong>{selectedQuote && selectedQuote.currency === selectedPosition.currency ? money(selectedQuote.price,selectedPosition.currency) : 'Indisponível'}</strong></article>
              <article><span>Valor da posição</span><strong>{selectedQuote && selectedQuote.currency === selectedPosition.currency ? money(selectedPosition.quantity*selectedQuote.price,selectedPosition.currency) : '—'}</strong></article>
            </div>
            <div className="ki-history-list"><h3>Histórico de movimentações</h3>
              {visibleTransactions.filter((item)=>item.asset_id===detailAsset.id).length===0 ? <p className="tool-legal">Nenhuma movimentação vinculada.</p> : visibleTransactions.filter((item)=>item.asset_id===detailAsset.id).slice(0,25).map((item)=><article className="ki-history-row" key={item.id}><div><strong>{transactionLabels[item.transaction_type]??item.transaction_type}</strong><small>{new Date(item.happened_at).toLocaleString('pt-BR')} · {numberValue(item.quantity).toLocaleString('pt-BR')} unidades</small></div><strong>{money(numberValue(item.gross_amount),item.currency)}</strong></article>)}
            </div>
            {(!selectedQuote || selectedQuote.status === 'manual') && <form className="portfolio-form manual-price-form" onSubmit={(event)=>{event.preventDefault();void saveManualPrice(detailAsset);}}><label>Preço manual ({detailAsset.currency})<input required type="number" min="0.00000001" step="any" value={manualPriceInputs[detailAsset.id]??String(detailAsset.metadata?.manualPrice??'')} onChange={(event)=>setManualPriceInputs((items)=>({...items,[detailAsset.id]:event.target.value}))}/></label><button type="submit" className="secondary-tool-button" disabled={busy}>Salvar cotação</button></form>}
            <div className="ki-modal-actions"><button type="button" className="primary-tool-button" onClick={()=>{setSelectedAssetId(null);setAssetId(detailAsset.id);setOperationType('buy');document.getElementById('investor-transaction-trigger')?.click();}}>Registrar compra</button><button type="button" className="secondary-tool-button" onClick={()=>{setSelectedAssetId(null);setAssetId(detailAsset.id);setOperationType('sell');document.getElementById('investor-transaction-trigger')?.click();}}>Registrar venda</button></div>
            <p className="tool-legal">Fonte da cotação: {selectedQuote?.source ?? 'não disponível'} · {selectedQuote?.asOf ?? 'data não informada'}.</p>
          </section>
        </div>
      )}

      <div className="tool-legal"><ArrowDownLeft size={13}/> Operações são adicionadas ao livro e não podem ser apagadas ou editadas diretamente. Correções serão registradas por estorno vinculado, preservando a trilha de auditoria. <ArrowUpRight size={13}/> O Krypton não executa ordens nem movimenta dinheiro.</div>
    </main>
  );
}
