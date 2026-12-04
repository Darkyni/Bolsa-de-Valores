export type InvestorSimulationInput = {
  initialCapital: number;
  monthlyContribution: number;
  annualReturnPercent: number;
  annualInflationPercent: number;
  annualFeePercent: number;
  years: number;
};

export type InvestorSimulationPoint = {
  year: number;
  nominalBalance: number;
  realBalance: number;
  contributedCapital: number;
  nominalGain: number;
};

export type InvestorSimulationResult = {
  points: InvestorSimulationPoint[];
  finalBalance: number;
  finalRealBalance: number;
  contributedCapital: number;
  nominalGain: number;
  effectiveAnnualNetReturnPercent: number;
};

export function simulateInvestorPlan(input: InvestorSimulationInput): InvestorSimulationResult {
  const {
    initialCapital, monthlyContribution, annualReturnPercent,
    annualInflationPercent, annualFeePercent, years,
  } = input;
  const values = [initialCapital, monthlyContribution, annualReturnPercent, annualInflationPercent, annualFeePercent, years];
  if (!values.every(Number.isFinite)) throw new Error('Preencha todos os campos com números válidos.');
  if (initialCapital < 0 || monthlyContribution < 0) throw new Error('Capital inicial e aporte mensal não podem ser negativos.');
  if (annualReturnPercent <= -100 || annualInflationPercent <= -100) throw new Error('Retorno e inflação precisam ser maiores que -100% ao ano.');
  if (annualFeePercent < 0 || annualFeePercent >= 100) throw new Error('A taxa anual precisa estar entre 0% e 100%.');
  if (!Number.isInteger(years) || years < 1 || years > 20) throw new Error('O horizonte deve ser de 1 a 20 anos.');

  const annualNetFactor = (1 + annualReturnPercent / 100) / (1 + annualFeePercent / 100);
  const monthlyNetFactor = Math.pow(annualNetFactor, 1 / 12);
  const monthlyInflationFactor = Math.pow(1 + annualInflationPercent / 100, 1 / 12);
  let balance = initialCapital;
  let contributedCapital = initialCapital;
  const points: InvestorSimulationPoint[] = [];

  for (let month = 1; month <= years * 12; month += 1) {
    balance = balance * monthlyNetFactor + monthlyContribution;
    contributedCapital += monthlyContribution;
    if (month % 12 === 0) {
      const year = month / 12;
      points.push({
        year,
        nominalBalance: balance,
        realBalance: balance / Math.pow(monthlyInflationFactor, month),
        contributedCapital,
        nominalGain: balance - contributedCapital,
      });
    }
  }

  const finalPoint = points[points.length - 1];
  return {
    points,
    finalBalance: finalPoint.nominalBalance,
    finalRealBalance: finalPoint.realBalance,
    contributedCapital: finalPoint.contributedCapital,
    nominalGain: finalPoint.nominalGain,
    effectiveAnnualNetReturnPercent: (Math.pow(monthlyNetFactor, 12) - 1) * 100,
  };
}
