export type FixedIncomeScenario = {
  principal: number;
  annualRate: number;
  days: number;
  product: "cdi" | "prefixado";
  cdiAnnualRate?: number;
  cdiPercent?: number;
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
  const { principal, days, product } = input;
  if (!Number.isFinite(principal) || principal <= 0 || !Number.isInteger(days) || days < 1 || days > 3650) return null;
  let annualRate: number;
  if (product === "cdi") {
    if (typeof input.cdiAnnualRate !== "number" || !Number.isFinite(input.cdiAnnualRate) || typeof input.cdiPercent !== "number" || !Number.isFinite(input.cdiPercent) || input.cdiAnnualRate < 0 || input.cdiPercent < 0) return null;
    annualRate = (input.cdiAnnualRate ?? 0) * (input.cdiPercent ?? 0) / 100;
  } else {
    if (typeof input.annualRate !== "number" || !Number.isFinite(input.annualRate) || input.annualRate < 0) return null;
    annualRate = input.annualRate;
  }
  // Calendar-day approximation (365-day year), consistent with the platform's CDB comparator.
  const grossValue = principal * (1 + annualRate / 100) ** (days / 365);
  const grossProfit = Math.max(0, grossValue - principal);
  const iofRate = days < 30 ? (IOF_TABLE[days - 1] ?? 0) / 100 : 0;
  const iof = grossProfit * iofRate;
  const taxableProfit = Math.max(0, grossProfit - iof);
  const irRate = days <= 180 ? 0.225 : days <= 360 ? 0.20 : days <= 720 ? 0.175 : 0.15;
  const incomeTax = taxableProfit * irRate;
  const netValue = grossValue - iof - incomeTax;
  return {
    grossValue, grossProfit, iof, incomeTax, netValue, netProfit: netValue - principal, holdingDays: days,
    assumptions: [
      "Estimativa por dias corridos, usando ano de 365 dias; não substitui a regra contratual do emissor.",
      "Para CDI, a taxa anual é aproximada pela taxa CDI informada multiplicada pelo percentual contratado.",
      "IR regressivo e IOF simplificados para aplicações tributáveis comuns; produtos isentos e exceções não estão contemplados.",
      "Não inclui taxas, spread, risco de crédito, carência, liquidez, FGC ou variação futura do CDI.",
    ],
  };
}
