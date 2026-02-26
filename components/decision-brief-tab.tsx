"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Copy, Check } from "lucide-react";
import type { DecisionBrief, BriefEvidence } from "@/lib/ai/schema";
import {
  computeSurvivalMetrics,
  computeDriverContributions,
  generateRescuePlan,
  type SurvivalMetrics,
} from "@/lib/survival";

function isNewBrief(b: unknown): b is DecisionBrief {
  return (
    b != null &&
    typeof b === "object" &&
    "title" in b &&
    ("situation" in b || "whats_happening" in b) &&
    "options" in b &&
    "action_plan_7day" in b
  );
}

interface DecisionBriefTabProps {
  brief: DecisionBrief | null;
  briefEvidence?: BriefEvidence | null;
  baseline?: { revenue: number; cogs: number; fixedCosts: number; variableCosts: number; cashOnHand: number };
  riskTolerance?: string;
  loading?: boolean;
}

function buildEmailSummary(
  brief: DecisionBrief,
  evidence?: BriefEvidence | null,
  survival?: { collapseRiskScore: number; timeToFailureDays: number; failureMode: string } | null
): string {
  const lines: string[] = [];
  if (survival) {
    lines.push(
      "COLLAPSE RISK SUMMARY",
      "---------------------",
      `Risk score: ${survival.collapseRiskScore.toFixed(0)}/100`,
      `Time-to-failure: ${survival.timeToFailureDays >= 9999 ? "∞" : survival.timeToFailureDays + " days"}`,
      `Failure mode: ${survival.failureMode}`,
      "",
      "NEXT 72 HOURS",
      "-------------",
      "(See 14-day recovery plan in full brief)",
      "",
    );
  }
  const situation = brief.situation ?? (brief as { whats_happening?: string[] }).whats_happening ?? [];
  const plan = brief.action_plan_7day;
  const planStr = plan.map((p, i) => {
    const item = typeof p === "string" ? p : (p as { step?: string }).step ?? "";
    return `${i + 1}. ${item}`;
  }).join("\n");

  lines.push(
    `Subject: Decision Brief – ${brief.title}`,
    "",
    "SITUATION",
    "---------",
    situation.map((s, i) => `${i + 1}. ${s}`).join("\n"),
    "",
    "DIAGNOSIS",
    "---------",
    brief.diagnosis?.top_drivers ? `Drivers: ${brief.diagnosis.top_drivers}` : "",
    brief.diagnosis?.why_now ? `Why now: ${brief.diagnosis.why_now}` : "",
    "",
    "OPTIONS",
    "-------",
    `A. ${typeof brief.options.a === "string" ? brief.options.a : (brief.options.a as { what?: string }).what}`,
    `B. ${typeof brief.options.b === "string" ? brief.options.b : (brief.options.b as { what?: string }).what}`,
    `C. ${typeof brief.options.c === "string" ? brief.options.c : (brief.options.c as { what?: string }).what}`,
    "",
    "RECOMMENDATION",
    "--------------",
    brief.recommendation,
    "",
    "7-DAY ACTION PLAN",
    "----------------",
    planStr,
    "",
    "RISKS & MITIGATIONS",
    "-------------------",
    ...(brief.risks_mitigations ?? []).map((r) => {
      const item = typeof r === "string" ? r : (r as { risk?: string; mitigation?: string });
      return typeof item === "string" ? `• ${item}` : `• ${item.risk}: ${item.mitigation}`;
    }),
  );
  if (evidence) {
    lines.push(
      "",
      "EVIDENCE & ASSUMPTIONS",
      "---------------------",
      `Confidence: ${evidence.confidence}`,
      ...evidence.assumptions.map((a) => `• ${a}`),
      "",
      "Sources:",
      ...evidence.evidenceSources.news.slice(0, 3).map((n) => `  - ${n.title} (${n.url})`)
    );
  }
  return lines.join("\n");
}

function buildEmailSummaryWithSurvival(
  brief: DecisionBrief,
  evidence: BriefEvidence | null | undefined,
  survival: SurvivalMetrics | null
): string {
  return buildEmailSummary(
    brief,
    evidence,
    survival ? { collapseRiskScore: survival.collapseRiskScore, timeToFailureDays: survival.timeToFailureDays, failureMode: survival.failureMode } : null
  );
}

export function DecisionBriefTab({ brief, briefEvidence, baseline, riskTolerance = "Moderate", loading }: DecisionBriefTabProps) {
  const [copied, setCopied] = useState(false);
  if (loading) {
    return (
      <div className="space-y-6" id="brief">
        <Card>
          <CardHeader>
            <div className="h-6 w-48 animate-pulse rounded bg-muted" />
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {[1, 2, 3, 4, 5].map((i) => (
                <div
                  key={i}
                  className="h-4 w-full animate-pulse rounded bg-muted"
                />
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!brief) {
    return (
      <div className="space-y-6" id="brief">
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <p className="text-muted-foreground">
              Run Scenario Lab and click &quot;Generate Decision Brief&quot; to see
              AI recommendations.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!isNewBrief(brief)) {
    return (
      <div className="space-y-6" id="brief">
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <p className="text-muted-foreground">
              This brief uses an older format. Generate a new brief to see the
              updated structure.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const survival = baseline
    ? computeSurvivalMetrics({
        ...baseline,
        marketingDelta: 0,
        headcountDelta: 0,
      })
    : null;
  const drivers = survival && baseline ? computeDriverContributions(baseline, survival) : [];
  const rescuePlan = survival && baseline ? generateRescuePlan(baseline, survival, riskTolerance) : [];

  return (
    <div className="space-y-6" id="brief">
      {survival && (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Collapse Risk Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <p className="text-sm">
                <strong>Risk score:</strong> {survival.collapseRiskScore.toFixed(0)}/100 ({survival.riskLabel}) ·{" "}
                <strong>Time-to-failure:</strong> {survival.timeToFailureDays >= 9999 ? "∞" : `${survival.timeToFailureDays} days`} ·{" "}
                <strong>Failure mode:</strong> {survival.failureMode}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Primary Failure Mode</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm">{survival.failureMode} — {survival.failureMode === "Cash Crunch" ? "Runway under 1 month; cash burn critical." : survival.failureMode === "Overhead Load" ? "Fixed costs exceed 60% of revenue." : survival.failureMode === "Margin Compression" ? "COGS exceed 70% of revenue." : "Revenue weakness; demand or pricing pressure."}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Next 72 Hours</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="list-disc space-y-1 pl-5 text-sm">
                {rescuePlan.slice(0, 3).map((r) => (
                  <li key={r.day}>Day {r.day}: {r.action}</li>
                ))}
              </ul>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">14-Day Recovery Plan</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-sm">
                {rescuePlan.map((r) => (
                  <li key={r.day} className="flex items-start gap-2">
                    <span className="font-medium shrink-0">Day {r.day}:</span>
                    <span>{r.action} {r.profitDelta !== 0 && `(Profit Δ ${r.profitDelta >= 0 ? "+" : ""}$${r.profitDelta.toLocaleString()})`}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </>
      )}

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div>
            <CardTitle className="text-xl">{brief.title}</CardTitle>
            {briefEvidence && (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Badge variant={briefEvidence.confidence === "high" ? "success" : briefEvidence.confidence === "medium" ? "warning" : "secondary"}>
                  Confidence: {briefEvidence.confidence}
                </Badge>
              </div>
            )}
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={async () => {
              const text = buildEmailSummaryWithSurvival(brief, briefEvidence, survival);
              await navigator.clipboard.writeText(text);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            }}
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? " Copied" : " Copy for email"}
          </Button>
        </CardHeader>
      </Card>

      {briefEvidence && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Evidence & assumptions</CardTitle>
            <p className="text-sm text-muted-foreground">
              Slider deltas and computed impact used for this brief
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="text-sm font-medium text-muted-foreground mb-1">Scenario applied</p>
              <p className="text-sm">
                Price {briefEvidence.scenarioDeltas.priceChangePct}%, Conversion {briefEvidence.scenarioDeltas.conversionChangePct}%, COGS {briefEvidence.scenarioDeltas.cogsChangePct}% · Marketing ${briefEvidence.scenarioDeltas.marketingDelta.toLocaleString()}, Headcount ${briefEvidence.scenarioDeltas.headcountDelta.toLocaleString()}
              </p>
              <p className="text-sm mt-1">
                Impact: Profit Δ ${briefEvidence.scenarioDeltas.profitDelta.toLocaleString()}
                {briefEvidence.scenarioDeltas.runwayDelta != null && `, Runway Δ ${briefEvidence.scenarioDeltas.runwayDelta >= 0 ? "+" : ""}${briefEvidence.scenarioDeltas.runwayDelta.toFixed(1)} mo`}
              </p>
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground mb-1">Assumptions</p>
              <ul className="list-disc list-inside text-sm space-y-1">
                {briefEvidence.assumptions.map((a, i) => (
                  <li key={i}>{a}</li>
                ))}
              </ul>
            </div>
            {briefEvidence.evidenceSources.news.length > 0 && (
              <div>
                <p className="text-sm font-medium text-muted-foreground mb-1">Evidence sources</p>
                <ul className="space-y-1 text-sm">
                  {briefEvidence.evidenceSources.news.slice(0, 3).map((n, i) => (
                    <li key={i}>
                      <a href={n.url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                        {n.title}
                      </a>
                      {n.publishedAt && <span className="text-muted-foreground ml-1">({n.publishedAt})</span>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {briefEvidence.evidenceSources.macro && (
              <div>
                <p className="text-sm font-medium text-muted-foreground mb-1">Macro indicators</p>
                <p className="text-sm">
                  Inflation {briefEvidence.evidenceSources.macro.inflation_yoy_pct.toFixed(1)}% · Fed Funds {briefEvidence.evidenceSources.macro.fed_funds_rate_pct.toFixed(1)}% · Unemployment {briefEvidence.evidenceSources.macro.unemployment_rate_pct.toFixed(1)}%
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">1) Situation (numbers)</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="list-disc space-y-1 pl-5">
            {(brief.situation ?? (brief as { whats_happening?: string[] }).whats_happening ?? []).map((s, i) => (
              <li key={i} className="text-sm">{s}</li>
            ))}
          </ul>
        </CardContent>
      </Card>

      {brief.diagnosis && (brief.diagnosis.top_drivers || brief.diagnosis.why_now) && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">2) Diagnosis</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {brief.diagnosis.top_drivers && <p className="text-sm"><strong>Top drivers:</strong> {brief.diagnosis.top_drivers}</p>}
            {brief.diagnosis.why_now && <p className="text-sm"><strong>Why now:</strong> {brief.diagnosis.why_now}</p>}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">3) Options (A/B/C)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {(["a", "b", "c"] as const).map((k) => {
            const o = brief.options[k];
            const opt = typeof o === "string" ? { what: o, upside: "", risk: "", kpi: "" } : o;
            return (
              <div key={k} className="rounded border p-3 space-y-1">
                <p className="font-semibold text-primary">{k.toUpperCase()}.</p>
                <p className="text-sm"><strong>What:</strong> {opt.what}</p>
                {opt.upside && <p className="text-sm"><strong>Upside:</strong> {opt.upside}</p>}
                {opt.risk && <p className="text-sm"><strong>Risk:</strong> {opt.risk}</p>}
                {opt.kpi && <p className="text-sm"><strong>KPI:</strong> {opt.kpi}</p>}
              </div>
            );
          })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">4) Recommendation</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm">{brief.recommendation}</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">5) Risks & mitigations</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-3">
            {(brief.risks_mitigations ?? []).map((r, i) => {
              const item = typeof r === "string" ? { risk: r, mitigation: r, leading_indicator: "" } : r;
              return (
                <li key={i} className="text-sm">
                  <strong>{item.risk}</strong> — {item.mitigation}
                  {item.leading_indicator && <span className="block text-muted-foreground mt-1">Leading indicator: {item.leading_indicator}</span>}
                </li>
              );
            })}
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">6) 7-day action plan</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2">
            {(brief.action_plan_7day ?? []).map((p, i) => {
              const item = typeof p === "string" ? { step: p, owner: "", kpi: "", expected_impact: "" } : p;
              return (
                <li key={i} className="flex items-start gap-2">
                  <input type="checkbox" id={`plan-${i}`} className="mt-1 h-4 w-4 rounded border-input" disabled readOnly />
                  <label htmlFor={`plan-${i}`} className="text-sm cursor-default">
                    {item.step}
                    {(item.owner || item.kpi) && <span className="text-muted-foreground ml-1">({[item.owner, item.kpi].filter(Boolean).join(" · ")})</span>}
                    {item.expected_impact && <span className="block text-xs text-muted-foreground">Impact: {item.expected_impact}</span>}
                  </label>
                </li>
              );
            })}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
