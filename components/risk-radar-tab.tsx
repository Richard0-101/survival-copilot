"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { computeBaseline, computeRiskRadarPoints, type BaselineInput } from "@/lib/finance";
import type { DecisionBrief } from "@/lib/ai/schema";

interface RiskRadarTabProps {
  brief: DecisionBrief | null;
  baseline?: BaselineInput | null;
}

export function RiskRadarTab({ brief, baseline }: RiskRadarTabProps) {
  const [selectedRisk, setSelectedRisk] = useState<{ risk: string; mitigation: string; leadingIndicator?: string } | null>(null);

  const metrics = baseline ? computeBaseline(baseline) : null;
  const risksMitigations = brief?.risks_mitigations;
  const riskStrings = risksMitigations?.map((r) => typeof r === "string" ? r : `${(r as { risk?: string }).risk}: ${(r as { mitigation?: string }).mitigation}`) ?? [];
  const points = metrics ? computeRiskRadarPoints(baseline!, metrics, riskStrings) : [];

  if (!baseline) {
    return (
      <div className="space-y-6" id="risk">
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <p className="text-muted-foreground">Generate a Decision Brief first to see the risk radar.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (points.length === 0 && riskStrings.length === 0) {
    return (
      <div className="space-y-6" id="risk">
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <p className="text-muted-foreground">Generate a Decision Brief to see computed risks.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const getQuadrant = (likelihood: number, impact: number) => {
    const l = likelihood < 0.4 ? 0 : likelihood < 0.7 ? 1 : 2;
    const i = impact < 0.4 ? 0 : impact < 0.7 ? 1 : 2;
    return { row: i, col: l };
  };

  return (
    <div className="space-y-6" id="risk">
      <Card>
        <CardHeader>
          <CardTitle>Risk Quadrant (2×2)</CardTitle>
          <p className="text-sm text-muted-foreground">Likelihood vs Impact — click a risk for details</p>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-2 h-64">
            <div className="border rounded p-2 flex flex-col">
              <span className="text-xs text-muted-foreground">Low L / Low I</span>
              <div className="flex-1 flex flex-wrap gap-1 content-start pt-1">
                {points.filter((p) => getQuadrant(p.likelihood, p.impact).row === 0 && getQuadrant(p.likelihood, p.impact).col === 0).map((p) => (
                  <button key={p.id} type="button" onClick={() => setSelectedRisk({ risk: p.risk, mitigation: p.mitigation, leadingIndicator: p.leadingIndicator })} className="text-xs px-2 py-1 rounded bg-muted hover:bg-muted/80">
                    {p.risk}
                  </button>
                ))}
              </div>
            </div>
            <div className="border rounded p-2 flex flex-col">
              <span className="text-xs text-muted-foreground">High L / Low I</span>
              <div className="flex-1 flex flex-wrap gap-1 content-start pt-1">
                {points.filter((p) => getQuadrant(p.likelihood, p.impact).row === 0 && getQuadrant(p.likelihood, p.impact).col >= 1).map((p) => (
                  <button key={p.id} type="button" onClick={() => setSelectedRisk({ risk: p.risk, mitigation: p.mitigation, leadingIndicator: p.leadingIndicator })} className="text-xs px-2 py-1 rounded bg-amber-500/20 hover:bg-amber-500/30">
                    {p.risk}
                  </button>
                ))}
              </div>
            </div>
            <div className="border rounded p-2 flex flex-col">
              <span className="text-xs text-muted-foreground">Low L / High I</span>
              <div className="flex-1 flex flex-wrap gap-1 content-start pt-1">
                {points.filter((p) => getQuadrant(p.likelihood, p.impact).row >= 1 && getQuadrant(p.likelihood, p.impact).col === 0).map((p) => (
                  <button key={p.id} type="button" onClick={() => setSelectedRisk({ risk: p.risk, mitigation: p.mitigation, leadingIndicator: p.leadingIndicator })} className="text-xs px-2 py-1 rounded bg-amber-500/20 hover:bg-amber-500/30">
                    {p.risk}
                  </button>
                ))}
              </div>
            </div>
            <div className="border rounded p-2 flex flex-col border-destructive/50">
              <span className="text-xs text-muted-foreground">High L / High I</span>
              <div className="flex-1 flex flex-wrap gap-1 content-start pt-1">
                {points.filter((p) => getQuadrant(p.likelihood, p.impact).row >= 1 && getQuadrant(p.likelihood, p.impact).col >= 1).map((p) => (
                  <button key={p.id} type="button" onClick={() => setSelectedRisk({ risk: p.risk, mitigation: p.mitigation, leadingIndicator: p.leadingIndicator })} className="text-xs px-2 py-1 rounded bg-destructive/20 hover:bg-destructive/30">
                    {p.risk}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {selectedRisk && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Risk detail</CardTitle>
            <button type="button" onClick={() => setSelectedRisk(null)} className="text-sm text-muted-foreground hover:underline">Close</button>
          </CardHeader>
          <CardContent>
            <p className="font-medium">{selectedRisk.risk}</p>
            <p className="text-sm text-muted-foreground mt-2">{selectedRisk.mitigation}</p>
            {selectedRisk.leadingIndicator && <p className="text-xs text-muted-foreground mt-2">Leading indicator: {selectedRisk.leadingIndicator}</p>}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
