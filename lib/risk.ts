/**
 * Business Risk Index - deterministic scoring from baseline inputs
 */

export type RiskInput = {
  revenue: number;
  cogs: number;
  fixedCosts: number;
  variableCosts: number;
  cashOnHand: number;
};

export type RiskDerived = {
  profitMonthly: number;
  grossMarginPct: number;
  runwayMonths: number | null;
};

export type RiskLabel = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export type RiskResult = {
  score: number;
  label: RiskLabel;
  drivers: string[];
};

export function computeDerived(input: RiskInput): RiskDerived {
  const { revenue, cogs, fixedCosts, variableCosts, cashOnHand } = input;
  const profitMonthly = revenue - cogs - fixedCosts - variableCosts;
  const grossMarginPct = revenue > 0 ? ((revenue - cogs) / revenue) * 100 : 0;
  const runwayMonths =
    profitMonthly < 0 ? cashOnHand / Math.abs(profitMonthly) : null;

  return { profitMonthly, grossMarginPct, runwayMonths };
}

export function computeRiskScore(input: RiskInput): RiskResult {
  const { profitMonthly, grossMarginPct, runwayMonths } =
    computeDerived(input);
  const drivers: string[] = [];
  let score = 0;

  if (runwayMonths !== null) {
    if (runwayMonths < 1) {
      score += 40;
      drivers.push("Runway < 1 month");
    } else if (runwayMonths < 3) {
      score += 25;
      drivers.push("Runway < 3 months");
    } else if (runwayMonths < 6) {
      score += 15;
      drivers.push("Runway < 6 months");
    }
  }

  if (grossMarginPct < 0) {
    score += 30;
    drivers.push("Negative gross margin");
  } else if (grossMarginPct < 20) {
    score += 15;
    drivers.push("Gross margin under 20%");
  }

  if (profitMonthly < 0) {
    score += 20;
    drivers.push("Negative monthly profit");
  }

  if (input.cashOnHand < 10000) {
    score += 5;
    drivers.push("Low cash buffer");
  }

  score = Math.min(100, score);

  let label: RiskLabel;
  if (score <= 24) label = "LOW";
  else if (score <= 49) label = "MEDIUM";
  else if (score <= 74) label = "HIGH";
  else label = "CRITICAL";

  return { score, label, drivers };
}
