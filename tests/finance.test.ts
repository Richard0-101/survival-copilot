import { describe, it, expect } from "vitest";
import {
  computeBaseline,
  computeScenario,
  type BaselineInput,
  type ScenarioInput,
} from "@/lib/finance";

describe("computeBaseline", () => {
  it("computes profit correctly", () => {
    const input: BaselineInput = {
      revenue: 100000,
      cogs: 40000,
      fixedCosts: 20000,
      variableCosts: 10000,
      cashOnHand: 50000,
    };
    const result = computeBaseline(input);
    expect(result.profit).toBe(30000);
    expect(result.grossProfit).toBe(60000);
  });

  it("computes gross margin percentage", () => {
    const input: BaselineInput = {
      revenue: 100000,
      cogs: 40000,
      fixedCosts: 20000,
      variableCosts: 10000,
      cashOnHand: 50000,
    };
    const result = computeBaseline(input);
    expect(result.grossMarginPct).toBe(60);
  });

  it("computes burn and runway when profit is negative", () => {
    const input: BaselineInput = {
      revenue: 50000,
      cogs: 30000,
      fixedCosts: 25000,
      variableCosts: 10000,
      cashOnHand: 30000,
    };
    const result = computeBaseline(input);
    expect(result.profit).toBe(-15000);
    expect(result.burn).toBe(15000);
    expect(result.runway).toBe(2);
  });

  it("returns null runway when profit is positive", () => {
    const input: BaselineInput = {
      revenue: 100000,
      cogs: 30000,
      fixedCosts: 20000,
      variableCosts: 10000,
      cashOnHand: 50000,
    };
    const result = computeBaseline(input);
    expect(result.profit).toBe(40000);
    expect(result.burn).toBe(0);
    expect(result.runway).toBeNull();
  });

  it("computes breakeven revenue when cmr > 0", () => {
    const input: BaselineInput = {
      revenue: 100000,
      cogs: 40000,
      fixedCosts: 20000,
      variableCosts: 10000,
      cashOnHand: 50000,
    };
    const result = computeBaseline(input);
    const cr = 40000 / 100000;
    const vr = 10000 / 100000;
    const cmr = 1 - cr - vr;
    expect(cmr).toBe(0.5);
    expect(result.breakevenRevenue).toBe(20000 / 0.5);
  });

  it("computes contribution margin", () => {
    const input: BaselineInput = {
      revenue: 100000,
      cogs: 40000,
      fixedCosts: 20000,
      variableCosts: 10000,
      cashOnHand: 50000,
    };
    const result = computeBaseline(input);
    expect(result.contribution).toBe(50000);
    expect(result.contributionMarginPct).toBe(50);
  });
});

describe("computeScenario", () => {
  it("computes scenario profit with price change", () => {
    const input: ScenarioInput = {
      revenue: 100000,
      cogs: 40000,
      fixedCosts: 20000,
      variableCosts: 10000,
      cashOnHand: 50000,
      priceChangePct: 10,
      conversionChangePct: 0,
      cogsChangePct: 0,
      marketingDelta: 0,
      headcountDelta: 0,
    };
    const result = computeScenario(input);
    const R2 = 100000 * 1.1 * 1;
    const V2 = 10000 * (R2 / 100000);
    const profit2 = 110000 - 40000 - 20000 - 11000;
    expect(result.profit2).toBeCloseTo(39000, 0);
  });

  it("computes scenario with COGS change", () => {
    const input: ScenarioInput = {
      revenue: 100000,
      cogs: 40000,
      fixedCosts: 20000,
      variableCosts: 10000,
      cashOnHand: 50000,
      priceChangePct: 0,
      conversionChangePct: 0,
      cogsChangePct: -10,
      marketingDelta: 0,
      headcountDelta: 0,
    };
    const result = computeScenario(input);
    const COGS2 = 40000 * 0.9;
    const profit2 = 100000 - 36000 - 20000 - 10000;
    expect(result.profit2).toBe(34000);
  });

  it("computes scenario with marketing delta", () => {
    const input: ScenarioInput = {
      revenue: 100000,
      cogs: 40000,
      fixedCosts: 20000,
      variableCosts: 10000,
      cashOnHand: 50000,
      priceChangePct: 0,
      conversionChangePct: 0,
      cogsChangePct: 0,
      marketingDelta: 5000,
      headcountDelta: 0,
    };
    const result = computeScenario(input);
    const F2 = 20000 + 5000;
    const profit2 = 100000 - 40000 - 25000 - 10000;
    expect(result.profit2).toBe(25000);
  });

  it("returns green signal when profit > 0 and runway >= 6", () => {
    const input: ScenarioInput = {
      revenue: 100000,
      cogs: 40000,
      fixedCosts: 20000,
      variableCosts: 10000,
      cashOnHand: 100000,
      priceChangePct: 0,
      conversionChangePct: 0,
      cogsChangePct: 0,
      marketingDelta: 0,
      headcountDelta: 0,
    };
    const result = computeScenario(input);
    expect(result.profit2).toBe(30000);
    expect(result.runway2).toBeNull();
    expect(result.decisionSignal).toBe("green");
  });

  it("computes profit and runway deltas for Revenue -10% chip", () => {
    const baseline: ScenarioInput = {
      revenue: 100000,
      cogs: 40000,
      fixedCosts: 20000,
      variableCosts: 10000,
      cashOnHand: 50000,
      priceChangePct: 0,
      conversionChangePct: 0,
      cogsChangePct: 0,
      marketingDelta: 0,
      headcountDelta: 0,
    };
    const baselineResult = computeScenario(baseline);
    const scenarioResult = computeScenario({ ...baseline, priceChangePct: -10 });
    const profitDelta = scenarioResult.profit2 - baselineResult.profit;
    expect(profitDelta).toBeLessThan(0);
    expect(scenarioResult.profit2).toBeCloseTo(21000, 0); // 90k - 40k - 20k - 9k
  });

  it("computes gross margin delta and runway change for Fixed Costs +$2k", () => {
    const baseline: ScenarioInput = {
      revenue: 50000,
      cogs: 20000,
      fixedCosts: 15000,
      variableCosts: 5000,
      cashOnHand: 30000,
      priceChangePct: 0,
      conversionChangePct: 0,
      cogsChangePct: 0,
      marketingDelta: 0,
      headcountDelta: 0,
      fixedCostsDelta: 0,
    };
    const baselineResult = computeScenario(baseline);
    const scenarioResult = computeScenario({ ...baseline, fixedCostsDelta: 2000 });
    const profitDelta = scenarioResult.profit2 - baselineResult.profit;
    expect(profitDelta).toBe(-2000);
    expect(baselineResult.runway2).toBeNull(); // profit positive
    expect(scenarioResult.runway2).toBeNull(); // still positive
  });

  it("returns red signal when profit < 0 and runway < 3", () => {
    const input: ScenarioInput = {
      revenue: 10000,
      cogs: 5000,
      fixedCosts: 15000,
      variableCosts: 2000,
      cashOnHand: 10000,
      priceChangePct: 0,
      conversionChangePct: 0,
      cogsChangePct: 0,
      marketingDelta: 0,
      headcountDelta: 0,
    };
    const result = computeScenario(input);
    expect(result.profit2).toBe(-12000);
    expect(result.runway2).toBeLessThan(3);
    expect(result.decisionSignal).toBe("red");
  });
});
