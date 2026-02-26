"use client";

import { useState, useEffect, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { INDUSTRY_PRESETS } from "@/lib/news/industryKeywords";
import { DEMO_PRESETS } from "@/lib/presets";
import { normalizeInputs, computeBaseline } from "@/lib/finance";

const baselineSchema = z.object({
  revenue: z.coerce.number().min(0, "Must be ≥ 0"),
  cogs: z.coerce.number().min(0, "Must be ≥ 0"),
  fixedCosts: z.coerce.number().min(0, "Must be ≥ 0"),
  variableCosts: z.coerce.number().min(0, "Must be ≥ 0"),
  cashOnHand: z.coerce.number().min(0, "Must be ≥ 0"),
  baselineUnit: z.enum(["monthly", "weekly"]),
  industryPreset: z.string().min(1, "Required"),
  industryKeywords: z.string().optional(),
  riskTolerance: z.string().min(1, "Required"),
  timeHorizon: z.string().min(1, "Required"),
  decisionStatement: z.string().min(1, "Required"),
});

export type BaselineFormData = z.infer<typeof baselineSchema>;

const defaultValues: BaselineFormData = {
  revenue: 50000,
  cogs: 20000,
  fixedCosts: 15000,
  variableCosts: 8000,
  cashOnHand: 25000,
  baselineUnit: "monthly",
  industryPreset: "Retail",
  industryKeywords: "",
  riskTolerance: "Moderate",
  timeHorizon: "6 months",
  decisionStatement: "Improve profitability and extend runway",
};

interface OnboardingWizardProps {
  onComplete: (data: BaselineFormData) => void;
  initialData?: Partial<BaselineFormData>;
}

export function OnboardingWizard({ onComplete, initialData }: OnboardingWizardProps) {
  const [step, setStep] = useState(1);

  const form = useForm<BaselineFormData>({
    resolver: zodResolver(baselineSchema),
    defaultValues: { ...defaultValues, ...initialData },
  });

  const appliedRef = useRef(false);
  useEffect(() => {
    if (initialData && Object.keys(initialData).length > 0 && !appliedRef.current) {
      appliedRef.current = true;
      form.reset({ ...defaultValues, ...initialData });
    }
  }, [initialData]);

  const watched = form.watch();
  const normalized = normalizeInputs(
    { revenue: watched.revenue ?? 0, cogs: watched.cogs ?? 0, fixedCosts: watched.fixedCosts ?? 0, variableCosts: watched.variableCosts ?? 0, cashOnHand: watched.cashOnHand ?? 0 },
    watched.baselineUnit ?? "monthly"
  );
  const metrics = computeBaseline(normalized);

  const totalCosts = normalized.cogs + normalized.fixedCosts + normalized.variableCosts;
  const showRevenueWarning =
    normalized.revenue < 100 ||
    (totalCosts > 0 && normalized.revenue < totalCosts * 0.2);

  const isStep1Valid =
    !form.formState.errors.revenue &&
    !form.formState.errors.cogs &&
    !form.formState.errors.fixedCosts &&
    !form.formState.errors.variableCosts &&
    !form.formState.errors.cashOnHand;

  const onSubmit = form.handleSubmit((data) => {
    if (step < 2) {
      setStep(2);
    } else {
      onComplete(data);
    }
  });

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex gap-2">
        <div
          className={`h-1 flex-1 rounded ${step >= 1 ? "bg-primary" : "bg-muted"}`}
        />
        <div
          className={`h-1 flex-1 rounded ${step >= 2 ? "bg-primary" : "bg-muted"}`}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>
            {step === 1 ? "Business Baseline" : "Context & Decision"}
          </CardTitle>
          <CardDescription>
            {step === 1
              ? "Enter your monthly financials (all values in USD)"
              : "Help us tailor the analysis"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="space-y-6">
            {step === 1 && (
              <div className="space-y-4">
                <div className="flex items-center gap-4">
                  <span className="text-sm font-medium">Values are:</span>
                  <div className="flex rounded-md border border-input">
                    <button
                      type="button"
                      className={`px-3 py-1.5 text-sm ${(watched.baselineUnit ?? "monthly") === "monthly" ? "bg-primary text-primary-foreground" : "bg-background"}`}
                      onClick={() => {
                        if (watched.baselineUnit === "weekly") {
                          form.setValue("revenue", Math.round((watched.revenue ?? 0) * 4.33));
                          form.setValue("cogs", Math.round((watched.cogs ?? 0) * 4.33));
                          form.setValue("fixedCosts", Math.round((watched.fixedCosts ?? 0) * 4.33));
                          form.setValue("variableCosts", Math.round((watched.variableCosts ?? 0) * 4.33));
                        }
                        form.setValue("baselineUnit", "monthly");
                      }}
                    >
                      Monthly
                    </button>
                    <button
                      type="button"
                      className={`px-3 py-1.5 text-sm ${watched.baselineUnit === "weekly" ? "bg-primary text-primary-foreground" : "bg-background"}`}
                      onClick={() => {
                        if ((watched.baselineUnit ?? "monthly") === "monthly") {
                          form.setValue("revenue", Math.round((watched.revenue ?? 0) / 4.33));
                          form.setValue("cogs", Math.round((watched.cogs ?? 0) / 4.33));
                          form.setValue("fixedCosts", Math.round((watched.fixedCosts ?? 0) / 4.33));
                          form.setValue("variableCosts", Math.round((watched.variableCosts ?? 0) / 4.33));
                        }
                        form.setValue("baselineUnit", "weekly");
                      }}
                    >
                      Weekly
                    </button>
                  </div>
                </div>
                {showRevenueWarning && (
                  <div className="rounded-md border border-amber-500/50 bg-amber-500/10 px-4 py-3 text-sm">
                    <p>Are these monthly values? Revenue is very low relative to costs. Costs exceed revenue significantly — double-check inputs.</p>
                  </div>
                )}
                <div className="flex flex-wrap gap-2">
                  {DEMO_PRESETS.map((preset) => (
                    <Button
                      key={preset.label}
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        form.setValue("revenue", preset.revenue);
                        form.setValue("cogs", preset.cogs);
                        form.setValue("fixedCosts", preset.fixedCosts);
                        form.setValue("variableCosts", preset.variableCosts);
                        form.setValue("cashOnHand", preset.cashOnHand);
                        form.setValue("industryPreset", preset.industryPreset);
                        form.setValue("baselineUnit", "monthly");
                      }}
                    >
                      {preset.label}
                    </Button>
                  ))}
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="revenue">Revenue ($)</Label>
                  <Input
                    id="revenue"
                    type="number"
                    placeholder="50000"
                    {...form.register("revenue")}
                  />
                  {form.formState.errors.revenue && (
                    <p className="text-sm text-destructive">
                      {form.formState.errors.revenue.message}
                    </p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cogs">COGS ($)</Label>
                  <Input
                    id="cogs"
                    type="number"
                    placeholder="20000"
                    {...form.register("cogs")}
                  />
                  {form.formState.errors.cogs && (
                    <p className="text-sm text-destructive">
                      {form.formState.errors.cogs.message}
                    </p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="fixedCosts">Fixed Costs ($)</Label>
                  <Input
                    id="fixedCosts"
                    type="number"
                    placeholder="15000"
                    {...form.register("fixedCosts")}
                  />
                  {form.formState.errors.fixedCosts && (
                    <p className="text-sm text-destructive">
                      {form.formState.errors.fixedCosts.message}
                    </p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="variableCosts">Variable Costs ($)</Label>
                  <Input
                    id="variableCosts"
                    type="number"
                    placeholder="8000"
                    {...form.register("variableCosts")}
                  />
                  {form.formState.errors.variableCosts && (
                    <p className="text-sm text-destructive">
                      {form.formState.errors.variableCosts.message}
                    </p>
                  )}
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="cashOnHand">Cash on Hand ($)</Label>
                  <Input
                    id="cashOnHand"
                    type="number"
                    placeholder="25000"
                    {...form.register("cashOnHand")}
                  />
                  {form.formState.errors.cashOnHand && (
                    <p className="text-sm text-destructive">
                      {form.formState.errors.cashOnHand.message}
                    </p>
                  )}
                </div>
              </div>
            </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="industryPreset">Industry preset</Label>
                  <select
                    id="industryPreset"
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    {...form.register("industryPreset")}
                  >
                    {INDUSTRY_PRESETS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                  {form.formState.errors.industryPreset && (
                    <p className="text-sm text-destructive">
                      {form.formState.errors.industryPreset.message}
                    </p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="industryKeywords">Additional keywords (optional)</Label>
                  <Input
                    id="industryKeywords"
                    placeholder="e.g. pizza delivery, franchise"
                    {...form.register("industryKeywords")}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="riskTolerance">Risk Tolerance</Label>
                  <select
                    id="riskTolerance"
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    {...form.register("riskTolerance")}
                  >
                    <option value="Conservative">Conservative</option>
                    <option value="Moderate">Moderate</option>
                    <option value="Aggressive">Aggressive</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="timeHorizon">Time Horizon</Label>
                  <select
                    id="timeHorizon"
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    {...form.register("timeHorizon")}
                  >
                    <option value="3 months">3 months</option>
                    <option value="6 months">6 months</option>
                    <option value="12 months">12 months</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="decisionStatement">Decision Statement</Label>
                  <Input
                    id="decisionStatement"
                    placeholder="e.g. Should we raise prices?"
                    {...form.register("decisionStatement")}
                  />
                  {form.formState.errors.decisionStatement && (
                    <p className="text-sm text-destructive">
                      {form.formState.errors.decisionStatement.message}
                    </p>
                  )}
                </div>
              </div>
            )}

            <div className="flex justify-between">
              {step > 1 ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setStep(1)}
                >
                  Back
                </Button>
              ) : (
                <div />
              )}
              <Button type="submit" disabled={step === 1 && !isStep1Valid}>
                {step === 2 ? "Start Analysis" : "Continue"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
