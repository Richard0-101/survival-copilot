"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { OnboardingWizard } from "@/components/onboarding-wizard";
import type { BaselineFormData } from "@/components/onboarding-wizard";
import { getAnalyses, saveAnalysis, updateAnalysis } from "@/lib/storage";
import { normalizeInputs } from "@/lib/finance";
import type { StoredAnalysis } from "@/lib/storage";

const PRESETS = ["Restaurant", "Retail", "Construction", "Healthcare Clinic", "B2B Services", "Logistics", "Real Estate", "E-commerce"];

function buildInitialData(latest: StoredAnalysis | null): Partial<BaselineFormData> | undefined {
  if (!latest) return undefined;
  const ctx = latest.context;
  const legacyIndustry = ctx?.industry ?? "";
  const hasPreset = (ctx as { industryPreset?: string })?.industryPreset;
  const baselineUnit = (latest as { baselineUnit?: "monthly" | "weekly" })?.baselineUnit ?? "monthly";
  return {
    revenue: latest.baseline.revenue,
    cogs: latest.baseline.cogs,
    fixedCosts: latest.baseline.fixedCosts,
    variableCosts: latest.baseline.variableCosts,
    cashOnHand: latest.baseline.cashOnHand,
    baselineUnit,
    industryPreset: hasPreset ?? (PRESETS.includes(legacyIndustry) ? legacyIndustry : "Retail"),
    industryKeywords: (ctx as { industryKeywords?: string })?.industryKeywords ?? (hasPreset ? "" : legacyIndustry),
    riskTolerance: ctx?.riskTolerance ?? "Moderate",
    timeHorizon: ctx?.timeHorizon ?? "6 months",
    decisionStatement: ctx?.decisionStatement ?? "Improve profitability and extend runway",
  };
}

export default function HomePage() {
  const router = useRouter();
  const [latest, setLatest] = useState<StoredAnalysis | null>(null);
  const [initialData, setInitialData] = useState<Partial<BaselineFormData> | undefined>(undefined);

  useEffect(() => {
    const first = getAnalyses()[0] ?? null;
    setLatest(first);
    setInitialData(buildInitialData(first));
  }, []);

  const handleComplete = (data: BaselineFormData) => {
    const normalized = normalizeInputs(
      { revenue: data.revenue, cogs: data.cogs, fixedCosts: data.fixedCosts, variableCosts: data.variableCosts, cashOnHand: data.cashOnHand },
      data.baselineUnit ?? "monthly"
    );
    const payload = {
      baseline: normalized,
      baselineUnit: data.baselineUnit ?? "monthly",
      scenario: {
        priceChangePct: 0,
        conversionChangePct: 0,
        cogsChangePct: 0,
        variableCostsChangePct: 0,
        marketingDelta: 0,
        headcountDelta: 0,
        fixedCostsDelta: 0,
      },
      context: {
        industryPreset: data.industryPreset,
        industryKeywords: data.industryKeywords ?? "",
        riskTolerance: data.riskTolerance,
        timeHorizon: data.timeHorizon,
        decisionStatement: data.decisionStatement,
      },
    };
    if (latest) {
      updateAnalysis(latest.id, {
        ...payload,
        decisionBrief: undefined,
        macro: undefined,
        news: undefined,
        fx: undefined,
      });
    } else {
      saveAnalysis(payload);
    }
    router.push("/dashboard");
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100">
      <div className="mx-auto max-w-4xl px-4 py-16">
        <div className="mb-12 text-center">
          <h1 className="text-4xl font-bold tracking-tight text-slate-900">
            Business Survival Engine
          </h1>
          <p className="mt-2 text-lg text-slate-600">
            Predict collapse risk. Stress-test decisions. Generate a recovery plan.
          </p>
        </div>
        <OnboardingWizard onComplete={handleComplete} initialData={initialData} />
      </div>
    </div>
  );
}
