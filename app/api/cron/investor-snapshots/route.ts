import { createClient } from '@supabase/supabase-js';
import { timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { calculateInvestorLedger } from '@/lib/investor/ledger';
import { calculatePortfolioValuation } from '@/lib/investor/valuation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

type PortfolioRow = { id: string; user_id: string; base_currency: string };
type AssetRow = { id: string; asset_class: string; symbol: string; currency: string; metadata: Record<string, unknown> | null };
type QuoteRow = { symbol: string; price: number; currency: string; source: string; status: string };
type FxRow = { base: string; quote: string; rate: number };

function isAuthorized(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const supplied = request.headers.get('authorization') ?? '';
  if (!secret || !supplied.startsWith('Bearer ')) return false;
  const actual = Buffer.from(supplied.slice(7));
  const expected = Buffer.from(secret);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

function recifeDate() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Recife', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const value = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  return value('year') + '-' + value('month') + '-' + value('day');
}

async function fetchAll<T>(queryFactory: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>) {
  const rows: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await queryFactory(from, from + 999);
    if (error) throw new Error(error.message);
    const page = data ?? [];
    rows.push(...page);
    if (page.length < 1000) return rows;
  }
}

export async function GET(request: NextRequest) {
  if (!process.env.CRON_SECRET) {
    return NextResponse.json({ status: 'not_configured', message: 'CRON_SECRET não configurado.' }, { status: 503 });
  }
  if (!isAuthorized(request)) {
    return NextResponse.json({ status: 'unauthorized' }, { status: 401 });
  }

  const supabaseUrl = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    return NextResponse.json({ status: 'not_configured', message: 'Credenciais server-side do Supabase ausentes.' }, { status: 503 });
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const referenceDate = recifeDate();
  const origin = request.nextUrl.origin;
  const summary = { date: referenceDate, portfoliosChecked: 0, snapshotsCreated: 0, skippedIncomplete: 0, errors: 0 };

  try {
    const portfolios = await fetchAll<PortfolioRow>((from, to) => supabase
      .from('investor_portfolios')
      .select('id,user_id,base_currency')
      .is('archived_at', null)
      .order('created_at', { ascending: true })
      .range(from, to));

    for (const portfolio of portfolios) {
      summary.portfoliosChecked += 1;
      try {
        const [assets, transactions] = await Promise.all([
          fetchAll<AssetRow>((from, to) => supabase
            .from('investor_assets')
            .select('id,asset_class,symbol,currency,metadata')
            .eq('user_id', portfolio.user_id)
            .order('symbol')
            .range(from, to)),
          fetchAll((from, to) => supabase
            .from('investor_transactions')
            .select('id,asset_id,transaction_type,quantity,unit_price,gross_amount,fees,taxes,fx_to_base,currency,happened_at,reversal_of')
            .eq('user_id', portfolio.user_id)
            .eq('portfolio_id', portfolio.id)
            .order('happened_at', { ascending: true })
            .order('id', { ascending: true })
            .range(from, to)),
        ]);

        const ledger = calculateInvestorLedger(transactions, portfolio.base_currency);
        const assetById = new Map(assets.map((asset) => [asset.id, asset]));
        const quotesByAssetId: Record<string, { price: number; currency: string } | undefined> = {};
        let hasManualPrice = false;
        const groups = new Map<string, AssetRow[]>();

        for (const position of ledger.positions) {
          const asset = assetById.get(position.assetId);
          if (!asset) continue;
          if (['equity', 'fii', 'crypto'].includes(asset.asset_class)) {
            const group = groups.get(asset.asset_class) ?? [];
            group.push(asset);
            groups.set(asset.asset_class, group);
          }
          const manualPrice = Number(asset.metadata?.manualPrice);
          if (Number.isFinite(manualPrice) && manualPrice > 0) {
            quotesByAssetId[asset.id] = { price: manualPrice, currency: asset.currency };
          }
        }

        for (const [assetClass, group] of groups) {
          for (let index = 0; index < group.length; index += 10) {
            const batch = group.slice(index, index + 10);
            const url = new URL('/api/market-data/quotes', origin);
            url.searchParams.set('class', assetClass);
            url.searchParams.set('symbols', batch.map((asset) => asset.symbol).join(','));
            const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(12000) });
            if (!response.ok) continue;
            const payload = await response.json() as { results?: QuoteRow[] };
            for (const quote of payload.results ?? []) {
              const asset = batch.find((item) => item.symbol === quote.symbol);
              if (asset && Number.isFinite(quote.price) && quote.price >= 0) {
                quotesByAssetId[asset.id] = { price: quote.price, currency: quote.currency };
              }
            }
          }
        }

        for (const position of ledger.positions) {
          const asset = assetById.get(position.assetId);
          const quote = quotesByAssetId[position.assetId];
          if (!quote && asset) {
            const manualPrice = Number(asset.metadata?.manualPrice);
            if (Number.isFinite(manualPrice) && manualPrice > 0) {
              quotesByAssetId[position.assetId] = { price: manualPrice, currency: asset.currency };
            }
          }
        }
        hasManualPrice = ledger.positions.some((position) => {
          const asset = assetById.get(position.assetId);
          return Boolean(asset && Number.isFinite(Number(asset.metadata?.manualPrice)) && Number(asset.metadata?.manualPrice) > 0
            && quotesByAssetId[position.assetId]?.price === Number(asset.metadata?.manualPrice));
        });

        const currencies = [...new Set([
          ...ledger.positions.map((position) => position.currency),
          ...Object.keys(ledger.cashByCurrency),
        ])].filter((currency) => currency !== portfolio.base_currency);
        const fxRates: Record<string, number> = { [portfolio.base_currency]: 1 };
        for (const currency of currencies) {
          const url = new URL('/api/market-data/fx', origin);
          url.searchParams.set('base', currency);
          url.searchParams.set('quotes', portfolio.base_currency);
          const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(12000) });
          if (!response.ok) continue;
          const payload = await response.json() as { results?: FxRow[] };
          const rate = payload.results?.find((item) => item.base === currency && item.quote === portfolio.base_currency)?.rate;
          if (Number.isFinite(rate) && Number(rate) > 0) fxRates[currency] = Number(rate);
        }

        const hasCash = Object.values(ledger.cashByCurrency).some((value) => Math.abs(value) > 0.00000001);
        if (!ledger.positions.length && !hasCash) {
          summary.skippedIncomplete += 1;
          continue;
        }

        const valuation = calculatePortfolioValuation(
          ledger.positions, quotesByAssetId, ledger.cashByCurrency, portfolio.base_currency, fxRates,
        );
        if (!valuation.complete) {
          summary.skippedIncomplete += 1;
          continue;
        }

        const { data, error } = await supabase
          .from('investor_portfolio_snapshots')
          .upsert({
            user_id: portfolio.user_id,
            portfolio_id: portfolio.id,
            reference_date: referenceDate,
            invested_capital: valuation.investedCapital,
            market_value: valuation.marketValue,
            cash_balance: valuation.cashBalance,
            accrued_income: ledger.incomeBase,
            currency: portfolio.base_currency,
            valuation_source: hasManualPrice ? 'manual' : 'market_feed',
          }, { onConflict: 'portfolio_id,reference_date', ignoreDuplicates: true })
          .select('id');

        if (error) throw new Error(error.message);
        if (data?.length) summary.snapshotsCreated += 1;
      } catch {
        summary.errors += 1;
      }
    }

    return NextResponse.json({ status: 'ok', ...summary });
  } catch {
    return NextResponse.json({ status: 'failed', ...summary }, { status: 500 });
  }
}
