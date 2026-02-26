export interface PromptContext {
  baseline: {
    revenue: number;
    cogs: number;
    fixedCosts: number;
    variableCosts: number;
    cashOnHand: number;
    profit: number;
    totalCosts: number;
    grossMarginPct: number | null;
    netMarginPct: number | null;
    burn: number;
    runway: number | null;
    runwayDays: number | null;
    breakevenRevenue: number | null;
    breakevenImpossible?: boolean;
    topDrivers?: string;
  };
  scenario: {
    profit2: number;
    runway2: number | null;
    decisionSignal: string;
    priceChangePct: number;
    conversionChangePct: number;
    cogsChangePct: number;
    marketingDelta: number;
    headcountDelta: number;
  };
  macro?: {
    inflation_yoy_pct: number;
    fed_funds_rate_pct: number;
    unemployment_rate_pct: number;
    unavailable: boolean;
  };
  news?: { title: string; url: string }[] | { unavailable: true };
  fx?: {
    currency: string;
    rate: number;
    trend_pct_30d: number;
    unavailable: boolean;
  };
  riskTolerance: string;
  timeHorizon: string;
  decisionStatement: string;
  industryPreset?: string;
  industryKeywords?: string;
}

export function buildPrompt(ctx: PromptContext): string {
  const parts: string[] = [
    "You are a strategic advisor for US small businesses. Generate a Decision Brief as valid JSON only. No markdown, no code blocks, no extra text.",
    "",
    "## Business Baseline",
    `Revenue: $${ctx.baseline.revenue.toLocaleString()}`,
    `COGS: $${ctx.baseline.cogs.toLocaleString()}`,
    `Fixed Costs: $${ctx.baseline.fixedCosts.toLocaleString()}`,
    `Variable Costs: $${ctx.baseline.variableCosts.toLocaleString()}`,
    `Cash on Hand: $${ctx.baseline.cashOnHand.toLocaleString()}`,
    `Profit: $${ctx.baseline.profit.toLocaleString()}`,
    `Gross Margin: ${ctx.baseline.grossMarginPct != null ? ctx.baseline.grossMarginPct.toFixed(1) + "%" : "N/A"}`,
    `Net Margin: ${ctx.baseline.netMarginPct != null ? ctx.baseline.netMarginPct.toFixed(1) + "%" : "N/A"}`,
    `Burn: $${ctx.baseline.burn.toLocaleString()}/mo`,
    `Runway: ${ctx.baseline.runway != null ? ctx.baseline.runway.toFixed(1) + " months" : "N/A (positive cashflow)"}`,
    `Breakeven Revenue: ${ctx.baseline.breakevenRevenue != null ? "$" + ctx.baseline.breakevenRevenue.toLocaleString() : "N/A"}`,
    "",
    "## Scenario",
    `Profit (projected): $${ctx.scenario.profit2.toLocaleString()}`,
    `Runway (projected): ${ctx.scenario.runway2 != null ? ctx.scenario.runway2.toFixed(1) + " months" : "N/A"}`,
    `Decision Signal: ${ctx.scenario.decisionSignal}`,
    `Price change: ${ctx.scenario.priceChangePct}%`,
    `Conversion change: ${ctx.scenario.conversionChangePct}%`,
    `COGS change: ${ctx.scenario.cogsChangePct}%`,
    `Marketing delta: $${ctx.scenario.marketingDelta.toLocaleString()}`,
    `Headcount delta: $${ctx.scenario.headcountDelta.toLocaleString()}`,
    "",
    "## Context",
    `Risk Tolerance: ${ctx.riskTolerance}`,
    `Time Horizon: ${ctx.timeHorizon}`,
    `Decision Statement: ${ctx.decisionStatement}`,
    `Industry: ${ctx.industryPreset ?? "General"}${ctx.industryKeywords ? ` (${ctx.industryKeywords})` : ""}`,
  ];

  if (ctx.macro && !ctx.macro.unavailable) {
    parts.push(
      "",
      "## Macro (FRED)",
      `Inflation YoY: ${ctx.macro.inflation_yoy_pct.toFixed(1)}%`,
      `Fed Funds Rate: ${ctx.macro.fed_funds_rate_pct.toFixed(1)}%`,
      `Unemployment: ${ctx.macro.unemployment_rate_pct.toFixed(1)}%`
    );
  }

  if (ctx.news && !("unavailable" in ctx.news)) {
    parts.push("", "## Industry News");
    ctx.news.forEach((n) => parts.push(`- ${n.title}`));
  } else {
    parts.push("", "## Industry News", "No relevant local headlines found for your keywords; showing industry-level signals instead.");
  }

  if (ctx.fx && !ctx.fx.unavailable) {
    parts.push(
      "",
      "## FX (USD→" + ctx.fx.currency + ")",
      `Rate: ${ctx.fx.rate.toFixed(4)}`,
      `30d Trend: ${ctx.fx.trend_pct_30d.toFixed(2)}%`
    );
  }

  const runwayStr =
    ctx.baseline.runwayDays != null && ctx.baseline.runway != null && ctx.baseline.runway < 1
      ? `${ctx.baseline.runwayDays.toFixed(1)} days`
      : ctx.baseline.runway != null
        ? `${ctx.baseline.runway.toFixed(1)} months`
        : "N/A (positive cashflow)";

  parts.push(
    "",
    "## Output",
    "Return ONLY a valid JSON object. No markdown, no code blocks, no explanation.",
    "Use this schema exactly (numbers-first, no generic copy):",
    JSON.stringify({
      title: "string",
      situation: ["string", "string"],
      diagnosis: { top_drivers: "string", why_now: "string" },
      options: {
        a: { what: "string", upside: "string", risk: "string", kpi: "string" },
        b: { what: "string", upside: "string", risk: "string", kpi: "string" },
        c: { what: "string", upside: "string", risk: "string", kpi: "string" },
      },
      recommendation: "string (one sentence: Do X because Y with math)",
      action_plan_7day: [
        { step: "string", owner: "string", kpi: "string", expected_impact: "string" },
        "... 7 items",
      ],
      risks_mitigations: [
        { risk: "string", mitigation: "string", leading_indicator: "string" },
        "... 3 items",
      ],
    }),
    "",
    "1) situation: revenue, totalCosts, profit, burn, runway (" + runwayStr + "), gross margin, net margin.",
    "2) diagnosis: top cost/revenue drivers + 1-line why now.",
    "3) options: each with what/upside/risk/kpi.",
    "4) recommendation: one sentence with math.",
    "5) action_plan_7day: checklist with owner, kpi, expected_impact.",
    "6) risks_mitigations: risk + mitigation + leading indicator."
  );

  return parts.join("\n");
}
