/**
 * Frankfurter API - FX rates (no API key required)
 */

export interface FrankfurterData {
  currency: string;
  rate: number;
  trend_pct_30d: number;
  unavailable: boolean;
  message?: string;
}

export async function fetchFrankfurterData(
  currency = "EUR"
): Promise<FrankfurterData> {
  const defaultResult: FrankfurterData = {
    currency,
    rate: 0,
    trend_pct_30d: 0,
    unavailable: true,
    message: "FX data unavailable",
  };

  try {
    const end = new Date();
    const start = new Date();
    start.setDate(start.getDate() - 30);
    const startStr = start.toISOString().slice(0, 10);
    const endStr = end.toISOString().slice(0, 10);

    const [latestRes, histRes] = await Promise.all([
      fetch(
        `https://api.frankfurter.app/latest?from=USD&to=${currency}`,
        { signal: AbortSignal.timeout(5000) }
      ),
      fetch(
        `https://api.frankfurter.app/${startStr}..${endStr}?from=USD&to=${currency}`,
        { signal: AbortSignal.timeout(5000) }
      ),
    ]);

    if (!latestRes.ok || !histRes.ok) return { ...defaultResult, message: "FX API error" };

    const latest = await latestRes.json();
    const hist = await histRes.json();

    const rate = latest?.rates?.[currency];
    if (typeof rate !== "number") return { ...defaultResult, message: "Invalid FX response" };

    const dates = hist?.rates ? Object.keys(hist.rates) : [];
    if (dates.length < 2) {
      return {
        currency,
        rate,
        trend_pct_30d: 0,
        unavailable: false,
      };
    }

    const sorted = dates.sort();
    const oldRate = hist.rates[sorted[0]]?.[currency];
    const trend_pct_30d =
      typeof oldRate === "number" && oldRate > 0
        ? ((rate - oldRate) / oldRate) * 100
        : 0;

    return {
      currency,
      rate,
      trend_pct_30d,
      unavailable: false,
    };
  } catch {
    return { ...defaultResult, message: "FX request failed" };
  }
}
