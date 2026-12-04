import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { InvestorWorkspace, type InvestorAsset, type InvestorPortfolio, type InvestorTransaction, type InvestorGoal, type InvestorIncomeEvent, type InvestorSnapshot } from '@/components/investor/investor-workspace';

export default async function InvestorPage() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return <main className="content"><section className="page-heading"><div><span className="eyebrow">KRYPTON INVESTOR</span><h1>Carteira privada</h1><p>O ambiente de autenticação ainda não está configurado neste deploy.</p></div></section><section className="panel" style={{padding:24}}><h2>Configuração necessária</h2><p>Adicione NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY às variáveis de ambiente da Vercel para habilitar o login com o Supabase Bolsa de Valores.</p></section></main>;
  }

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login?next=/investor');

  const { data: portfoliosData, error: portfoliosError } = await supabase
    .from('investor_portfolios')
    .select('id,name,base_currency,is_default')
    .eq('user_id', user.id)
    .is('archived_at', null)
    .order('created_at', { ascending: true });

  const portfolios = (portfoliosData ?? []) as InvestorPortfolio[];
  const portfolioIds = portfolios.map((portfolio) => portfolio.id);
  const assets: InvestorAsset[] = [];
  const transactions: InvestorTransaction[] = [];
  const goals: InvestorGoal[] = [];
  const incomeEvents: InvestorIncomeEvent[] = [];
  const snapshots: InvestorSnapshot[] = [];
  let loadError = portfoliosError?.message ?? '';

  if (portfolioIds.length > 0) {
    // Load every owned asset and history page; backup/export and calculations must not silently truncate at the API default.
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase
        .from('investor_assets')
        .select('id,asset_class,symbol,name,currency,metadata')
        .eq('user_id', user.id)
        .order('symbol')
        .range(from, from + 999);
      if (error) { loadError ||= error.message; break; }
      const page = (data ?? []) as InvestorAsset[];
      assets.push(...page);
      if (page.length < 1000) break;
    }

    // Paginate the append-only ledger so position calculations use the complete transaction history.
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase
        .from('investor_transactions')
        .select('id,portfolio_id,asset_id,transaction_type,quantity,unit_price,gross_amount,fees,taxes,fx_to_base,currency,happened_at,notes,reversal_of')
        .eq('user_id', user.id)
        .in('portfolio_id', portfolioIds)
        .order('happened_at', { ascending: true })
        .order('id', { ascending: true })
        .range(from, from + 999);
      if (error) { loadError ||= error.message; break; }
      const page = (data ?? []) as InvestorTransaction[];
      transactions.push(...page);
      if (page.length < 1000) break;
    }

    // Goals, income events and snapshots are paginated too; a truncated snapshot list corrupts historical returns and backups.
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase
        .from('investor_goals')
        .select('id,portfolio_id,name,target_amount,current_amount,currency,target_date,status')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .range(from, from + 999);
      if (error) { loadError ||= error.message; break; }
      const page = (data ?? []) as InvestorGoal[];
      goals.push(...page);
      if (page.length < 1000) break;
    }

    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase
        .from('investor_income_events')
        .select('id,portfolio_id,asset_id,income_type,estimated_amount,actual_amount,currency,ex_date,payment_date,status,notes')
        .eq('user_id', user.id)
        .in('portfolio_id', portfolioIds)
        .order('payment_date', { ascending: true })
        .range(from, from + 999);
      if (error) { loadError ||= error.message; break; }
      const page = (data ?? []) as InvestorIncomeEvent[];
      incomeEvents.push(...page);
      if (page.length < 1000) break;
    }

    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase
        .from('investor_portfolio_snapshots')
        .select('id,portfolio_id,reference_date,invested_capital,market_value,cash_balance,accrued_income,currency,valuation_source')
        .eq('user_id', user.id)
        .in('portfolio_id', portfolioIds)
        .order('reference_date', { ascending: false })
        .range(from, from + 999);
      if (error) { loadError ||= error.message; break; }
      const page = (data ?? []) as InvestorSnapshot[];
      snapshots.push(...page);
      if (page.length < 1000) break;
    }
  }

  return <InvestorWorkspace userId={user.id} email={user.email ?? ''} initialPortfolios={portfolios} initialAssets={assets} initialTransactions={transactions} initialGoals={goals} initialIncomeEvents={incomeEvents} initialSnapshots={snapshots} loadError={loadError} />;
}
