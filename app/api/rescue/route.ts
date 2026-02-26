import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";
import { computeBaseline, computeScenario } from "@/lib/finance";

export const runtime = "nodejs";

const CLAMPS = {
  priceChangePct: { min: -30, max: 50 },
  conversionChangePct: { min: -20, max: 30 },
  cogsChangePct: { min: -30, max: 20 },
  marketingDeltaUsd: { min: -20000, max: 20000 },
  headcountDeltaUsd: { min: -50000, max: 50000 },
} as const;

function clamp<K extends keyof typeof CLAMPS>(key: K, value: number): number {
  const { min, max } = CLAMPS[key];
  return Math.max(min, Math.min(max, value));
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      baseline,
      context = {},
    }: {
      baseline: {
        revenue: number;
        cogs: number;
        fixedCosts: number;
        variableCosts: number;
        cashOnHand: number;
      };
      context?: {
        industry?: string;
        timeHorizon?: string;
        riskTolerance?: string;
        decisionStatement?: string;
      };
    } = body;

    if (!baseline) {
      return NextResponse.json(
        { error: "baseline required" },
        { status: 400 }
      );
    }

    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey?.trim()) {
      return NextResponse.json(
        { error: "OPENAI_API_KEY not configured" },
        { status: 500 }
      );
    }

    const openai = new OpenAI({ apiKey });
    const model = process.env.OPENAI_MODEL || "gpt-4o-mini";

    const industry = context.industry ?? "small business";
    const timeHorizon = context.timeHorizon ?? "6 months";
    const riskTolerance = context.riskTolerance ?? "Moderate";
    const decisionStatement =
      context.decisionStatement ?? "Improve profitability";

    const prompt = `You are a financial advisor for US small businesses. Given the baseline metrics below, propose THREE rescue plans: Conservative, Balanced, and Aggressive. Each plan should extend runway and improve profit within the time horizon and risk tolerance.

Baseline (monthly):
- Revenue: $${baseline.revenue?.toLocaleString() ?? 0}
- COGS: $${baseline.cogs?.toLocaleString() ?? 0}
- Fixed costs: $${baseline.fixedCosts?.toLocaleString() ?? 0}
- Variable costs: $${baseline.variableCosts?.toLocaleString() ?? 0}
- Cash on hand: $${baseline.cashOnHand?.toLocaleString() ?? 0}

Context:
- Industry: ${industry}
- Time horizon: ${timeHorizon}
- Risk tolerance: ${riskTolerance}
- Decision focus: ${decisionStatement}

Output a JSON object with exactly one key "plans" - an array of 3 objects in this order: Conservative, Balanced, Aggressive.
Each plan object must have:
- name: "Conservative" | "Balanced" | "Aggressive"
- recommendations: { priceChangePct, conversionChangePct, cogsChangePct, marketingDeltaUsd, headcountDeltaUsd } (all numbers)
- rationale: array of up to 2 short bullet points
- guardrails: array of up to 2 short cautions

Output ONLY valid JSON, no markdown or code blocks.`;

    const completion = await openai.chat.completions.create({
      model,
      messages: [
        {
          role: "system",
          content:
            "You output only valid JSON. No markdown, no code blocks, no explanation.",
        },
        { role: "user", content: prompt },
      ],
      temperature: 0.3,
      response_format: { type: "json_object" },
    });

    const raw = completion.choices[0]?.message?.content?.trim();
    if (!raw) {
      return NextResponse.json(
        { error: "Empty response from OpenAI" },
        { status: 500 }
      );
    }

    let parsed: { plans?: Array<{
      name?: string;
      recommendations?: Record<string, number>;
      rationale?: string[];
      guardrails?: string[];
    }> };
    try {
      const cleaned = raw.replace(/^```json\s*/i, "").replace(/\s*```$/i, "");
      parsed = JSON.parse(cleaned);
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON from OpenAI", raw: raw.slice(0, 500) },
        { status: 500 }
      );
    }

    const plans = Array.isArray(parsed.plans) ? parsed.plans : [];
    const names = ["Conservative", "Balanced", "Aggressive"];
    const result: Array<{
      name: string;
      recommendations: Record<string, number>;
      rationale: string[];
      guardrails: string[];
      profitDelta: number;
      runwayDelta: number | null;
    }> = [];

    for (let i = 0; i < 3; i++) {
      const p = plans[i] ?? {};
      const rec = p.recommendations ?? {};
      const recommendations = {
        priceChangePct: clamp("priceChangePct", typeof rec.priceChangePct === "number" ? rec.priceChangePct : 0),
        conversionChangePct: clamp("conversionChangePct", typeof rec.conversionChangePct === "number" ? rec.conversionChangePct : 0),
        cogsChangePct: clamp("cogsChangePct", typeof rec.cogsChangePct === "number" ? rec.cogsChangePct : 0),
        marketingDeltaUsd: clamp("marketingDeltaUsd", typeof rec.marketingDeltaUsd === "number" ? rec.marketingDeltaUsd : 0),
        headcountDeltaUsd: clamp("headcountDeltaUsd", typeof rec.headcountDeltaUsd === "number" ? rec.headcountDeltaUsd : 0),
      };

      const scenarioInput = {
        ...baseline,
        priceChangePct: recommendations.priceChangePct,
        conversionChangePct: recommendations.conversionChangePct,
        cogsChangePct: recommendations.cogsChangePct,
        variableCostsChangePct: 0,
        marketingDelta: recommendations.marketingDeltaUsd,
        headcountDelta: recommendations.headcountDeltaUsd,
        fixedCostsDelta: 0,
      };
      const baselineMetrics = computeBaseline(baseline);
      const scenarioMetrics = computeScenario(scenarioInput);
      const profitDelta = scenarioMetrics.profit2 - baselineMetrics.profit;
      const runwayDelta =
        scenarioMetrics.runway2 != null && baselineMetrics.runway != null
          ? scenarioMetrics.runway2 - baselineMetrics.runway
          : scenarioMetrics.runway2 != null
            ? scenarioMetrics.runway2
            : null;

      result.push({
        name: names[i],
        recommendations,
        rationale: Array.isArray(p.rationale) ? p.rationale.slice(0, 2).filter((x): x is string => typeof x === "string") : [],
        guardrails: Array.isArray(p.guardrails) ? p.guardrails.slice(0, 2).filter((x): x is string => typeof x === "string") : [],
        profitDelta,
        runwayDelta: typeof runwayDelta === "number" ? runwayDelta : null,
      });
    }

    return NextResponse.json({ plans: result });
  } catch (err) {
    console.error("Rescue API error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
}
