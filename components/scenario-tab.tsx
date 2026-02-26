"use client";

import { useState, useEffect } from "react";
import { Slider } from "@/components/ui/slider";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MetricCard } from "@/components/metric-card";
import { ProfitComparisonChart } from "@/components/charts/profit-comparison-chart";
import { RiskIndexBanner } from "@/components/risk-index-banner";
import { formatCurrency } from "@/lib/utils";
import {
  computeBaseline,
  computeScenario,
  computeTopDrivers,
  computeConfidence,
  formatRunway,
  type BaselineInput,
  type ScenarioInput,
} from "@/lib/finance";

export type ScenarioState = {
  priceChangePct: number;
  conversionChangePct: number;
  cogsChangePct: number;
  variableCostsChangePct: number;
  marketingDelta: number;
  headcountDelta: number;
  fixedCostsDelta: number;
};

const RESET_SCENARIO: ScenarioState = {
  priceChangePct: 0,
  conversionChangePct: 0,
  cogsChangePct: 0,
  variableCostsChangePct: 0,
  marketingDelta: 0,
  headcountDelta: 0,
  fixedCostsDelta: 0,
};

const QUICK_CHIPS: { label: string; apply: (s: ScenarioState) => ScenarioState }[] = [
  { label: "Revenue -10%", apply: (s) => ({ ...s, priceChangePct: s.priceChangePct - 10 }) },
  { label: "Revenue +10%", apply: (s) => ({ ...s, priceChangePct: s.priceChangePct + 10 }) },
  { label: "COGS +5%", apply: (s) => ({ ...s, cogsChangePct: s.cogsChangePct + 5 }) },
  { label: "COGS -5%", apply: (s) => ({ ...s, cogsChangePct: s.cogsChangePct - 5 }) },
  { label: "Fixed Costs +$2k", apply: (s) => ({ ...s, fixedCostsDelta: s.fixedCostsDelta + 2000 }) },
  { label: "Variable Costs -5%", apply: (s) => ({ ...s, variableCostsChangePct: s.variableCostsChangePct - 5 }) },
];

const STRESS_TEST_CHIPS: { label: string; overlay: Partial<ScenarioState> }[] = [
  { label: "Revenue -20% shock", overlay: { priceChangePct: -20 } },
  { label: "COGS +10% spike", overlay: { cogsChangePct: 10 } },
  { label: "Conversion -15%", overlay: { conversionChangePct: -15 } },
  { label: "Fixed +$2k", overlay: { fixedCostsDelta: 2000 } },
];

function stressOverlayEquals(a: Partial<ScenarioState> | null, b: Partial<ScenarioState> | null): boolean {
  if (!a || !b) return a === b;
  return (
    (a.priceChangePct ?? 0) === (b.priceChangePct ?? 0) &&
    (a.conversionChangePct ?? 0) === (b.conversionChangePct ?? 0) &&
    (a.cogsChangePct ?? 0) === (b.cogsChangePct ?? 0) &&
    (a.fixedCostsDelta ?? 0) === (b.fixedCostsDelta ?? 0)
  );
}

export type RescuePlanItem = {
  name: string;
  recommendations: {
    priceChangePct: number;
    conversionChangePct: number;
    cogsChangePct: number;
    marketingDeltaUsd: number;
    headcountDeltaUsd: number;
  };
  rationale: string[];
  guardrails: string[];
  profitDelta: number;
  runwayDelta: number | null;
};

export type RescuePlan = {
  plans: RescuePlanItem[];
};

interface ScenarioTabProps {
  baseline: BaselineInput;
  scenario: ScenarioState;
  onScenarioChange: (scenario: ScenarioState) => void;
  onGenerateBrief: () => void;
  generating?: boolean;
  onProposeRescue?: () => Promise<void>;
  rescuePlan?: RescuePlan | null;
  rescueLoading?: boolean;
  onUsePlanAndBrief?: (scenario: ScenarioState) => void;
}

export function ScenarioTab({
  baseline,
  scenario,
  onScenarioChange,
  onGenerateBrief,
  generating,
  onProposeRescue,
  rescuePlan,
  rescueLoading,
  onUsePlanAndBrief,
}: ScenarioTabProps) {
  const [selectedPlanIdx, setSelectedPlanIdx] = useState<number | null>(null);
  const [stressOverlay, setStressOverlay] = useState<Partial<ScenarioState> | null>(null);

  useEffect(() => {
    if (rescuePlan?.plans?.length) setSelectedPlanIdx(0);
  }, [rescuePlan]);

  const effectiveScenario: ScenarioState = stressOverlay
    ? {
        priceChangePct: scenario.priceChangePct + (stressOverlay.priceChangePct ?? 0),
        conversionChangePct: scenario.conversionChangePct + (stressOverlay.conversionChangePct ?? 0),
        cogsChangePct: scenario.cogsChangePct + (stressOverlay.cogsChangePct ?? 0),
        variableCostsChangePct: scenario.variableCostsChangePct + (stressOverlay.variableCostsChangePct ?? 0),
        marketingDelta: scenario.marketingDelta + (stressOverlay.marketingDelta ?? 0),
        headcountDelta: scenario.headcountDelta + (stressOverlay.headcountDelta ?? 0),
        fixedCostsDelta: scenario.fixedCostsDelta + (stressOverlay.fixedCostsDelta ?? 0),
      }
    : scenario;

  const baselineMetrics = computeBaseline(baseline);
  const scenarioInput: ScenarioInput = {
    ...baseline,
    ...effectiveScenario,
  };
  const scenarioMetrics = computeScenario(scenarioInput);

  const profitDelta = scenarioMetrics.profit2 - baselineMetrics.profit;
  const profitDeltaPct =
    baselineMetrics.profit !== 0
      ? (profitDelta / Math.abs(baselineMetrics.profit)) * 100
      : 0;
  const gmDelta =
    scenarioMetrics.grossMarginPct2 != null && baselineMetrics.grossMarginPct != null
      ? scenarioMetrics.grossMarginPct2 - baselineMetrics.grossMarginPct
      : null;
  const runwayDelta =
    scenarioMetrics.runway2 != null && baselineMetrics.runway != null
      ? scenarioMetrics.runway2 - baselineMetrics.runway
      : null;
  const runwayDisplay =
    scenarioMetrics.profit2 > 0
      ? "∞"
      : formatRunway(scenarioMetrics.runway2, scenarioMetrics.burn2, baseline.cashOnHand);

  const topDrivers = computeTopDrivers(baseline);
  const confidence = computeConfidence(baseline, scenario);

  const update = (key: keyof ScenarioState, value: number) => {
    if (stressOverlay) setStressOverlay(null);
    onScenarioChange({ ...scenario, [key]: value });
  };

  const signalVariant =
    scenarioMetrics.decisionSignal === "green"
      ? "success"
      : scenarioMetrics.decisionSignal === "red"
        ? "danger"
        : "warning";

  return (
    <div className="space-y-6" id="scenario">
      <RiskIndexBanner baseline={baseline} />

      <div className="sticky top-0 z-10 -mx-2 flex flex-wrap gap-4 rounded-md border bg-background/95 px-4 py-3 backdrop-blur">
        <div>
          <p className="text-xs font-medium text-muted-foreground">Levers applied</p>
          <p className="text-sm">
            Price {scenario.priceChangePct}% · Conv {scenario.conversionChangePct}% · COGS {scenario.cogsChangePct}% · Mkt ${scenario.marketingDelta.toLocaleString()} · HC ${scenario.headcountDelta.toLocaleString()}
          </p>
        </div>
        <div className="border-l pl-4">
          <p className="text-xs font-medium text-muted-foreground">Outcomes</p>
          <p className="text-sm">
            Profit Δ {profitDelta >= 0 ? "+" : ""}{formatCurrency(profitDelta)} · GM Δ {gmDelta != null ? `${gmDelta >= 0 ? "+" : ""}${gmDelta.toFixed(1)}pp` : "—"} · Runway {runwayDisplay}
            {runwayDelta != null && scenarioMetrics.profit2 <= 0 && (
              <span className="text-muted-foreground"> (Δ {runwayDelta >= 0 ? "+" : ""}{runwayDelta.toFixed(1)} mo)</span>
            )}
          </p>
        </div>
        <div className="border-l pl-4">
          <p className="text-xs font-medium text-muted-foreground">Confidence</p>
          <p className="text-sm">
            <Badge variant={confidence === "high" ? "success" : confidence === "medium" ? "warning" : "secondary"}>
              {confidence === "high" ? "High" : confidence === "medium" ? "Med" : "Low"}
            </Badge>
            {confidence === "high" && " — Small deltas, all inputs provided"}
            {confidence === "low" && " — Extreme deltas or low revenue"}
          </p>
        </div>
      </div>

      {topDrivers.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <span className="text-sm font-medium">Top drivers:</span>
          {topDrivers.map((d) => (
            <Badge key={d.label} variant="outline">
              {d.label} {d.pct.toFixed(0)}%
            </Badge>
          ))}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Stress Test</CardTitle>
          <p className="text-sm text-muted-foreground">
            Apply a shock on top of current sliders — temporary overlay
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {STRESS_TEST_CHIPS.map((chip) => (
              <Button
                key={chip.label}
                variant="outline"
                size="sm"
                onClick={() =>
                  setStressOverlay((prev) =>
                    stressOverlayEquals(prev, chip.overlay) ? null : chip.overlay
                  )
                }
              >
                {chip.label}
              </Button>
            ))}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setStressOverlay(null)}
            >
              Reset stress test
            </Button>
          </div>
          {stressOverlay && (
            <p className="text-xs text-amber-600 dark:text-amber-400">
              Stress test active — KPIs below reflect scenario + overlay. Reset to clear.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">One-click what-if</CardTitle>
          <p className="text-sm text-muted-foreground">
            Apply a scenario and see instant profit, margin, and runway impact
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {QUICK_CHIPS.map((chip) => (
              <Button
                key={chip.label}
                variant="outline"
                size="sm"
                onClick={() => {
                  setStressOverlay(null);
                  onScenarioChange(chip.apply(scenario));
                }}
              >
                {chip.label}
              </Button>
            ))}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setStressOverlay(null);
                onScenarioChange(RESET_SCENARIO);
              }}
            >
              Reset scenarios
            </Button>
          </div>
          <div className="flex flex-wrap gap-4 text-sm">
            <span>
              <strong>Profit Δ:</strong>{" "}
              {profitDelta >= 0 ? "+" : ""}
              {formatCurrency(profitDelta)} ({profitDeltaPct >= 0 ? "+" : ""}
              {profitDeltaPct.toFixed(0)}%)
            </span>
            <span>
              <strong>Gross margin Δ:</strong>{" "}
              {gmDelta != null ? `${gmDelta >= 0 ? "+" : ""}${gmDelta.toFixed(1)} pp` : "—"}
            </span>
            <span>
              <strong>Runway:</strong> {runwayDisplay}
              {runwayDelta != null && scenarioMetrics.profit2 <= 0 && (
                <span className="text-muted-foreground ml-1">
                  ({runwayDelta >= 0 ? "+" : ""}
                  {runwayDelta.toFixed(1)} mo)
                </span>
              )}
            </span>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="space-y-2">
          <label className="text-sm font-medium">Price Change %</label>
          <Slider
            value={[scenario.priceChangePct]}
            onValueChange={([v]) => update("priceChangePct", v)}
            min={-50}
            max={50}
            step={1}
          />
          <p className="text-xs text-muted-foreground">{scenario.priceChangePct}%</p>
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium">Conversion Change %</label>
          <Slider
            value={[scenario.conversionChangePct]}
            onValueChange={([v]) => update("conversionChangePct", v)}
            min={-50}
            max={50}
            step={1}
          />
          <p className="text-xs text-muted-foreground">{scenario.conversionChangePct}%</p>
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium">COGS Change %</label>
          <Slider
            value={[scenario.cogsChangePct]}
            onValueChange={([v]) => update("cogsChangePct", v)}
            min={-50}
            max={50}
            step={1}
          />
          <p className="text-xs text-muted-foreground">{scenario.cogsChangePct}%</p>
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium">Marketing Delta ($)</label>
          <Slider
            value={[scenario.marketingDelta]}
            onValueChange={([v]) => update("marketingDelta", v)}
            min={-20000}
            max={20000}
            step={500}
          />
          <p className="text-xs text-muted-foreground">
            ${scenario.marketingDelta.toLocaleString()}
          </p>
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium">Headcount Delta ($)</label>
          <Slider
            value={[scenario.headcountDelta]}
            onValueChange={([v]) => update("headcountDelta", v)}
            min={-50000}
            max={50000}
            step={500}
          />
          <p className="text-xs text-muted-foreground">
            ${scenario.headcountDelta.toLocaleString()}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium">Decision Signal:</span>
          <Badge variant={signalVariant}>
            {scenarioMetrics.decisionSignal.toUpperCase()}
          </Badge>
        </div>
        <div className="flex items-center gap-2">
          {onProposeRescue && (
            <Button
              variant="outline"
              onClick={onProposeRescue}
              disabled={rescueLoading}
            >
              {rescueLoading ? (
                <>
                  <span className="mr-2 size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  Proposing 3 plans…
                </>
              ) : (
                "Let AI Propose Rescue Plan"
              )}
            </Button>
          )}
          <Button onClick={onGenerateBrief} disabled={generating}>
            {generating ? "Generating…" : "Generate Decision Brief"}
          </Button>
        </div>
      </div>

      {rescuePlan?.plans?.length ? (
        <div className="space-y-4">
          <p className="text-sm font-medium">Choose a rescue plan</p>
          <div className="grid gap-4 sm:grid-cols-3">
            {rescuePlan.plans.map((plan, idx) => (
              <Card
                key={plan.name}
                className={`cursor-pointer transition-colors ${
                  selectedPlanIdx === idx ? "ring-2 ring-primary" : "hover:bg-muted/50"
                }`}
                onClick={() => setSelectedPlanIdx(idx)}
              >
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">{plan.name}</CardTitle>
                  <div className="text-sm text-muted-foreground">
                    Profit Δ: {plan.profitDelta >= 0 ? "+" : ""}{formatCurrency(plan.profitDelta)}
                    {plan.runwayDelta != null && (
                      <span className="ml-2">
                        Runway Δ: {plan.runwayDelta >= 0 ? "+" : ""}{plan.runwayDelta.toFixed(1)} mo
                      </span>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="space-y-2 pt-0">
                  {plan.rationale.length > 0 && (
                    <ul className="list-disc list-inside text-xs text-muted-foreground">
                      {plan.rationale.map((r, i) => (
                        <li key={i}>{r}</li>
                      ))}
                    </ul>
                  )}
                  {plan.guardrails.length > 0 && (
                    <p className="text-xs text-amber-600 dark:text-amber-400">
                      {plan.guardrails[0]}
                    </p>
                  )}
                  <Button
                    size="sm"
                    className="w-full mt-2"
                    onClick={(e) => {
                      e.stopPropagation();
                      const rec = plan.recommendations;
                      const newScenario: ScenarioState = {
                        ...scenario,
                        priceChangePct: rec.priceChangePct,
                        conversionChangePct: rec.conversionChangePct,
                        cogsChangePct: rec.cogsChangePct,
                        marketingDelta: rec.marketingDeltaUsd,
                        headcountDelta: rec.headcountDeltaUsd,
                      };
                      onScenarioChange(newScenario);
                      onUsePlanAndBrief?.(newScenario);
                    }}
                  >
                    Use this plan
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          title="Baseline Profit"
          value={formatCurrency(baselineMetrics.profit)}
        />
        <MetricCard
          title="Scenario Profit"
          value={formatCurrency(scenarioMetrics.profit2)}
          trend={
            scenarioMetrics.profit2 >= baselineMetrics.profit ? "up" : "down"
          }
        />
        <MetricCard
          title="Scenario Runway"
          value={formatRunway(scenarioMetrics.runway2, scenarioMetrics.burn2, baseline.cashOnHand)}
        />
        <MetricCard
          title="Breakeven Revenue"
          value={
            baselineMetrics.breakevenImpossible
              ? "Impossible"
              : baselineMetrics.breakevenRevenue != null
                ? formatCurrency(baselineMetrics.breakevenRevenue)
                : "N/A"
          }
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Profit Comparison</CardTitle>
          <p className="text-sm text-muted-foreground">
            Baseline vs Scenario
          </p>
        </CardHeader>
        <CardContent>
          <ProfitComparisonChart
            baselineProfit={baselineMetrics.profit}
            scenarioProfit={scenarioMetrics.profit2}
          />
        </CardContent>
      </Card>
    </div>
  );
}
