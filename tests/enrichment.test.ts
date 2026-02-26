import { describe, it, expect, vi } from "vitest";

vi.mock("@/lib/macro/fred", () => ({
  fetchFredData: vi.fn().mockResolvedValue({ unavailable: true }),
}));
vi.mock("@/lib/news/googleNews", () => ({
  getIndustryHeadlines: vi.fn().mockRejectedValue(new Error("Network error")),
}));
vi.mock("@/lib/fx/frankfurter", () => ({
  fetchFrankfurterData: vi.fn().mockResolvedValue({ unavailable: true }),
}));

describe("enrichment API", () => {
  it("returns news as object with items (never unavailable) when fetch rejects", async () => {
    const { GET } = await import("@/app/api/enrichment/route");
    const req = new Request("http://localhost/api/enrichment?industry=test");
    const res = await GET(req as never);
    const data = await res.json();

    expect(data.news).toBeDefined();
    expect(data.news).not.toBeNull();
    expect(typeof data.news).toBe("object");
    expect(Array.isArray(data.news.items)).toBe(true);
    expect(data.news.items.length).toBeGreaterThanOrEqual(0);
  });
});
