/**
 * Survival / Collapse Risk calculations - deterministic, no external data.
 */

export interface SurvivalInput {
  revenue: number;
  cogs: number;
  fixedCosts: number;
  variableCosts: number;
  cashOnHand: number;
  marketingDelta?: number;
  headcountDelta?: number;
}

export type RiskLabel = "LOW" | "MED" | "HIGH" | "CRITICAL";

export type FailureMode = "Cash Crunch" | "Overhead Load" | "Margin Compression" | "Revenue Shock";

export interface SurvivalMetrics {
  monthlyProfit: number;
  monthlyBurn: number;
  runwayMonths: number;
  timeToFailureDays: number;
  grossMarginPct: number;
  overheadRatio: number;
  cogsRatio: number;
  variableCostsRatio: number;
  collapseRiskScore: number;
  riskLabel: RiskLabel;
  failureMode: FailureMode;
}

export interface DriverContribution {
  label: string;
  points: number;
  explanation: string;
  ratio?: number;
}

export interface RescuePlanItem {
  day: number;
  owner: string;
  action: string;
  profitDelta: number;
  runwayDelta: number;
  riskScoreDelta: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

/** Compute survival metrics from baseline + optional scenario deltas */
export function computeSurvivalMetrics(input: SurvivalInput): SurvivalMetrics {
  const {
    revenue,
    cogs,
    fixedCosts,
    variableCosts,
    cashOnHand,
    marketingDelta = 0,
    headcountDelta = 0,
  } = input;

  const totalFixed = fixedCosts + marketingDelta + headcountDelta;
  const monthlyProfit = revenue - cogs - totalFixed - variableCosts;
  const monthlyBurn = Math.max(0, -monthlyProfit);
  const runwayMonths = monthlyBurn === 0 ? 999 : cashOnHand / monthlyBurn;
  const timeToFailureDays =
    runwayMonths >= 999 ? 9999 : Math.round(runwayMonths * 30);

  const rev = Math.max(revenue, 1);
  const grossMarginPct = ((revenue - cogs) / rev) * 100;
  const overheadRatio = fixedCosts / rev;
  const cogsRatio = cogs / rev;
  const variableCostsRatio = variableCosts / rev;

  // Collapse risk score components
  const overheadAdd = clamp((overheadRatio - 0.35) * 120, 0, 35);
  const cogsAdd = clamp((cogsRatio - 0.55) * 100, 0, 25);
  const runwayAdd = clamp((1 - Math.min(runwayMonths, 6) / 6) * 30, 0, 30);
  const variableAdd = clamp((variableCostsRatio - 0.25) * 60, 0, 10);

  const total = overheadAdd + cogsAdd + runwayAdd + variableAdd;
  const collapseRiskScore = clamp(total, 0, 100);

  let riskLabel: RiskLabel = "LOW";
  if (collapseRiskScore >= 75) riskLabel = "CRITICAL";
  else if (collapseRiskScore >= 50) riskLabel = "HIGH";
  else if (collapseRiskScore >= 25) riskLabel = "MED";

  let failureMode: FailureMode = "Revenue Shock";
  if (runwayMonths < 1) failureMode = "Cash Crunch";
  else if (overheadRatio > 0.6) failureMode = "Overhead Load";
  else if (cogsRatio > 0.7) failureMode = "Margin Compression";

  return {
    monthlyProfit,
    monthlyBurn,
    runwayMonths,
    timeToFailureDays,
    grossMarginPct,
    overheadRatio,
    cogsRatio,
    variableCostsRatio,
    collapseRiskScore,
    riskLabel,
    failureMode,
  };
}

/** Top 3 driver contributions from collapse risk addends */
export function computeDriverContributions(
  input: SurvivalInput,
  metrics: SurvivalMetrics
): DriverContribution[] {
  const { overheadRatio, cogsRatio, runwayMonths, variableCostsRatio } =
    metrics;
  const rev = Math.max(input.revenue, 1);

  const drivers: DriverContribution[] = [];

  const overheadAdd = clamp((overheadRatio - 0.35) * 120, 0, 35);
  if (overheadAdd > 0) {
    drivers.push({
      label: "Overhead Load",
      points: Math.round(overheadAdd),
      explanation: `Fixed costs / Revenue = ${(overheadRatio * 100).toFixed(0)}% (target <35%)`,
      ratio: overheadRatio,
    });
  }

  const cogsAdd = clamp((cogsRatio - 0.55) * 100, 0, 25);
  if (cogsAdd > 0) {
    drivers.push({
      label: "COGS dominance",
      points: Math.round(cogsAdd),
      explanation: `COGS / Revenue = ${(cogsRatio * 100).toFixed(0)}% (target <55%)`,
      ratio: cogsRatio,
    });
  }

  const runwayAdd = clamp((1 - Math.min(runwayMonths, 6) / 6) * 30, 0, 30);
  if (runwayAdd > 0) {
    drivers.push({
      label: "Runway pressure",
      points: Math.round(runwayAdd),
      explanation: `Runway ${runwayMonths < 1 ? "<1 mo" : runwayMonths.toFixed(1) + " mo"} (target 6+ mo)`,
    });
  }

  const variableAdd = clamp((variableCostsRatio - 0.25) * 60, 0, 10);
  if (variableAdd > 0) {
    drivers.push({
      label: "Variable costs",
      points: Math.round(variableAdd),
      explanation: `Variable / Revenue = ${(variableCostsRatio * 100).toFixed(0)}% (target <25%)`,
      ratio: variableCostsRatio,
    });
  }

  return drivers
    .sort((a, b) => b.points - a.points)
    .slice(0, 3);
}

/** Deterministic 14-day Auto Rescue Plan based on failure mode + risk tolerance */
export function generateRescuePlan(
  input: SurvivalInput,
  metrics: SurvivalMetrics,
  riskTolerance: string
): RescuePlanItem[] {
  const { failureMode, collapseRiskScore } = metrics;
  const isConservative = riskTolerance === "Conservative";

  const actions: { day: number; action: string; profitDelta: number; runwayDelta: number; riskDelta: number }[] = [];

  const baseProfitDelta = Math.abs(metrics.monthlyProfit) * 0.02;
  const baseRunwayDelta = 0.2;
  const baseRiskDelta = -2;

  switch (failureMode) {
    case "Cash Crunch":
      actions.push(
        { day: 1, action: "Immediate collections push: call top 5 AR accounts", profitDelta: baseProfitDelta * 3, runwayDelta: baseRunwayDelta * 2, riskDelta: baseRiskDelta },
        { day: 2, action: "Pause non-essential subscriptions", profitDelta: baseProfitDelta, runwayDelta: baseRunwayDelta, riskDelta: baseRiskDelta * 0.5 },
        { day: 3, action: "Negotiate 30-day payment extension with largest vendor", profitDelta: 0, runwayDelta: baseRunwayDelta * 1.5, riskDelta: baseRiskDelta },
        { day: 4, action: "Run 48-hour pricing test (+5% on top SKU)", profitDelta: baseProfitDelta * 2, runwayDelta: baseRunwayDelta, riskDelta: baseRiskDelta * 0.5 },
        { day: 5, action: "Defer one payroll cycle if legally possible", profitDelta: baseProfitDelta * 4, runwayDelta: baseRunwayDelta * 3, riskDelta: baseRiskDelta * 2 },
        { day: 6, action: "Cut marketing spend by 50% for 2 weeks", profitDelta: baseProfitDelta * 2, runwayDelta: baseRunwayDelta * 2, riskDelta: baseRiskDelta },
        { day: 7, action: "Review and cancel underperforming contracts", profitDelta: baseProfitDelta, runwayDelta: baseRunwayDelta, riskDelta: baseRiskDelta * 0.5 },
        { day: 8, action: "Offer early-pay discount (2%) to customers", profitDelta: baseProfitDelta * 2, runwayDelta: baseRunwayDelta * 2, riskDelta: baseRiskDelta },
        { day: 9, action: "Reduce inventory order size, extend terms", profitDelta: 0, runwayDelta: baseRunwayDelta, riskDelta: baseRiskDelta * 0.5 },
        { day: 10, action: "Identify 1 FTE to furlough or reduce hours", profitDelta: baseProfitDelta * 3, runwayDelta: baseRunwayDelta * 2, riskDelta: baseRiskDelta },
        { day: 11, action: "Renegotiate lease or defer rent 30 days", profitDelta: 0, runwayDelta: baseRunwayDelta * 2, riskDelta: baseRiskDelta },
        { day: 12, action: "Launch flash sale to convert inventory to cash", profitDelta: baseProfitDelta * 2, runwayDelta: baseRunwayDelta, riskDelta: baseRiskDelta },
        { day: 13, action: "Apply for SBA disaster loan or emergency line", profitDelta: 0, runwayDelta: baseRunwayDelta * 4, riskDelta: baseRiskDelta * 2 },
        { day: 14, action: "Weekly cash review: lock in changes, set 7-day targets", profitDelta: 0, runwayDelta: 0, riskDelta: baseRiskDelta }
      );
      break;
    case "Overhead Load":
      actions.push(
        { day: 1, action: "Audit all fixed costs; list by necessity", profitDelta: 0, runwayDelta: 0, riskDelta: baseRiskDelta },
        { day: 2, action: "Pause 3 lowest-ROI subscriptions", profitDelta: baseProfitDelta * 2, runwayDelta: baseRunwayDelta, riskDelta: baseRiskDelta },
        { day: 3, action: "Negotiate vendor terms: net-45 or 2/10", profitDelta: 0, runwayDelta: baseRunwayDelta, riskDelta: baseRiskDelta * 0.5 },
        { day: 4, action: "Identify shared services to consolidate", profitDelta: baseProfitDelta, runwayDelta: baseRunwayDelta, riskDelta: baseRiskDelta },
        { day: 5, action: "Reduce office/utilities: WFH policy or sublease", profitDelta: baseProfitDelta * 2, runwayDelta: baseRunwayDelta * 2, riskDelta: baseRiskDelta },
        { day: 6, action: "Freeze hiring; defer non-critical roles 30 days", profitDelta: baseProfitDelta, runwayDelta: baseRunwayDelta, riskDelta: baseRiskDelta },
        { day: 7, action: "Renegotiate insurance and software contracts", profitDelta: baseProfitDelta * 1.5, runwayDelta: baseRunwayDelta, riskDelta: baseRiskDelta },
        { day: 8, action: "Outsource or automate 1 manual process", profitDelta: baseProfitDelta, runwayDelta: baseRunwayDelta, riskDelta: baseRiskDelta },
        { day: 9, action: "Consolidate tools: cancel duplicate SaaS", profitDelta: baseProfitDelta, runwayDelta: baseRunwayDelta, riskDelta: baseRiskDelta },
        { day: 10, action: "Reduce management layers if applicable", profitDelta: baseProfitDelta * 2, runwayDelta: baseRunwayDelta * 2, riskDelta: baseRiskDelta },
        { day: 11, action: "Switch to pay-as-you-go for variable infra", profitDelta: baseProfitDelta, runwayDelta: baseRunwayDelta, riskDelta: baseRiskDelta },
        { day: 12, action: "Benchmark overhead ratio vs industry (target <35%)", profitDelta: 0, runwayDelta: 0, riskDelta: baseRiskDelta },
        { day: 13, action: "Lock in overhead cuts; set 30-day target", profitDelta: 0, runwayDelta: 0, riskDelta: baseRiskDelta },
        { day: 14, action: "Review: overhead / revenue ratio trend", profitDelta: 0, runwayDelta: 0, riskDelta: baseRiskDelta }
      );
      break;
    case "Margin Compression":
      actions.push(
        { day: 1, action: "Audit COGS: identify top 3 cost drivers", profitDelta: 0, runwayDelta: 0, riskDelta: baseRiskDelta },
        { day: 2, action: "Run 5% price increase on best-margin products", profitDelta: baseProfitDelta * 3, runwayDelta: baseRunwayDelta, riskDelta: baseRiskDelta },
        { day: 3, action: "Negotiate bulk discounts with top 2 suppliers", profitDelta: baseProfitDelta * 2, runwayDelta: baseRunwayDelta, riskDelta: baseRiskDelta },
        { day: 4, action: "Switch to lower-cost supplier for 1 key input", profitDelta: baseProfitDelta * 2, runwayDelta: baseRunwayDelta, riskDelta: baseRiskDelta },
        { day: 5, action: "Reduce portion sizes or specs (if acceptable)", profitDelta: baseProfitDelta * 1.5, runwayDelta: baseRunwayDelta, riskDelta: baseRiskDelta },
        { day: 6, action: "Eliminate low-margin SKUs (bottom 10%)", profitDelta: baseProfitDelta * 2, runwayDelta: baseRunwayDelta, riskDelta: baseRiskDelta },
        { day: 7, action: "Revisit packaging and shipping costs", profitDelta: baseProfitDelta, runwayDelta: baseRunwayDelta, riskDelta: baseRiskDelta },
        { day: 8, action: "Test premium tier to improve mix", profitDelta: baseProfitDelta * 2, runwayDelta: baseRunwayDelta, riskDelta: baseRiskDelta },
        { day: 9, action: "Lock in commodity prices if favorable", profitDelta: baseProfitDelta, runwayDelta: baseRunwayDelta, riskDelta: baseRiskDelta },
        { day: 10, action: "Reduce waste and spoilage (track %)", profitDelta: baseProfitDelta * 1.5, runwayDelta: baseRunwayDelta, riskDelta: baseRiskDelta },
        { day: 11, action: "Benchmark COGS ratio vs peers (target <55%)", profitDelta: 0, runwayDelta: 0, riskDelta: baseRiskDelta },
        { day: 12, action: "Implement dynamic pricing on key products", profitDelta: baseProfitDelta * 2, runwayDelta: baseRunwayDelta, riskDelta: baseRiskDelta },
        { day: 13, action: "Review margin by product; double down on winners", profitDelta: 0, runwayDelta: 0, riskDelta: baseRiskDelta },
        { day: 14, action: "Set 30-day gross margin target", profitDelta: 0, runwayDelta: 0, riskDelta: baseRiskDelta }
      );
      break;
    default:
      // Revenue Shock
      actions.push(
        { day: 1, action: "Identify top 3 revenue levers (price, volume, mix)", profitDelta: 0, runwayDelta: 0, riskDelta: baseRiskDelta },
        { day: 2, action: "Launch limited-time offer to stimulate demand", profitDelta: baseProfitDelta * 2, runwayDelta: baseRunwayDelta, riskDelta: baseRiskDelta },
        { day: 3, action: "Re-engage dormant customers (email/call)", profitDelta: baseProfitDelta * 2, runwayDelta: baseRunwayDelta, riskDelta: baseRiskDelta },
        { day: 4, action: "Test +10% price on new customers only", profitDelta: baseProfitDelta * 2, runwayDelta: baseRunwayDelta, riskDelta: baseRiskDelta },
        { day: 5, action: "Increase conversion: simplify checkout or CTA", profitDelta: baseProfitDelta * 1.5, runwayDelta: baseRunwayDelta, riskDelta: baseRiskDelta },
        { day: 6, action: "Add upsell/cross-sell to top product", profitDelta: baseProfitDelta * 2, runwayDelta: baseRunwayDelta, riskDelta: baseRiskDelta },
        { day: 7, action: "Run referral or loyalty promo", profitDelta: baseProfitDelta, runwayDelta: baseRunwayDelta, riskDelta: baseRiskDelta },
        { day: 8, action: "Focus sales on highest-margin segments", profitDelta: baseProfitDelta * 2, runwayDelta: baseRunwayDelta, riskDelta: baseRiskDelta },
        { day: 9, action: "Reduce sales cycle: offer trial or demo", profitDelta: baseProfitDelta * 1.5, runwayDelta: baseRunwayDelta, riskDelta: baseRiskDelta },
        { day: 10, action: "Launch new channel (e.g. Amazon, partner)", profitDelta: baseProfitDelta, runwayDelta: baseRunwayDelta, riskDelta: baseRiskDelta },
        { day: 11, action: "Revisit marketing spend allocation", profitDelta: baseProfitDelta, runwayDelta: baseRunwayDelta, riskDelta: baseRiskDelta },
        { day: 12, action: "Benchmark conversion vs industry", profitDelta: 0, runwayDelta: 0, riskDelta: baseRiskDelta },
        { day: 13, action: "Set 14-day revenue target by segment", profitDelta: 0, runwayDelta: 0, riskDelta: baseRiskDelta },
        { day: 14, action: "Review: revenue trend and leading indicators", profitDelta: 0, runwayDelta: 0, riskDelta: baseRiskDelta }
      );
  }

  return actions.map((a) => ({
    day: a.day,
    owner: "Founder",
    action: a.action,
    profitDelta: Math.round(a.profitDelta),
    runwayDelta: Math.round(a.runwayDelta * 10) / 10,
    riskScoreDelta: Math.round(a.riskDelta),
  }));
}
