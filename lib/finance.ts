/**
 * Pure financial engine - NO AI. All math is deterministic.
 */

export type InputUnit = "monthly" | "weekly";
const WEEKS_PER_MONTH = 4.33;

export interface BaselineInput {
  revenue: number;
  cogs: number;
  fixedCosts: number;
  variableCosts: number;
  cashOnHand: number;
}

export interface ScenarioInput extends BaselineInput {
  priceChangePct: number;
  conversionChangePct: number;
  cogsChangePct: number;
  variableCostsChangePct?: number;
  marketingDelta: number;
  headcountDelta: number;
  fixedCostsDelta?: number;
}

export interface BaselineMetrics {
  profit: number;
  grossProfit: number;
  grossMarginPct: number | null;
  netMarginPct: number | null;
  burn: number;
  runway: number | null;
  runwayDays: number | null;
  contribution: number;
  contributionMarginPct: number | null;
  breakevenRevenue: number | null;
  breakevenImpossible: boolean;
  requiredCostReductionPct: number | null;
  requiredRevenueIncreasePct: number | null;
}

export type TopDriver = { label: string; pct: number };

export type ScenarioConfidence = "high" | "medium" | "low";

export type RiskRadarPoint = {
  id: string;
  risk: string;
  likelihood: number;
  impact: number;
  mitigation: string;
  leadingIndicator?: string;
};

export type DecisionSignal = "green" | "yellow" | "red";

export interface ScenarioMetrics extends BaselineMetrics {
  profit2: number;
  grossMarginPct2: number | null;
  runway2: number | null;
  runway2Days: number | null;
  burn2: number;
  decisionSignal: DecisionSignal;
}

/** Convert weekly inputs to monthly (x4.33) */
export function normalizeInputs(
  input: BaselineInput,
  unit: InputUnit
): BaselineInput {
  if (unit === "monthly") return input;
  const mult = WEEKS_PER_MONTH;
  return {
    revenue: input.revenue * mult,
    cogs: input.cogs * mult,
    fixedCosts: input.fixedCosts * mult,
    variableCosts: input.variableCosts * mult,
    cashOnHand: input.cashOnHand,
  };
}

/** Format runway for display: days when <1 month, else months */
export function formatRunway(runwayMonths: number | null, burn: number, cashOnHand: number): string {
  if (runwayMonths == null || burn <= 0) return "Positive";
  if (runwayMonths < 1) {
    const days = (cashOnHand / burn) * 30;
    return `${days.toFixed(1)} days`;
  }
  return `${runwayMonths.toFixed(1)} mo`;
}

export function computeBaseline(input: BaselineInput): BaselineMetrics {
  const { revenue, cogs, fixedCosts, variableCosts, cashOnHand } = input;
  const totalCosts = cogs + fixedCosts + variableCosts;
  const profit = revenue - totalCosts;
  const grossProfit = revenue - cogs;
  const grossMarginPct = revenue > 0 ? (grossProfit / revenue) * 100 : null;
  const netMarginPct = revenue > 0 ? (profit / revenue) * 100 : null;
  const burn = profit < 0 ? Math.abs(profit) : 0;
  const runwayMonths = burn > 0 ? cashOnHand / burn : null;
  const runwayDays = burn > 0 ? (cashOnHand / burn) * 30 : null;

  const contribution = revenue - cogs - variableCosts;
  const contributionMarginPct =
    revenue > 0 ? (contribution / revenue) * 100 : null;

  let breakevenRevenue: number | null = null;
  let breakevenImpossible = false;
  let requiredCostReductionPct: number | null = null;
  let requiredRevenueIncreasePct: number | null = null;

  if (contribution <= 0) {
    breakevenImpossible = true;
    const totalVariable = cogs + variableCosts;
    if (totalVariable > 0) {
      requiredCostReductionPct = (Math.abs(contribution) / totalVariable) * 100;
    }
    if (revenue > 0) {
      requiredRevenueIncreasePct = (Math.abs(contribution) / revenue) * 100;
    }
  } else {
    const cmr = contribution / revenue;
    breakevenRevenue = fixedCosts / cmr;
  }

  return {
    profit,
    grossProfit,
    grossMarginPct,
    netMarginPct,
    burn,
    runway: runwayMonths,
    runwayDays,
    contribution,
    contributionMarginPct,
    breakevenRevenue,
    breakevenImpossible,
    requiredCostReductionPct,
    requiredRevenueIncreasePct,
  };
}

export function computeScenario(input: ScenarioInput): ScenarioMetrics {
  const baseline = computeBaseline(input);
  const {
    revenue,
    cogs,
    fixedCosts,
    variableCosts,
    cashOnHand,
    priceChangePct,
    conversionChangePct,
    cogsChangePct,
    variableCostsChangePct = 0,
    marketingDelta,
    headcountDelta,
    fixedCostsDelta = 0,
  } = input;

  let R2 = revenue * (1 + priceChangePct / 100);
  R2 = R2 * (1 + conversionChangePct / 100);
  const COGS2 = cogs * (1 + cogsChangePct / 100);
  const F2 = fixedCosts + marketingDelta + headcountDelta + fixedCostsDelta;
  const V2 =
    revenue > 0
      ? variableCosts * (1 + variableCostsChangePct / 100) * (R2 / revenue)
      : 0;

  const profit2 = R2 - COGS2 - F2 - V2;
  const burn2 = profit2 < 0 ? Math.abs(profit2) : 0;
  const runway2 = burn2 > 0 ? cashOnHand / burn2 : null;
  const runway2Days = burn2 > 0 ? (cashOnHand / burn2) * 30 : null;
  const grossMarginPct2 = R2 > 0 ? ((R2 - COGS2) / R2) * 100 : null;

  const decisionSignal = getDecisionSignal(profit2, runway2);

  return {
    ...baseline,
    profit2,
    grossMarginPct2,
    runway2,
    runway2Days,
    burn2,
    decisionSignal,
  };
}

export function computeTopDrivers(input: BaselineInput): TopDriver[] {
  const { revenue, cogs, fixedCosts, variableCosts } = input;
  const totalCosts = cogs + fixedCosts + variableCosts;
  if (totalCosts <= 0) return [];

  const drivers: TopDriver[] = [
    { label: "Fixed costs", pct: (fixedCosts / totalCosts) * 100 },
    { label: "Variable costs", pct: (variableCosts / totalCosts) * 100 },
    { label: "COGS", pct: (cogs / totalCosts) * 100 },
    { label: "Revenue vs costs", pct: revenue > 0 ? (revenue / totalCosts) * 100 : 0 },
  ];
  return drivers.sort((a, b) => b.pct - a.pct).slice(0, 3);
}

export function computeConfidence(
  baseline: BaselineInput,
  scenario: { priceChangePct: number; conversionChangePct: number; cogsChangePct: number; marketingDelta: number; headcountDelta: number }
): ScenarioConfidence {
  const absPct = (v: number) => Math.abs(v);
  const absDelta = (v: number) => Math.abs(v);
  const extremePct = absPct(scenario.priceChangePct) > 25 || absPct(scenario.conversionChangePct) > 25 || absPct(scenario.cogsChangePct) > 25;
  const extremeDelta = absDelta(scenario.marketingDelta) > 5000 || absDelta(scenario.headcountDelta) > 5000;
  const smallPct = absPct(scenario.priceChangePct) <= 10 && absPct(scenario.conversionChangePct) <= 10 && absPct(scenario.cogsChangePct) <= 10;
  const smallDelta = absDelta(scenario.marketingDelta) <= 2000 && absDelta(scenario.headcountDelta) <= 2000;

  if (baseline.revenue < 100 || extremePct || extremeDelta) return "low";
  if (smallPct && smallDelta) return "high";
  return "medium";
}

export function computeRiskRadarPoints(
  baseline: BaselineInput,
  metrics: BaselineMetrics,
  risksMitigations?: string[]
): RiskRadarPoint[] {
  const points: RiskRadarPoint[] = [];
  const runwayDays = metrics.runwayDays ?? (metrics.runway != null ? metrics.runway * 30 : null);
  const gm = metrics.grossMarginPct ?? 0;

  if (runwayDays != null && runwayDays < 7) {
    points.push({
      id: "cash-burn",
      risk: "Cash burn",
      likelihood: 0.9,
      impact: 0.95,
      mitigation: "Reduce burn or raise capital immediately",
      leadingIndicator: "Weekly cash balance",
    });
  }
  if (gm < 0) {
    points.push({
      id: "unit-economics",
      risk: "Unit economics",
      likelihood: 0.7,
      impact: 0.9,
      mitigation: "Improve gross margin via pricing or COGS reduction",
      leadingIndicator: "Gross margin %",
    });
  }
  if (baseline.revenue < 1000) {
    points.push({
      id: "demand",
      risk: "Demand",
      likelihood: 0.75,
      impact: 0.8,
      mitigation: "Validate product-market fit and grow top line",
      leadingIndicator: "Revenue trend",
    });
  }
  if (metrics.contribution <= 0) {
    points.push({
      id: "contribution",
      risk: "Negative contribution",
      likelihood: 0.8,
      impact: 0.85,
      mitigation: "Reduce variable costs or increase revenue per unit",
      leadingIndicator: "Contribution margin",
    });
  }
  if (points.length < 3 && risksMitigations?.length) {
    risksMitigations.slice(0, 3 - points.length).forEach((rm, i) => {
      const [risk, mit] = rm.includes(":") ? rm.split(":").map((s) => s.trim()) : [rm, ""];
      points.push({
        id: `brief-${i}`,
        risk: risk || rm,
        likelihood: 0.5,
        impact: 0.5,
        mitigation: mit || rm,
      });
    });
  }
  return points.slice(0, 6);
}

function getDecisionSignal(
  profit2: number,
  runway2: number | null
): DecisionSignal {
  const approxZero = Math.abs(profit2) < 100;
  const runwayMonths = runway2 ?? 0;

  if (profit2 > 0 && (runway2 === null || runwayMonths >= 6)) {
    return "green";
  }
  if (approxZero || (runwayMonths >= 3 && runwayMonths < 6)) {
    return "yellow";
  }
  if (profit2 < 0 && runwayMonths < 3) {
    return "red";
  }
  return "yellow";
}
