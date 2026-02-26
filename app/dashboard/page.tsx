"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Sidebar } from "@/components/sidebar";
import { Button } from "@/components/ui/button";
import { Header } from "@/components/header";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SnapshotTab } from "@/components/snapshot-tab";
import { ScenarioTab, type RescuePlan } from "@/components/scenario-tab";
import { DecisionBriefTab } from "@/components/decision-brief-tab";
import { ActionPlanTab } from "@/components/action-plan-tab";
import { RiskRadarTab } from "@/components/risk-radar-tab";
import { ExportTab } from "@/components/export-tab";
import { getAnalyses, updateAnalysis, clearAllAnalyses } from "@/lib/storage";
import { computeBaseline } from "@/lib/finance";
import { getEffectiveIndustryQuery } from "@/lib/news/industryKeywords";
import type { DecisionBrief, BriefEvidence } from "@/lib/ai/schema";

function getIndustryQuery(ctx: { industryPreset?: string; industryKeywords?: string; industry?: string } | undefined): string {
  if (!ctx) return "small business OR economy";
  const preset = ctx.industryPreset ?? ctx.industry ?? "Retail";
  const kw = ctx.industryKeywords ?? "";
  return getEffectiveIndustryQuery(preset, kw || undefined);
}

const ENRICHMENT_CACHE_KEY = "decision-copilot-enrichment";
const ENRICHMENT_TTL_MS = 10 * 60 * 1000; // 10 min

export default function DashboardPage() {
  const router = useRouter();
  const [analysis, setAnalysis] = useState<ReturnType<typeof getAnalyses>[0] | null>(null);
  const [hasChecked, setHasChecked] = useState(false);
  const [brief, setBrief] = useState<DecisionBrief | null>(null);
  const [briefEvidence, setBriefEvidence] = useState<BriefEvidence | null>(null);
  const [macro, setMacro] = useState<{
    inflation_yoy_pct: number;
    fed_funds_rate_pct: number;
    unemployment_rate_pct: number;
    unavailable?: boolean;
    message?: string;
  } | null>(null);
  const [news, setNews] = useState<{
    unavailable?: boolean;
    items: { title: string; url: string; source?: string; publishedAt?: string }[];
    source?: "live" | "cached" | "fallback";
    fetchedAt?: number;
  } | null>(null);
  const [newsRefreshDisabled, setNewsRefreshDisabled] = useState(false);
  const [fx, setFx] = useState<{
    currency: string;
    rate: number;
    trend_pct_30d: number;
    unavailable?: boolean;
    message?: string;
  } | null>(null);
  const [loadingEnrichment, setLoadingEnrichment] = useState(false);
  const [enrichmentUpdatedAt, setEnrichmentUpdatedAt] = useState<number | null>(null);
  const [generating, setGenerating] = useState(false);
  const [rescueLoading, setRescueLoading] = useState(false);
  const [rescuePlan, setRescuePlan] = useState<RescuePlan | null>(null);
  const [rescueToast, setRescueToast] = useState(false);
  const [scenario, setScenario] = useState({
    priceChangePct: 0,
    conversionChangePct: 0,
    cogsChangePct: 0,
    variableCostsChangePct: 0,
    marketingDelta: 0,
    headcountDelta: 0,
    fixedCostsDelta: 0,
  });

  useEffect(() => {
    const analyses = getAnalyses();
    if (analyses.length === 0) {
      setHasChecked(true);
      return;
    }
    const latest = analyses[0];
    setAnalysis(latest);
    if (latest.scenario) {
      setScenario({
        priceChangePct: latest.scenario.priceChangePct ?? 0,
        conversionChangePct: latest.scenario.conversionChangePct ?? 0,
        cogsChangePct: latest.scenario.cogsChangePct ?? 0,
        variableCostsChangePct: (latest.scenario as { variableCostsChangePct?: number }).variableCostsChangePct ?? 0,
        marketingDelta: latest.scenario.marketingDelta ?? 0,
        headcountDelta: latest.scenario.headcountDelta ?? 0,
        fixedCostsDelta: (latest.scenario as { fixedCostsDelta?: number }).fixedCostsDelta ?? 0,
      });
    }
    if (latest.decisionBrief) {
      setBrief(latest.decisionBrief as DecisionBrief);
    }
    const ev = (latest as { briefEvidence?: BriefEvidence }).briefEvidence;
    if (ev) setBriefEvidence(ev);
    if (latest.macro) {
      setMacro(latest.macro as typeof macro);
    }
    if (latest.news && typeof latest.news === "object" && "items" in latest.news) {
      setNews(latest.news as typeof news);
    } else if (Array.isArray(latest.news) && latest.news.length > 0) {
      setNews({ unavailable: false, items: latest.news.map((n: { title?: string; url?: string }) => ({ title: n.title ?? "", url: n.url ?? "#", source: "", publishedAt: "" })) });
    }
    if (latest.fx) {
      setFx(latest.fx as typeof fx);
    }
    setHasChecked(true);
  }, []);

  useEffect(() => {
    if (!analysis) return;
    const industry = getIndustryQuery(analysis.context);
    const fxCurrency = "EUR";
    const cacheKey = `${ENRICHMENT_CACHE_KEY}:${industry}:${fxCurrency}`;

    const tryCache = () => {
      try {
        const raw = localStorage.getItem(cacheKey);
        if (!raw) return null;
        const { data, ts } = JSON.parse(raw);
        if (Date.now() - ts < ENRICHMENT_TTL_MS) return { data, ts };
      } catch {
        /* ignore */
      }
      return null;
    };

    const cached = tryCache();
    if (cached) {
      if (cached.data.macro) setMacro(cached.data.macro);
      if (cached.data.news) setNews(cached.data.news);
      if (cached.data.fx) setFx(cached.data.fx);
      setEnrichmentUpdatedAt(cached.ts);
    }

    setLoadingEnrichment(!cached);
    const hadCached = !!cached;

    fetch(`/api/enrichment?industry=${encodeURIComponent(industry)}&fx=${fxCurrency}`)
      .then((r) => r.json())
      .then((data) => {
        const result = {
          macro: data.macro ?? { inflation_yoy_pct: 0, fed_funds_rate_pct: 0, unemployment_rate_pct: 0, unavailable: true, message: "Macro unavailable" },
          news: data.news ?? { items: [], source: "fallback" as const, fetchedAt: Date.now() },
          fx: data.fx ?? { currency: "EUR", rate: 0, trend_pct_30d: 0, unavailable: true, message: "FX unavailable" },
        };
        const ts = Date.now();
        try {
          localStorage.setItem(cacheKey, JSON.stringify({ data: result, ts }));
        } catch {
          /* ignore */
        }
        setMacro(result.macro);
        setNews(result.news);
        setFx(result.fx);
        setEnrichmentUpdatedAt(ts);
      })
      .catch(() => {
        if (!hadCached) {
          setMacro(null);
          setNews({ items: [{ title: "News loading", url: "https://www.sba.gov", source: "Fallback" }], source: "fallback", fetchedAt: Date.now() });
          setFx(null);
        }
      })
      .finally(() => {
        setLoadingEnrichment(false);
      });
  }, [analysis?.id]);

  const handleUsePlanAndBrief = (newScenario: typeof scenario) => {
    setScenario(newScenario);
    if (analysis) {
      updateAnalysis(analysis.id, { scenario: newScenario });
      setAnalysis((prev) => (prev ? { ...prev, scenario: newScenario } : prev));
    }
    setRescueToast(true);
    setTimeout(() => setRescueToast(false), 3000);
    handleGenerateBrief(newScenario);
  };

  const handleScenarioChange = (s: typeof scenario) => {
    setScenario(s);
    if (analysis) {
      updateAnalysis(analysis.id, { scenario: s });
      setAnalysis((prev) => (prev ? { ...prev, scenario: s } : prev));
    }
  };

  const handleGenerateBrief = async (overrideScenario?: typeof scenario) => {
    if (!analysis) return;
    setGenerating(true);
    const scenarioToUse = overrideScenario ?? scenario;
    try {
      const baseline = analysis.baseline;

      const res = await fetch("/api/brief", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          baseline,
          scenario: scenarioToUse,
          industry: getIndustryQuery(analysis.context),
          industryPreset: analysis.context?.industryPreset ?? analysis.context?.industry ?? "Retail",
          industryKeywords: analysis.context?.industryKeywords ?? "",
          riskTolerance: analysis.context?.riskTolerance ?? "Moderate",
          timeHorizon: analysis.context?.timeHorizon ?? "6 months",
          decisionStatement:
            analysis.context?.decisionStatement ?? "Improve profitability",
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error ?? "Failed to generate brief");
      }

      const data = await res.json();
      setBrief(data.brief);
      setBriefEvidence(data.briefEvidence ?? null);
      if (data.macro) setMacro(data.macro);
      if (data.news) setNews(data.news);
      if (data.fx) setFx(data.fx);

      updateAnalysis(analysis.id, {
        scenario: scenarioToUse,
        decisionBrief: data.brief,
        briefEvidence: data.briefEvidence,
        macro: data.macro,
        news: data.news,
        fx: data.fx,
      });
      setAnalysis((prev) =>
        prev ? { ...prev, scenario: scenarioToUse, decisionBrief: data.brief, briefEvidence: data.briefEvidence, macro: data.macro, news: data.news, fx: data.fx } : prev
      );
      setScenario(scenarioToUse);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to generate brief");
    } finally {
      setGenerating(false);
    }
  };

  const handleRefreshNews = async () => {
    if (!analysis || newsRefreshDisabled) return;
    setNewsRefreshDisabled(true);
    setTimeout(() => setNewsRefreshDisabled(false), 10000);
    try {
      const industry = getIndustryQuery(analysis.context);
      const res = await fetch(`/api/news?industry=${encodeURIComponent(industry)}&refresh=1`);
      const data = await res.json();
      setNews({ items: data.items ?? [], source: data.source ?? "fallback", fetchedAt: data.fetchedAt ?? Date.now() });
      setEnrichmentUpdatedAt(data.fetchedAt ?? Date.now());
    } catch {
      /* keep existing news */
    }
  };

  const handleProposeRescue = async () => {
    if (!analysis) return;
    setRescueLoading(true);
    setRescuePlan(null);
    try {
      const baseline = analysis.baseline;
      const ctx = analysis.context;
      const res = await fetch("/api/rescue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          baseline,
          context: {
            industry: getIndustryQuery(ctx),
            timeHorizon: ctx?.timeHorizon ?? "6 months",
            riskTolerance: ctx?.riskTolerance ?? "Moderate",
            decisionStatement: ctx?.decisionStatement ?? "Improve profitability",
          },
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error ?? "Failed to get rescue plan");
      }
      const data = await res.json();
      setRescuePlan({ plans: data.plans ?? [] });
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to get rescue plan");
    } finally {
      setRescueLoading(false);
    }
  };

  if (!hasChecked) {
    return (
      <div className="flex h-screen">
        <Sidebar />
        <div className="flex flex-1 items-center justify-center">
          <p className="text-muted-foreground">Loading…</p>
        </div>
      </div>
    );
  }

  if (!analysis) {
    return (
      <div className="flex h-screen">
        <Sidebar />
        <div className="flex flex-1 items-center justify-center p-6">
          <div className="flex flex-col items-center gap-4 rounded-lg border bg-card p-8 shadow-sm">
            <p className="text-lg font-medium">No analysis yet</p>
            <p className="text-sm text-muted-foreground">
              Complete the onboarding to create your first analysis.
            </p>
            <Link
              href="/"
              className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              Start analysis
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const baseline = analysis.baseline;
  const metrics = computeBaseline(baseline);

  return (
    <div className="flex h-screen">
      <Sidebar />
      <div className="flex flex-1 flex-col overflow-hidden">
        <Header
          title="Business Survival Engine"
          subtitle="Predict collapse risk. Stress-test decisions. Generate a recovery plan."
          actions={
            <>
              <Link
                href="/"
                className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-background px-3 text-sm font-medium hover:bg-accent hover:text-accent-foreground"
              >
                Edit Inputs
              </Link>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  if (window.confirm("Reset analysis?")) {
                    clearAllAnalyses();
                    router.push("/");
                  }
                }}
              >
                Reset
              </Button>
            </>
          }
        />
        <main className="flex-1 overflow-y-auto p-6">
          <Tabs defaultValue="snapshot" className="space-y-4">
            <TabsList className="grid w-full grid-cols-6 lg:w-auto lg:inline-grid">
              <TabsTrigger value="snapshot">Snapshot</TabsTrigger>
              <TabsTrigger value="scenario">Scenario Lab</TabsTrigger>
              <TabsTrigger value="brief">Decision Brief</TabsTrigger>
              <TabsTrigger value="action">Action Plan</TabsTrigger>
              <TabsTrigger value="risk">Risk Radar</TabsTrigger>
              <TabsTrigger value="export">Export</TabsTrigger>
            </TabsList>
            <TabsContent value="snapshot">
              <SnapshotTab
                baseline={baseline}
                metrics={metrics}
                riskTolerance={analysis.context?.riskTolerance ?? "Moderate"}
                macro={macro}
                news={news}
                fx={fx}
                enrichmentLoading={loadingEnrichment}
                enrichmentUpdatedAt={enrichmentUpdatedAt}
                onRefreshNews={handleRefreshNews}
                newsRefreshDisabled={newsRefreshDisabled}
              />
            </TabsContent>
            <TabsContent value="scenario">
              {rescueToast && (
                <div className="mb-4 rounded-md border bg-muted/50 px-4 py-2 text-sm">
                  Rescue plan applied
                </div>
              )}
              <ScenarioTab
                baseline={baseline}
                scenario={scenario}
                onScenarioChange={handleScenarioChange}
                onGenerateBrief={() => handleGenerateBrief()}
                generating={generating}
                onProposeRescue={handleProposeRescue}
                rescuePlan={rescuePlan}
                rescueLoading={rescueLoading}
                onUsePlanAndBrief={handleUsePlanAndBrief}
              />
            </TabsContent>
            <TabsContent value="brief">
              <DecisionBriefTab
                brief={brief}
                briefEvidence={briefEvidence}
                baseline={baseline}
                riskTolerance={analysis.context?.riskTolerance ?? "Moderate"}
                loading={generating}
              />
            </TabsContent>
            <TabsContent value="action">
              <ActionPlanTab brief={brief} />
            </TabsContent>
            <TabsContent value="risk">
              <RiskRadarTab brief={brief} baseline={baseline} />
            </TabsContent>
            <TabsContent value="export">
              <ExportTab analysis={analysis} brief={brief} briefEvidence={briefEvidence} />
            </TabsContent>
          </Tabs>
        </main>
      </div>
    </div>
  );
}
