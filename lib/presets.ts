/**
 * Demo presets for Business Baseline - realistic values for US small businesses
 */

export type DemoPreset = {
  label: string;
  revenue: number;
  cogs: number;
  fixedCosts: number;
  variableCosts: number;
  cashOnHand: number;
  industryPreset: string;
};

export const DEMO_PRESETS: DemoPreset[] = [
  {
    label: "Local Cafe",
    revenue: 28000,
    cogs: 9800,
    fixedCosts: 12000,
    variableCosts: 4200,
    cashOnHand: 18000,
    industryPreset: "Restaurant",
  },
  {
    label: "Retail Store",
    revenue: 65000,
    cogs: 32500,
    fixedCosts: 15000,
    variableCosts: 6500,
    cashOnHand: 45000,
    industryPreset: "Retail",
  },
  {
    label: "Home Services",
    revenue: 42000,
    cogs: 8400,
    fixedCosts: 18000,
    variableCosts: 6300,
    cashOnHand: 35000,
    industryPreset: "Construction",
  },
  {
    label: "E-commerce",
    revenue: 95000,
    cogs: 47500,
    fixedCosts: 22000,
    variableCosts: 14250,
    cashOnHand: 60000,
    industryPreset: "E-commerce",
  },
];
