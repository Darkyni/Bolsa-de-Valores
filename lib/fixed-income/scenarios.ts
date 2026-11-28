export type FixedIncomeScenario = {
  principal: number;
  annualRate: number;
  days: number;
  product: "cdi" | "prefixado";
  cdiAnnualRate?: number;
  cdiPercent?: number;
  redemptionDate?: string;
};

export type FixedIncomeResult = {
  grossValue: number;
  grossProfit: number;
  iof: number;
  incomeTax: number;
  netValue: number;
  netProfit: number;
  holdingDays: number;
  assumptions: string[];
};

const IOF_TABLE = [96, 93, 90, 86, 83, 80, 76, 73, 70, 66, 63, 60, 56, 53, 50, 46, 43, 40, 36, 33, 30, 26, 23, 20, 16, 13, 10, 6, 3, 0];

export function calculateFixedIncomeScenario(input: FixedIncomeScenario): FixedIncomeResult | null {
  const { principal, annualRate, days, product } = input;
  if (![principal, annualRate, days].every(Number.isFinite) || principal <= 0 || annualRate < 0 || days < 1) return null;
  if (product === "cdi" && (!Number.isFinite(input.cdiAnnualRate) || !Number.isFinite(input.cdiPercent) || (input.cdiAnnualRate ?? -1) < 0 || (input.cdiPercent ?? -1) < 0)) return null;

  const effectiveAnnual = product === "cdi"
    ? (1 + (input.cdiAnnualRate ?? 0) / 100) ** ((input.cdiPercent ?? 0) / 100) - 1
    : annualRate / 100;
  // Approximation: 252 business-day convention for investment products.
  const grossValue = principal * (1 + effectiveAnnual) ** (Math.min(days, 3650) / 252);
  const grossProfit = Math.max(0, grossValue - principal);
  const iofRate = days <= 30 ? (IOF_TABLE[days - 1] ?? 0) / 100 : 0;
  const iof = grossProfit * iofRate;
  const taxableProfit = Math.max(0, grossProfit - iof);
  const irRate = days <= 180 ? 0.225 : days <= 360 ? 0.20 : days <= 720 ? 0.175 : 0.15;
  const incomeTax = taxableProfit * irRate;
  const netValue = grossValue - iof - incomeTax;
  return {
    grossValue, grossProfit, iof, incomeTax, netValue, netProfit: netValue - principal, holdingDays: days,
    assumptions: [
      "Estimativa educativa com convenção de 252 dias úteis; não substitui a regra contratual do emissor.",
      "IR regressivo e IOF simplificados para aplicações tributáveis comuns; produtos isentos e exceções não estão contemplados.",
      "Não inclui taxas, spread, risco de crédito, carência, liquidez, FGC ou variação futura do CDI.",
    ],
  };
}
