"use client";

import { useState, useEffect } from "react";
import { Loader2, ChevronDown, ChevronRight } from "lucide-react";
import { MetricCard } from "@/components/metric-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RevenueCostsChart } from "@/components/charts/revenue-costs-chart";
import { formatCurrency, formatPercent } from "@/lib/utils";
import { formatRunway, type BaselineMetrics } from "@/lib/finance";
import { RiskIndexBanner } from "@/components/risk-index-banner";
import {
  computeSurvivalMetrics,
  computeDriverContributions,
  generateRescuePlan,
} from "@/lib/survival";

function formatLastUpdated(ts: number | null, now: number): string {
  if (!ts || now === 0) return "";
  const mins = Math.floor((now - ts) / 60000);
  if (mins < 1) return "Last updated: just now";
  if (mins === 1) return "Last updated: 1 min ago";
  return `Last updated: ${mins} mins ago`;
}

interface SnapshotTabProps {
  baseline: {
    revenue: number;
    cogs: number;
    fixedCosts: number;
    variableCosts: number;
    cashOnHand: number;
  };
  metrics: BaselineMetrics;
  riskTolerance?: string;
  macro?: {
    inflation_yoy_pct: number;
    fed_funds_rate_pct: number;
    unemployment_rate_pct: number;
    unavailable?: boolean;
    message?: string;
  } | null;
  news?: { unavailable?: boolean; items: { title: string; url: string; source?: string; publishedAt?: string }[]; source?: "live" | "cached" | "fallback"; fetchedAt?: number } | null;
  onRefreshNews?: () => Promise<void>;
  newsRefreshDisabled?: boolean;
  fx?: { currency: string; rate: number; trend_pct_30d: number; unavailable?: boolean; message?: string } | null;
  enrichmentLoading?: boolean;
  enrichmentUpdatedAt?: number | null;
}

function formatTimeToFailure(days: number): string {
  if (days >= 9999) return "∞";
  return `${days} days`;
}

export function SnapshotTab({
  baseline,
  metrics,
  riskTolerance = "Moderate",
  macro,
  news,
  fx,
  enrichmentLoading = false,
  enrichmentUpdatedAt = null,
  onRefreshNews,
  newsRefreshDisabled,
}: SnapshotTabProps) {
  const [now, setNow] = useState(0);
  useEffect(() => setNow(Date.now()), []);
  const lastUpdated = formatLastUpdated(enrichmentUpdatedAt, now);

  const survivalInput = {
    revenue: baseline.revenue,
    cogs: baseline.cogs,
    fixedCosts: baseline.fixedCosts,
    variableCosts: baseline.variableCosts,
    cashOnHand: baseline.cashOnHand,
  };
  const survival = computeSurvivalMetrics(survivalInput);
  const drivers = computeDriverContributions(survivalInput, survival);
  const rescuePlan = generateRescuePlan(survivalInput, survival, riskTolerance);

  const [driversOpen, setDriversOpen] = useState(false);
  const [rescueOpen, setRescueOpen] = useState(false);

  return (
    <div className="space-y-6" id="snapshot">
      <RiskIndexBanner baseline={baseline} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <MetricCard
          title="Collapse Risk"
          value={`${survival.collapseRiskScore.toFixed(0)} (${survival.riskLabel})`}
          subtitle="0–100 scale"
        />
        <MetricCard
          title="Time-to-Failure"
          value={formatTimeToFailure(survival.timeToFailureDays)}
          subtitle="Days of runway"
        />
        <MetricCard
          title="Failure Mode"
          value={survival.failureMode}
          subtitle="Primary risk"
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <MetricCard
          title="Revenue"
          value={formatCurrency(baseline.revenue)}
          subtitle="Monthly"
        />
        <MetricCard
          title="Profit"
          value={formatCurrency(metrics.profit)}
          trend={metrics.profit >= 0 ? "up" : "down"}
        />
        <MetricCard
          title="Gross Margin"
          value={
            metrics.grossMarginPct != null
              ? formatPercent(metrics.grossMarginPct)
              : "N/A"
          }
        />
        <MetricCard
          title="Runway"
          value={formatRunway(metrics.runway, metrics.burn, baseline.cashOnHand)}
          subtitle={metrics.burn > 0 ? `Burn: ${formatCurrency(metrics.burn)}/mo` : undefined}
        />
        <MetricCard
          title="Breakeven Revenue"
          value={
            metrics.breakevenImpossible
              ? "Impossible"
              : metrics.breakevenRevenue != null
                ? formatCurrency(metrics.breakevenRevenue)
                : "N/A"
          }
        />
      </div>

      {metrics.breakevenImpossible && (
        <div className="rounded-md border border-amber-500/50 bg-amber-500/10 px-4 py-3 text-sm">
          <p className="font-medium">Breakeven impossible with current unit economics (contribution margin ≤ 0).</p>
          {metrics.requiredCostReductionPct != null && (
            <p className="mt-1">Required cost reduction: ~{metrics.requiredCostReductionPct.toFixed(0)}% of COGS + variable costs.</p>
          )}
          {metrics.requiredRevenueIncreasePct != null && metrics.requiredRevenueIncreasePct < 1000 && (
            <p className="mt-1">OR required revenue increase: ~{metrics.requiredRevenueIncreasePct.toFixed(0)}%.</p>
          )}
        </div>
      )}

      <Card>
        <CardHeader>
          <button
            type="button"
            className="flex w-full items-center justify-between text-left"
            onClick={() => setDriversOpen(!driversOpen)}
          >
            <CardTitle className="text-base">Early Warning Drivers</CardTitle>
            {driversOpen ? (
              <ChevronDown className="h-4 w-4 text-muted-foreground" />
            ) : (
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            )}
          </button>
        </CardHeader>
        {driversOpen && (
          <CardContent className="pt-0 space-y-3">
            {drivers.length > 0 ? (
              drivers.map((d) => (
                <div key={d.label} className="rounded border p-3 text-sm">
                  <p className="font-medium">
                    +{d.points} from {d.label}
                  </p>
                  <p className="text-muted-foreground mt-1">{d.explanation}</p>
                </div>
              ))
            ) : (
              <p className="text-sm text-muted-foreground">No high-risk drivers at current levels.</p>
            )}
          </CardContent>
        )}
      </Card>

      <Card>
        <CardHeader>
          <button
            type="button"
            className="flex w-full items-center justify-between text-left"
            onClick={() => setRescueOpen(!rescueOpen)}
          >
            <CardTitle className="text-base">Auto Rescue Plan (14-day)</CardTitle>
            {rescueOpen ? (
              <ChevronDown className="h-4 w-4 text-muted-foreground" />
            ) : (
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            )}
          </button>
        </CardHeader>
        {rescueOpen && (
          <CardContent className="pt-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="py-2 text-left font-medium">Day</th>
                    <th className="py-2 text-left font-medium">Owner</th>
                    <th className="py-2 text-left font-medium">Action</th>
                    <th className="py-2 text-left font-medium">Profit Δ</th>
                    <th className="py-2 text-left font-medium">Runway Δ</th>
                    <th className="py-2 text-left font-medium">Risk Δ</th>
                  </tr>
                </thead>
                <tbody>
                  {rescuePlan.map((r) => (
                    <tr key={r.day} className="border-b">
                      <td className="py-2">{r.day}</td>
                      <td className="py-2">{r.owner}</td>
                      <td className="py-2">{r.action}</td>
                      <td className="py-2">{r.profitDelta >= 0 ? "+" : ""}{formatCurrency(r.profitDelta)}</td>
                      <td className="py-2">{r.runwayDelta >= 0 ? "+" : ""}{r.runwayDelta} mo</td>
                      <td className="py-2">{r.riskScoreDelta >= 0 ? "+" : ""}{r.riskScoreDelta}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        )}
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Revenue vs Costs</CardTitle>
          <p className="text-sm text-muted-foreground">
            Monthly breakdown
          </p>
        </CardHeader>
        <CardContent>
          <RevenueCostsChart
            revenue={baseline.revenue}
            cogs={baseline.cogs}
            fixedCosts={baseline.fixedCosts}
            variableCosts={baseline.variableCosts}
          />
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              Macro (FRED)
              {enrichmentLoading && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
            </CardTitle>
            {lastUpdated && <p className="text-xs text-muted-foreground">{lastUpdated}</p>}
          </CardHeader>
          <CardContent>
            {macro && !macro.unavailable ? (
              <ul className="space-y-2 text-sm">
                <li>Inflation YoY: {macro.inflation_yoy_pct.toFixed(1)}%</li>
                <li>Fed Funds: {macro.fed_funds_rate_pct.toFixed(1)}%</li>
                <li>Unemployment: {macro.unemployment_rate_pct.toFixed(1)}%</li>
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">
                {macro?.message ?? "Add FRED_API_KEY for live data"}
              </p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              Industry News
              {enrichmentLoading && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
              {news?.source && (
                <span className={`text-xs font-normal px-2 py-0.5 rounded-full ${
                  news.source === "live" ? "bg-emerald-500/20 text-emerald-700 dark:text-emerald-400" :
                  news.source === "cached" ? "bg-amber-500/20 text-amber-700 dark:text-amber-400" :
                  "bg-muted text-muted-foreground"
                }`}>
                  {news.source === "live" ? "Live" : news.source === "cached" ? `Cached (${news.fetchedAt && now > 0 ? Math.floor((now - news.fetchedAt) / 60000) : 0}m ago)` : "Fallback"}
                </span>
              )}
            </CardTitle>
            <div className="flex items-center justify-between gap-2">
              {lastUpdated && <p className="text-xs text-muted-foreground">{lastUpdated}</p>}
              {onRefreshNews && (
                <button
                  type="button"
                  onClick={onRefreshNews}
                  disabled={newsRefreshDisabled}
                  className="text-xs font-medium text-primary hover:underline disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Refresh
                </button>
              )}
            </div>
          </CardHeader>
          <CardContent>
            {news && news.items && news.items.length > 0 ? (
              <>
                <p className="text-xs text-muted-foreground mb-3">
                  Signals affecting demand, costs, and risk.
                </p>
                <ul className="space-y-2 text-sm">
                  {news.items.slice(0, 3).map((n, i) => (
                    <li key={i}>
                      <a
                        href={n.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary hover:underline"
                      >
                        {n.title.slice(0, 60)}
                        {n.title.length > 60 ? "…" : ""}
                      </a>
                      {(n.source || n.publishedAt) && (
                        <span className="ml-1 text-xs text-muted-foreground">
                          {[n.source, n.publishedAt].filter(Boolean).join(" · ")}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                Loading news…
              </p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              FX (USD→{fx?.currency ?? "EUR"})
              {enrichmentLoading && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
            </CardTitle>
            {lastUpdated && <p className="text-xs text-muted-foreground">{lastUpdated}</p>}
          </CardHeader>
          <CardContent>
            {fx && !fx.unavailable ? (
              <ul className="space-y-2 text-sm">
                <li>Rate: {fx.rate.toFixed(4)}</li>
                <li>30d Trend: {fx.trend_pct_30d.toFixed(2)}%</li>
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">
                {fx?.message ?? "FX data unavailable"}
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
