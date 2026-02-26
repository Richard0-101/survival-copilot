"use client";

import { useState } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Copy, Check } from "lucide-react";
import type { DecisionBrief } from "@/lib/ai/schema";

interface ActionPlanTabProps {
  brief: DecisionBrief | null;
}

type PlanItem =
  | string
  | { step: string; owner?: string; timeline?: string; expected_result?: string; kpi?: string; expected_impact?: string };

function hasActionPlan(b: unknown): b is { action_plan_7day?: PlanItem[]; action_plan?: PlanItem[] } {
  const x = b as { action_plan_7day?: unknown[]; action_plan?: unknown[] };
  return (x?.action_plan_7day?.length ?? 0) > 0 || (x?.action_plan?.length ?? 0) > 0;
}

function normalizePlanItem(p: PlanItem): { step: string; owner: string; timeline: string; result: string } {
  if (typeof p === "string") return { step: p, owner: "—", timeline: "7-day plan", result: "" };
  const o = p as Record<string, unknown>;
  return {
    step: String(o.step ?? ""),
    owner: String(o.owner ?? "—"),
    timeline: String(o.timeline ?? o.kpi ?? "7-day plan"),
    result: String(o.expected_result ?? o.expected_impact ?? ""),
  };
}

export function ActionPlanTab({ brief }: ActionPlanTabProps) {
  const [copied, setCopied] = useState(false);

  const rawPlan = brief && "action_plan_7day" in brief
    ? (brief as { action_plan_7day: PlanItem[] }).action_plan_7day
    : brief && "action_plan" in brief
      ? (brief as { action_plan?: PlanItem[] }).action_plan
      : undefined;

  const plan = rawPlan?.map(normalizePlanItem);

  const copyTable = () => {
    if (!plan?.length) return;
    const text = plan.map((a) => `${a.step} | ${a.owner} | ${a.timeline} | ${a.result}`).join("\n");
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!hasActionPlan(brief)) {
    return (
      <div className="space-y-6" id="action">
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <p className="text-muted-foreground">
              Generate a Decision Brief first to see the action plan.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6" id="action">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Action Plan</CardTitle>
          <Button variant="outline" size="sm" onClick={copyTable}>
            {copied ? (
              <Check className="mr-2 h-4 w-4 text-emerald-600" />
            ) : (
              <Copy className="mr-2 h-4 w-4" />
            )}
            {copied ? "Copied" : "Copy"}
          </Button>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Step</TableHead>
                <TableHead>Owner</TableHead>
                <TableHead>KPI / Timeline</TableHead>
                <TableHead>Expected Impact</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {plan?.map((a, i) => (
                <TableRow key={i}>
                  <TableCell className="font-medium">{a.step}</TableCell>
                  <TableCell>{a.owner}</TableCell>
                  <TableCell>{a.timeline}</TableCell>
                  <TableCell className="text-muted-foreground">{a.result}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
