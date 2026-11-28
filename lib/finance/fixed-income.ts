import { z } from 'zod';

export const FixedIncomeInputSchema = z.object({
  principal: z.number().finite().positive().max(100_000_000),
  days: z.number().int().min(1).max(3650),
  cdiAnnualPct: z.number().finite().min(0).max(100),
  cdiMultiplierPct: z.number().finite().min(1).max(300),
  fixedAnnualPct: z.number().finite().min(0).max(100),
});

export type FixedIncomeInput = z.infer<typeof FixedIncomeInputSchema>;
export type FixedIncomeScenario = {
  label: string;
  grossRatePct: number;
  grossAmount: number;
  grossGain: number;
  iof: number;
  incomeTax: number;
  netGain: number;
  netAmount: number;
  netReturnPct: number;
};

export function incomeTaxRate(days: number): number {
  if (days <= 180) return 22.5;
  if (days <= 360) return 20;
  if (days <= 720) return 17.5;
  return 15;
}

const IOF_DAILY_PERCENT = [96, 93, 90, 86, 83, 80, 76, 73, 70, 66, 63, 60, 56, 53, 50, 46, 43, 40, 36, 33, 30, 26, 23, 20, 16, 13, 10, 6, 3, 0];

export function iofRate(days: number): number {
  return days >= 30 ? 0 : IOF_DAILY_PERCENT[Math.max(0, days - 1)] ?? 0;
}

function scenario(label: string, annualRatePct: number, input: FixedIncomeInput): FixedIncomeScenario {
  const annualRate = annualRatePct / 100;
  const grossRate = Math.pow(1 + annualRate, input.days / 365) - 1;
  const grossGain = input.principal * grossRate;
  const iof = grossGain * (iofRate(input.days) / 100);
  const taxableGain = Math.max(0, grossGain - iof);
  const incomeTax = taxableGain * (incomeTaxRate(input.days) / 100);
  const netGain = grossGain - iof - incomeTax;
  const netAmount = input.principal + netGain;
  return {
    label, grossRatePct: annualRatePct, grossAmount: input.principal + grossGain, grossGain,
    iof, incomeTax, netGain, netAmount, netReturnPct: (netGain / input.principal) * 100,
  };
}

export function compareCdbScenarios(raw: FixedIncomeInput): { cdi: FixedIncomeScenario; fixed: FixedIncomeScenario; assumptions: string[] } {
  const input = FixedIncomeInputSchema.parse(raw);
  const cdiRate = input.cdiAnnualPct * input.cdiMultiplierPct / 100;
  return {
    cdi: scenario(`CDB ${input.cdiMultiplierPct}% do CDI`, cdiRate, input),
    fixed: scenario('CDB prefixado', input.fixedAnnualPct, input),
    assumptions: [
      'Capitalização composta por dias corridos, usando ano de 365 dias como aproximação comparativa.',
      'IR regressivo aplicado sobre o ganho após IOF: 22,5% até 180 dias; 20% até 360; 17,5% até 720; 15% acima de 720.',
      'IOF regressivo considerado somente nos primeiros 29 dias, pela tabela padrão de resgate de renda fixa.',
      'Não inclui taxas, carência, risco de crédito, FGC, marcação a mercado, feriados ou diferenças contratuais.',
      'CDI e percentuais são entradas do usuário; não são cotações atuais fornecidas pela plataforma.',
    ],
  };
}
