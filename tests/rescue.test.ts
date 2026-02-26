import { describe, it, expect, vi, beforeEach } from "vitest";

const mockCreate = vi.fn();

vi.mock("openai", () => ({
  default: vi.fn().mockImplementation(() => ({
    chat: {
      completions: {
        create: mockCreate,
      },
    },
  })),
}));

describe("rescue API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.OPENAI_API_KEY = "test-key";
  });

  it("returns 3 plans with clamps applied", async () => {
    mockCreate.mockResolvedValue({
      choices: [
        {
          message: {
            content: JSON.stringify({
              plans: [
                {
                  name: "Conservative",
                  recommendations: {
                    priceChangePct: 100,
                    conversionChangePct: -50,
                    cogsChangePct: 80,
                    marketingDeltaUsd: 100000,
                    headcountDeltaUsd: -100000,
                  },
                  rationale: ["Raise prices"],
                  guardrails: ["Test first"],
                },
                {
                  name: "Balanced",
                  recommendations: { priceChangePct: 5, conversionChangePct: 0, cogsChangePct: 0, marketingDeltaUsd: 0, headcountDeltaUsd: 0 },
                  rationale: [],
                  guardrails: [],
                },
                {
                  name: "Aggressive",
                  recommendations: { priceChangePct: -100, conversionChangePct: -100, cogsChangePct: -100, marketingDeltaUsd: -50000, headcountDeltaUsd: -100000 },
                  rationale: [],
                  guardrails: [],
                },
              ],
            }),
          },
        },
      ],
    });

    const { POST } = await import("@/app/api/rescue/route");
    const req = new Request("http://localhost/api/rescue", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        baseline: {
          revenue: 50000,
          cogs: 20000,
          fixedCosts: 15000,
          variableCosts: 5000,
          cashOnHand: 20000,
        },
        context: { industry: "Retail" },
      }),
    });

    const res = await POST(req as never);
    expect(res.status).toBe(200);

    const data = await res.json();
    expect(Array.isArray(data.plans)).toBe(true);
    expect(data.plans.length).toBe(3);

    expect(data.plans[0].recommendations.priceChangePct).toBe(50);
    expect(data.plans[0].recommendations.conversionChangePct).toBe(-20);
    expect(data.plans[0].recommendations.marketingDeltaUsd).toBe(20000);
    expect(data.plans[0].profitDelta).toBeDefined();

    expect(data.plans[2].recommendations.priceChangePct).toBe(-30);
    expect(data.plans[2].recommendations.marketingDeltaUsd).toBe(-20000);
  });

  it("returns 400 when baseline is missing", async () => {
    const { POST } = await import("@/app/api/rescue/route");
    const req = new Request("http://localhost/api/rescue", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });

    const res = await POST(req as never);
    expect(res.status).toBe(400);
  });
});
