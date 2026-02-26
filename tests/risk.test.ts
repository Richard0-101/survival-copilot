import { describe, it, expect } from "vitest";
import {
  computeDerived,
  computeRiskScore,
  type RiskInput,
} from "@/lib/risk";

describe("computeDerived", () => {
  it("computes profitMonthly correctly", () => {
    const input: RiskInput = {
      revenue: 100000,
      cogs: 40000,
      fixedCosts: 20000,
      variableCosts: 10000,
      cashOnHand: 50000,
    };
    const result = computeDerived(input);
    expect(result.profitMonthly).toBe(30000);
  });

  it("computes grossMarginPct correctly", () => {
    const input: RiskInput = {
      revenue: 100000,
      cogs: 40000,
      fixedCosts: 20000,
      variableCosts: 10000,
      cashOnHand: 50000,
    };
    const result = computeDerived(input);
    expect(result.grossMarginPct).toBe(60);
  });

  it("returns runwayMonths when profit is negative", () => {
    const input: RiskInput = {
      revenue: 50000,
      cogs: 30000,
      fixedCosts: 25000,
      variableCosts: 10000,
      cashOnHand: 30000,
    };
    const result = computeDerived(input);
    expect(result.profitMonthly).toBe(-15000);
    expect(result.runwayMonths).toBe(2);
  });

  it("returns null runwayMonths when profit is positive", () => {
    const input: RiskInput = {
      revenue: 100000,
      cogs: 30000,
      fixedCosts: 20000,
      variableCosts: 10000,
      cashOnHand: 50000,
    };
    const result = computeDerived(input);
    expect(result.profitMonthly).toBe(40000);
    expect(result.runwayMonths).toBeNull();
  });
});

describe("computeRiskScore", () => {
  it("returns CRITICAL for very low runway and negative profit", () => {
    const input: RiskInput = {
      revenue: 10000,
      cogs: 12000,
      fixedCosts: 5000,
      variableCosts: 2000,
      cashOnHand: 3000,
    };
    const result = computeRiskScore(input);
    const derived = computeDerived(input);
    expect(derived.profitMonthly).toBeLessThan(0);
    expect(derived.runwayMonths).toBeLessThan(1);
    expect(derived.grossMarginPct).toBeLessThan(0);
    expect(result.label).toBe("CRITICAL");
    expect(result.score).toBeGreaterThanOrEqual(75);
    expect(result.drivers).toContain("Runway < 1 month");
    expect(result.drivers).toContain("Negative monthly profit");
    expect(result.drivers).toContain("Negative gross margin");
  });

  it("returns LOW for healthy profit and positive runway", () => {
    const input: RiskInput = {
      revenue: 100000,
      cogs: 40000,
      fixedCosts: 20000,
      variableCosts: 10000,
      cashOnHand: 100000,
    };
    const result = computeRiskScore(input);
    expect(result.label).toBe("LOW");
    expect(result.score).toBeLessThanOrEqual(24);
    expect(result.drivers.length).toBe(0);
  });

  it("returns MEDIUM when runway 3–6 months with negative profit", () => {
    const input: RiskInput = {
      revenue: 40000,
      cogs: 30000,
      fixedCosts: 20000,
      variableCosts: 5000,
      cashOnHand: 60000,
    };
    const result = computeRiskScore(input);
    const derived = computeDerived(input);
    expect(derived.profitMonthly).toBe(-15000);
    expect(derived.runwayMonths).toBe(4);
    expect(result.label).toBe("MEDIUM");
    expect(result.score).toBeGreaterThanOrEqual(25);
    expect(result.score).toBeLessThanOrEqual(49);
  });

  it("returns HIGH when runway < 1 month and negative profit", () => {
    const input: RiskInput = {
      revenue: 30000,
      cogs: 15000,
      fixedCosts: 20000,
      variableCosts: 5000,
      cashOnHand: 5000,
    };
    const derived = computeDerived(input);
    expect(derived.profitMonthly).toBe(-10000);
    expect(derived.runwayMonths).toBe(0.5);
    const result = computeRiskScore(input);
    expect(result.label).toBe("HIGH");
    expect(result.score).toBeGreaterThanOrEqual(50);
  });
});
