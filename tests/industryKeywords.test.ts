import { describe, it, expect } from "vitest";
import {
  getEffectiveIndustryQuery,
  presetKeywords,
  INDUSTRY_PRESETS,
} from "@/lib/news/industryKeywords";

describe("industryKeywords", () => {
  it("returns preset keywords for valid preset", () => {
    const q = getEffectiveIndustryQuery("Restaurant");
    expect(q).toContain("restaurant");
    expect(q).toContain("hospitality");
  });

  it("appends additional keywords when provided", () => {
    const q = getEffectiveIndustryQuery("Retail", "pizza delivery");
    expect(q).toContain("retail");
    expect(q).toContain("pizza delivery");
  });

  it("has all 8 presets", () => {
    expect(INDUSTRY_PRESETS).toHaveLength(8);
    expect(INDUSTRY_PRESETS).toContain("Restaurant");
    expect(INDUSTRY_PRESETS).toContain("E-commerce");
  });

  it("presetKeywords has US-relevant terms for each preset", () => {
    expect(presetKeywords.Restaurant).toMatch(/restaurant|hospitality|food/);
    expect(presetKeywords.Retail).toMatch(/retail|consumer|inventory/);
    expect(presetKeywords.Construction).toMatch(/construction|contractor|permits/);
  });
});
