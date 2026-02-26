import { z } from "zod";

const optionItemSchema = z.union([
  z.object({ what: z.string(), upside: z.string(), risk: z.string(), kpi: z.string() }),
  z.string(),
]).transform((v) => typeof v === "string" ? { what: v, upside: "", risk: "", kpi: "" } : v);

const actionItemSchema = z.union([
  z.object({ step: z.string(), owner: z.string().optional(), kpi: z.string().optional(), expected_impact: z.string().optional() }),
  z.string(),
]).transform((v) => typeof v === "string" ? { step: v, owner: "", kpi: "", expected_impact: "" } : v);

const riskItemSchema = z.union([
  z.object({ risk: z.string(), mitigation: z.string(), leading_indicator: z.string().optional() }),
  z.string(),
]).transform((v) => typeof v === "string" ? { risk: v, mitigation: v, leading_indicator: "" } : v);

/** Numbers-first structure - accepts v2 and legacy formats */
export const DecisionBriefSchema = z.object({
  title: z.string(),
  situation: z.array(z.string()).optional(),
  whats_happening: z.array(z.string()).optional(),
  diagnosis: z.object({ top_drivers: z.string(), why_now: z.string() }).optional(),
  key_insights: z.array(z.string()).optional(),
  options: z.object({ a: optionItemSchema, b: optionItemSchema, c: optionItemSchema }),
  recommendation: z.string(),
  action_plan_7day: z.array(actionItemSchema),
  risks_mitigations: z.array(riskItemSchema),
}).transform((b) => ({
  ...b,
  situation: b.situation ?? b.whats_happening ?? [],
  diagnosis: b.diagnosis ?? { top_drivers: (b.key_insights ?? [])[0] ?? "", why_now: "" },
  action_plan_7day: b.action_plan_7day.slice(0, 7),
  risks_mitigations: b.risks_mitigations.slice(0, 3),
}));

export type DecisionBrief = z.infer<typeof DecisionBriefSchema>;

/** Extended brief with evidence metadata - attached server-side, not from AI */
export type BriefEvidence = {
  scenarioDeltas: {
    priceChangePct: number;
    conversionChangePct: number;
    cogsChangePct: number;
    marketingDelta: number;
    headcountDelta: number;
    profitDelta: number;
    runwayDelta: number | null;
  };
  evidenceSources: {
    news: Array<{ title: string; url: string; publishedAt?: string }>;
    macro?: { inflation_yoy_pct: number; fed_funds_rate_pct: number; unemployment_rate_pct: number };
  };
  assumptions: string[];
  confidence: "low" | "medium" | "high";
};
