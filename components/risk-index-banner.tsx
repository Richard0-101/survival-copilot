"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { computeSurvivalMetrics, computeDriverContributions } from "@/lib/survival";
import type { RiskInput } from "@/lib/risk";

interface RiskIndexBannerProps {
  baseline: RiskInput;
}

function labelVariant(
  label: string
): "success" | "warning" | "danger" | "secondary" {
  switch (label) {
    case "LOW":
      return "success";
    case "MED":
      return "warning";
    case "HIGH":
    case "CRITICAL":
      return "danger";
    default:
      return "secondary";
  }
}

export function RiskIndexBanner({ baseline }: RiskIndexBannerProps) {
  const survival = computeSurvivalMetrics(baseline);
  const drivers = computeDriverContributions(baseline, survival);
  const topDriverLabels = drivers.map((d) => `+${d.points} ${d.label}`);

  return (
    <Card>
      <CardContent className="flex flex-wrap items-center gap-4 py-4">
        <div className="flex items-center gap-3">
          <span className="text-3xl font-bold tabular-nums">{survival.collapseRiskScore.toFixed(0)}</span>
          <Badge variant={labelVariant(survival.riskLabel)}>{survival.riskLabel}</Badge>
        </div>
        <div className="text-sm text-muted-foreground">
          <span className="font-medium">Collapse risk · </span>
          {survival.timeToFailureDays >= 9999 ? "∞ runway" : `${survival.timeToFailureDays} days to failure`} · {survival.failureMode}
        </div>
        <div className="text-sm text-muted-foreground">
          <span className="font-medium">{topDriverLabels.length === 0 ? "No" : "Top"} drivers:</span>{" "}
          {topDriverLabels.length > 0 ? topDriverLabels.join(" · ") : "Healthy"}
        </div>
      </CardContent>
    </Card>
  );
}
