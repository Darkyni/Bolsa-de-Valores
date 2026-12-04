export type InvestorLedgerType =
  | 'buy' | 'sell' | 'subscription' | 'redemption'
  | 'contribution' | 'withdrawal' | 'transfer_in' | 'transfer_out'
  | 'dividend' | 'jcp' | 'fii_income' | 'interest' | 'amortization'
  | 'fee' | 'tax' | 'split' | 'bonus' | 'other';

export type InvestorLedgerEntry = {
  id: string;
  asset_id: string | null;
  transaction_type: InvestorLedgerType | string;
  quantity: number | string | null;
  unit_price: number | string | null;
  gross_amount: number | string;
  fees?: number | string | null;
  taxes?: number | string | null;
  fx_to_base?: number | string | null;
  currency?: string | null;
  happened_at: string;
  reversal_of?: string | null;
};

export type InvestorPosition = {
  assetId: string;
  quantity: number;
  averageCost: number;
  costBasis: number;
  costBasisBase: number;
  realizedPnl: number;
  realizedPnlBase: number;
  income: number;
  incomeBase: number;
  fees: number;
  currency: string;
  lastOperationAt: string;
};

export type InvestorLedgerSummary = {
  positions: InvestorPosition[];
  cashByCurrency: Record<string, number>;
  cashInBaseCurrency: number;
  realizedPnlBase: number;
  incomeBase: number;
  operationCount: number;
  warnings: string[];
};

const numeric = (value: number | string | null | undefined): number => {
  const parsed = Number(value ?? 0);
  return parsed;
};
const EPSILON = 1e-8;
const PURCHASES = new Set(['buy', 'subscription']);
const SALES = new Set(['sell', 'redemption']);
const INCOME = new Set(['dividend', 'jcp', 'fii_income', 'interest']);

type MutablePosition = InvestorPosition;

export function calculateInvestorLedger(
  entries: InvestorLedgerEntry[],
  baseCurrency = 'BRL',
): InvestorLedgerSummary {
  const positions = new Map<string, MutablePosition>();
  const cashByCurrency: Record<string, number> = {};
  const warnings: string[] = [];
  let cashInBaseCurrency = 0;
  let realizedPnlBase = 0;
  let incomeBase = 0;
  const applyCash = (currency: string, delta: number, fx: number) => {
    cashByCurrency[currency] = (cashByCurrency[currency] ?? 0) + delta;
    cashInBaseCurrency += currency === baseCurrency ? delta : delta * fx;
  };

  const reversedOriginalIds = new Set(entries.flatMap((entry) => entry.reversal_of ? [entry.reversal_of] : []));
  const ordered = [...entries].sort((a, b) =>
    a.happened_at.localeCompare(b.happened_at) || a.id.localeCompare(b.id),
  );

  for (const entry of ordered) {
    if (entry.reversal_of) {
      warnings.push(`Estorno ${entry.id} vinculado a ${entry.reversal_of}: o par foi excluído do consolidado automático para evitar dupla contagem; revise operações posteriores.`);
      continue;
    }
    if (reversedOriginalIds.has(entry.id)) continue;
    const type = entry.transaction_type;
    const quantity = numeric(entry.quantity);
    const gross = numeric(entry.gross_amount);
    const fees = numeric(entry.fees);
    const taxes = numeric(entry.taxes);
    const fx = numeric(entry.fx_to_base) > 0 ? numeric(entry.fx_to_base) : 1;
    const currency = entry.currency || baseCurrency;
    const net = gross - fees - taxes;
    const cost = gross + fees + taxes;

    if (![gross, fees, taxes, quantity].every(Number.isFinite) || gross < 0 || fees < 0 || taxes < 0 || quantity < 0) {
      warnings.push(`Operação ${entry.id}: valores inválidos; operação ignorada.`);
      continue;
    }

    if (PURCHASES.has(type) || SALES.has(type) || type === 'split' || type === 'bonus' || INCOME.has(type) || type === 'amortization') {
      if (!entry.asset_id) {
        warnings.push(`Operação ${entry.id}: tipo ${type} exige ativo; operação ignorada.`);
        continue;
      }
      let position = positions.get(entry.asset_id);
      if (!position) {
        position = {
          assetId: entry.asset_id, quantity: 0, averageCost: 0, costBasis: 0, costBasisBase: 0,
          realizedPnl: 0, realizedPnlBase: 0, income: 0, incomeBase: 0, fees: 0,
          currency, lastOperationAt: entry.happened_at,
        };
        positions.set(entry.asset_id, position);
      }
      if (position.currency !== currency) {
        warnings.push(`Ativo ${entry.asset_id}: moedas diferentes no mesmo histórico; operação ${entry.id} ignorada.`);
        continue;
      }
      position.lastOperationAt = entry.happened_at;

      if (PURCHASES.has(type)) {
        if (quantity <= 0 || gross <= 0) {
          warnings.push(`Operação ${entry.id}: compra sem quantidade ou valor bruto positivo; ignorada.`);
          continue;
        }
        position.quantity += quantity;
        position.costBasis += cost;
        position.costBasisBase += cost * fx;
        position.fees += fees + taxes;
        applyCash(currency, -cost, fx);
      } else if (SALES.has(type)) {
        if (quantity <= 0 || position.quantity + EPSILON < quantity) {
          warnings.push(`Operação ${entry.id}: venda maior que a posição disponível; não foi contabilizada.`);
          continue;
        }
        const averageCost = position.quantity > EPSILON ? position.costBasis / position.quantity : 0;
        const averageCostBase = position.quantity > EPSILON ? position.costBasisBase / position.quantity : 0;
        const disposedCost = averageCost * quantity;
        const disposedCostBase = averageCostBase * quantity;
        const realized = net - disposedCost;
        const realizedBase = net * fx - disposedCostBase;
        position.fees += fees + taxes;
        applyCash(currency, net, fx);
        position.quantity = Math.max(0, position.quantity - quantity);
        position.costBasis = Math.max(0, position.costBasis - disposedCost);
        position.costBasisBase = Math.max(0, position.costBasisBase - disposedCostBase);
        position.realizedPnl += realized;
        position.realizedPnlBase += realizedBase;
        realizedPnlBase += realizedBase;
      } else if (type === 'split') {
        if (quantity <= 0) {
          warnings.push(`Operação ${entry.id}: desdobramento deve informar o fator em quantidade (ex.: 2 para 2:1).`);
          continue;
        }
        position.quantity *= quantity;
        position.fees += fees + taxes;
      } else if (type === 'bonus') {
        if (quantity <= 0) {
          warnings.push(`Operação ${entry.id}: bonificação deve informar a quantidade recebida.`);
          continue;
        }
        position.quantity += quantity;
        position.fees += fees + taxes;
      } else if (INCOME.has(type)) {
        position.income += net;
        position.incomeBase += net * fx;
        incomeBase += net * fx;
        position.fees += fees + taxes;
        applyCash(currency, net, fx);
      } else if (type === 'amortization') {
        position.income += net;
        position.incomeBase += net * fx;
        incomeBase += net * fx;
        position.fees += fees + taxes;
        applyCash(currency, net, fx);
        const basisReduction = Math.min(position.costBasis, Math.max(0, net));
        const basisReductionBase = Math.min(position.costBasisBase, Math.max(0, net * fx));
        position.costBasis -= basisReduction;
        position.costBasisBase -= basisReductionBase;
      }
      position.averageCost = position.quantity > EPSILON ? position.costBasis / position.quantity : 0;
      continue;
    }

    let cashDelta = 0;
    if (type === 'contribution' || type === 'transfer_in') cashDelta = net;
    else if (type === 'withdrawal' || type === 'transfer_out') cashDelta = -(gross + fees + taxes);
    else if (type === 'fee' || type === 'tax') cashDelta = -(gross + fees + taxes);
    else if (type === 'other') cashDelta = net;
    else if (type === 'buy' || type === 'subscription') cashDelta = -cost;
    else if (type === 'sell' || type === 'redemption') cashDelta = net;
    else {
      warnings.push(`Operação ${entry.id}: tipo desconhecido "${type}"; não entrou no cálculo de caixa.`);
      continue;
    }
    applyCash(currency, cashDelta, fx);
  }

  return {
    positions: [...positions.values()].filter((position) => position.quantity > EPSILON || position.costBasis > EPSILON)
      .sort((a, b) => a.assetId.localeCompare(b.assetId)),
    cashByCurrency, cashInBaseCurrency, realizedPnlBase, incomeBase,
    operationCount: entries.length, warnings,
  };
}
