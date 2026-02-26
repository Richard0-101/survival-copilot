"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Download, Copy, Check } from "lucide-react";
import type { DecisionBrief, BriefEvidence } from "@/lib/ai/schema";
import type { StoredAnalysis } from "@/lib/storage";
import {
  computeSurvivalMetrics,
  computeDriverContributions,
  generateRescuePlan,
} from "@/lib/survival";

interface ExportTabProps {
  analysis: StoredAnalysis | null;
  brief: DecisionBrief | null;
  briefEvidence?: BriefEvidence | null;
}

function buildEmailSummary(
  brief: DecisionBrief,
  evidence?: BriefEvidence | null,
  survival?: { collapseRiskScore: number; timeToFailureDays: number; failureMode: string; drivers: { label: string; points: number }[]; next72Hours: string[] } | null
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
      ...survival.next72Hours.map((a, i) => `${i + 1}. ${a}`),
      "",
    );
  }
  const situation = brief.situation ?? (brief as { whats_happening?: string[] }).whats_happening ?? [];
  const plan = brief.action_plan_7day ?? [];
  const planStr = plan.map((p, i) => (typeof p === "string" ? p : (p as { step?: string }).step ?? "")).map((s, i) => `${i + 1}. ${s}`).join("\n");
  const risks = (brief.risks_mitigations ?? []).map((r) => typeof r === "string" ? r : `${(r as { risk?: string }).risk}: ${(r as { mitigation?: string }).mitigation}`);

  lines.push(
    `Subject: Decision Brief – ${brief.title}`,
    "",
    "SITUATION",
    "---------",
    ...situation.map((s, i) => `${i + 1}. ${s}`),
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
    ...risks.map((r) => `• ${r}`),
  );
  if (evidence) {
    lines.push("", "EVIDENCE", "-------", `Confidence: ${evidence.confidence}`, ...evidence.assumptions.map((a) => `• ${a}`));
  }
  return lines.join("\n");
}

export function ExportTab({ analysis, brief, briefEvidence }: ExportTabProps) {
  const [copied, setCopied] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const survival = analysis?.baseline
    ? computeSurvivalMetrics(analysis.baseline)
    : null;
  const drivers = survival && analysis?.baseline
    ? computeDriverContributions(analysis.baseline, survival)
    : [];
  const rescuePlan = survival && analysis?.baseline
    ? generateRescuePlan(analysis.baseline, survival, analysis.context?.riskTolerance ?? "Moderate")
    : [];

  const downloadJson = () => {
    const payload = {
      analysis,
      brief,
      collapseRiskScore: survival?.collapseRiskScore,
      timeToFailureDays: survival?.timeToFailureDays,
      failureMode: survival?.failureMode,
      drivers: drivers.map((d) => ({ label: d.label, points: d.points })),
      rescuePlan: rescuePlan.map((r) => ({ day: r.day, owner: r.owner, action: r.action, profitDelta: r.profitDelta, runwayDelta: r.runwayDelta, riskScoreDelta: r.riskScoreDelta })),
      exportedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `survival-engine-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadMarkdown = () => {
    if (!brief) return;
    const b = brief as Record<string, unknown>;
    const lines: string[] = ["# Decision Brief", ""];

    if (b.title) {
      lines.push(`# ${b.title}`, "");
    }

    const situation = (b.situation ?? b.whats_happening) as string[] | undefined;
    if (situation && Array.isArray(situation)) {
      lines.push("## 1) Situation", "");
      situation.forEach((s) => lines.push(`- ${s}`));
      lines.push("");
    } else if (b.executive_summary && Array.isArray(b.executive_summary)) {
      lines.push("## Executive Summary", "");
      (b.executive_summary as string[]).forEach((s) => lines.push(`- ${s}`));
      lines.push("");
    }

    if (b.key_insights && Array.isArray(b.key_insights)) {
      lines.push("## 2) Key insights", "");
      (b.key_insights as string[]).forEach((s) => lines.push(`- ${s}`));
      lines.push("");
    }

    if (b.options && typeof b.options === "object") {
      const opt = b.options as { a?: string | { what?: string }; b?: string | { what?: string }; c?: string | { what?: string } };
      const fmt = (o: string | { what?: string } | undefined) => (typeof o === "string" ? o : o?.what ?? "");
      lines.push("## 3) Options (A/B/C)", "", "**A.** " + fmt(opt.a), "**B.** " + fmt(opt.b), "**C.** " + fmt(opt.c), "");
    } else if (b.recommended_options && Array.isArray(b.recommended_options)) {
      lines.push("## Recommended Options", "");
      (b.recommended_options as { rank: number; title: string; what_to_do: string }[]).forEach((o) => {
        lines.push(`### ${o.rank}. ${o.title}`, "", o.what_to_do, "");
      });
    }

    if (b.recommendation) {
      lines.push("## 4) Recommendation", "", String(b.recommendation), "");
    }

    if (b.risks_mitigations && Array.isArray(b.risks_mitigations)) {
      lines.push("## 5) Risks & mitigations", "");
      (b.risks_mitigations as (string | { risk?: string; mitigation?: string })[]).forEach((r) => {
        const s = typeof r === "string" ? r : `**${r.risk}**: ${r.mitigation}`;
        lines.push(`- ${s}`);
      });
      lines.push("");
    } else if (b.risks && Array.isArray(b.risks)) {
      lines.push("## Risks", "");
      (b.risks as { risk: string; mitigation: string }[]).forEach((r) => lines.push(`- **${r.risk}**: ${r.mitigation}`));
      lines.push("");
    }

    if (b.action_plan_7day && Array.isArray(b.action_plan_7day)) {
      lines.push("## 6) 7-day action plan", "");
      (b.action_plan_7day as (string | { step?: string })[]).forEach((p) => {
        const s = typeof p === "string" ? p : (p as { step?: string }).step ?? "";
        lines.push(`- [ ] ${s}`);
      });
      lines.push("");
    } else if (b.action_plan && Array.isArray(b.action_plan)) {
      lines.push("## Action Plan", "");
      (b.action_plan as { step: string; owner: string; timeline: string }[]).forEach((a) => lines.push(`- [ ] ${a.step} (${a.owner}, ${a.timeline})`));
      lines.push("");
    }

    if (b.assumptions && Array.isArray(b.assumptions)) {
      lines.push("## Assumptions", "");
      (b.assumptions as string[]).forEach((a) => lines.push("- " + a));
      lines.push("");
    }
    if (b.followup_questions && Array.isArray(b.followup_questions)) {
      lines.push("## Follow-up Questions", "");
      (b.followup_questions as string[]).forEach((q) => lines.push("- " + q));
      lines.push("");
    }

    lines.push("---", `*Exported ${new Date().toISOString()}*`);

    const blob = new Blob([lines.join("\n")], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `decision-brief-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6" id="export">
      {mounted && copied && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-lg border bg-background px-4 py-2 text-sm font-medium shadow-lg animate-in fade-in slide-in-from-bottom-2"
        >
          Copied
        </div>
      )}
      <Card>
        <CardHeader>
          <CardTitle>Export</CardTitle>
          <p className="text-sm text-muted-foreground">
            Download your analysis and decision brief
          </p>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-4">
          <Button
            variant="outline"
            onClick={async () => {
              if (!brief) return;
              const survivalForEmail = survival
                ? {
                    collapseRiskScore: survival.collapseRiskScore,
                    timeToFailureDays: survival.timeToFailureDays,
                    failureMode: survival.failureMode,
                    drivers,
                    next72Hours: rescuePlan.slice(0, 3).map((r) => r.action),
                  }
                : null;
              const text = buildEmailSummary(brief, briefEvidence, survivalForEmail);
              await navigator.clipboard.writeText(text);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            }}
            disabled={!brief}
          >
            {copied ? <Check className="mr-2 h-4 w-4" /> : <Copy className="mr-2 h-4 w-4" />}
            {copied ? "Copied" : "Copy for email"}
          </Button>
          <Button onClick={downloadJson}>
            <Download className="mr-2 h-4 w-4" />
            Download JSON
          </Button>
          <Button
            variant="outline"
            onClick={downloadMarkdown}
            disabled={!brief}
          >
            <Download className="mr-2 h-4 w-4" />
            Download Markdown Report
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
