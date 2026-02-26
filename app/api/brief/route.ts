import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";
import { DecisionBriefSchema, type BriefEvidence } from "@/lib/ai/schema";
import { buildPrompt } from "@/lib/ai/prompt";
import { computeBaseline, computeScenario, computeTopDrivers } from "@/lib/finance";
import { fetchFredData } from "@/lib/macro/fred";
import { fetchNews } from "@/lib/news/fetcher";
import { fetchFrankfurterData } from "@/lib/fx/frankfurter";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      baseline,
      scenario,
      riskTolerance = "Moderate",
      timeHorizon = "6 months",
      decisionStatement = "Improve profitability",
      industry = "small business",
      industryPreset,
      industryKeywords,
      fxCurrency = "EUR",
    } = body;

    if (!baseline || !scenario) {
      return NextResponse.json(
        { error: "baseline and scenario required" },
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

    const [macro, newsResult, fx] = await Promise.all([
      fetchFredData(process.env.FRED_API_KEY),
      fetchNews(industry),
      fetchFrankfurterData(fxCurrency),
    ]);

    const scenarioInput = { ...baseline, ...scenario };
    const scenarioMetrics = computeScenario(scenarioInput);
    const baselineMetrics = computeBaseline(baseline);

    const newsItems = newsResult.items ?? [];
    const topDrivers = computeTopDrivers(baseline);
    const promptContext = {
      baseline: {
        ...baseline,
        profit: baselineMetrics.profit,
        totalCosts: baseline.cogs + baseline.fixedCosts + baseline.variableCosts,
        grossMarginPct: baselineMetrics.grossMarginPct,
        netMarginPct: baselineMetrics.netMarginPct,
        burn: baselineMetrics.burn,
        runway: baselineMetrics.runway,
        runwayDays: baselineMetrics.runwayDays,
        breakevenRevenue: baselineMetrics.breakevenRevenue,
        breakevenImpossible: baselineMetrics.breakevenImpossible,
        topDrivers: topDrivers.map((d) => `${d.label} ${d.pct.toFixed(0)}%`).join(", "),
      },
      scenario: {
        ...scenario,
        profit2: scenarioMetrics.profit2,
        runway2: scenarioMetrics.runway2,
        decisionSignal: scenarioMetrics.decisionSignal,
      },
      macro: macro.unavailable ? undefined : macro,
      news: newsItems.length > 0 ? newsItems : undefined,
      fx: fx.unavailable ? undefined : fx,
      riskTolerance,
      timeHorizon,
      decisionStatement,
      industryPreset: industryPreset ?? industry ?? "Retail",
      industryKeywords: industryKeywords ?? "",
    };

    const prompt = buildPrompt(promptContext);
    const model = process.env.OPENAI_MODEL || "gpt-4o";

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
    });

    const raw = completion.choices[0]?.message?.content?.trim();
    if (!raw) {
      return NextResponse.json(
        { error: "Empty response from OpenAI" },
        { status: 500 }
      );
    }

    let parsed: unknown;
    try {
      const cleaned = raw.replace(/^```json\s*/i, "").replace(/\s*```$/i, "");
      parsed = JSON.parse(cleaned);
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON from OpenAI", raw: raw.slice(0, 500) },
        { status: 500 }
      );
    }

    const result = DecisionBriefSchema.safeParse(parsed);
    if (!result.success) {
      return NextResponse.json(
        {
          error: "Schema validation failed",
          details: result.error.flatten(),
        },
        { status: 500 }
      );
    }

    const newsPayload = {
      unavailable: false,
      items: newsItems.map((a: { title?: string; url?: string; source?: string; publishedAt?: string }) => ({
        title: a.title ?? "",
        url: a.url ?? "#",
        source: a.source ?? "",
        publishedAt: a.publishedAt ?? "",
      })),
      source: newsResult.source,
      fetchedAt: newsResult.fetchedAt,
    };

    const profitDelta = scenarioMetrics.profit2 - baselineMetrics.profit;
    const runwayDelta =
      scenarioMetrics.runway2 != null && baselineMetrics.runway != null
        ? scenarioMetrics.runway2 - baselineMetrics.runway
        : scenarioMetrics.runway2;

    const completeness =
      (newsItems.length > 0 ? 1 : 0) +
      (macro.unavailable ? 0 : 1) +
      (fx.unavailable ? 0 : 1);
    const highVolatility =
      (baselineMetrics.runway != null && baselineMetrics.runway < 3) ||
      baselineMetrics.profit < 0;
    const confidence: BriefEvidence["confidence"] =
      completeness >= 2 && !highVolatility
        ? "high"
        : completeness >= 1
          ? "medium"
          : "low";

    const assumptions: string[] = [
      `Scenario applies: price ${scenario.priceChangePct}%, conversion ${scenario.conversionChangePct}%, COGS ${scenario.cogsChangePct}%, marketing $${scenario.marketingDelta?.toLocaleString() ?? 0}, headcount $${scenario.headcountDelta?.toLocaleString() ?? 0}`,
      `Projected impact: profit Δ $${profitDelta.toLocaleString()}, runway Δ ${runwayDelta != null ? runwayDelta.toFixed(1) + " mo" : "N/A"}`,
      `Evidence: ${newsItems.length} news items, ${macro.unavailable ? "no" : "live"} macro, ${fx.unavailable ? "no" : "live"} FX`,
    ];

    const briefEvidence: BriefEvidence = {
      scenarioDeltas: {
        priceChangePct: scenario.priceChangePct ?? 0,
        conversionChangePct: scenario.conversionChangePct ?? 0,
        cogsChangePct: scenario.cogsChangePct ?? 0,
        marketingDelta: scenario.marketingDelta ?? 0,
        headcountDelta: scenario.headcountDelta ?? 0,
        profitDelta,
        runwayDelta: typeof runwayDelta === "number" ? runwayDelta : null,
      },
      evidenceSources: {
        news: newsItems.map((n) => ({
          title: n.title ?? "",
          url: n.url ?? "#",
          publishedAt: n.publishedAt,
        })),
        macro: macro.unavailable
          ? undefined
          : {
              inflation_yoy_pct: macro.inflation_yoy_pct,
              fed_funds_rate_pct: macro.fed_funds_rate_pct,
              unemployment_rate_pct: macro.unemployment_rate_pct,
            },
      },
      assumptions,
      confidence,
    };

    return NextResponse.json({
      brief: result.data,
      briefEvidence,
      macro: macro.unavailable ? null : macro,
      news: newsPayload,
      fx: fx.unavailable ? null : fx,
    });
  } catch (err) {
    console.error("Brief API error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
}
