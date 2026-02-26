/**
 * FRED API - macroeconomic data
 * Requires FRED_API_KEY in env
 */

export interface FredData {
  inflation_yoy_pct: number;
  fed_funds_rate_pct: number;
  unemployment_rate_pct: number;
  unavailable: boolean;
  message?: string;
}

const FRED_BASE = "https://api.stlouisfed.org/fred/series/observations";

export async function fetchFredData(apiKey: string | undefined): Promise<FredData> {
  const defaultResult: FredData = {
    inflation_yoy_pct: 0,
    fed_funds_rate_pct: 0,
    unemployment_rate_pct: 0,
    unavailable: true,
    message: "Missing FRED_API_KEY",
  };

  if (!apiKey?.trim()) return defaultResult;

  try {
    const [inflation, fed, unemp] = await Promise.all([
      fetchSeries(apiKey, "CPIAUCSL", 12),
      fetchSeries(apiKey, "FEDFUNDS", 1),
      fetchSeries(apiKey, "UNRATE", 1),
    ]);

    if (inflation === null || fed === null || unemp === null) {
      return { ...defaultResult, message: "FRED data fetch failed" };
    }

    return {
      inflation_yoy_pct: inflation,
      fed_funds_rate_pct: fed,
      unemployment_rate_pct: unemp,
      unavailable: false,
    };
  } catch {
    return { ...defaultResult, message: "FRED request failed" };
  }
}

async function fetchSeries(
  apiKey: string,
  seriesId: string,
  monthsBack: number
): Promise<number | null> {
  const limit = seriesId === "CPIAUCSL" ? "13" : "2";
  const params = new URLSearchParams({
    series_id: seriesId,
    api_key: apiKey,
    file_type: "json",
    sort_order: "desc",
    limit,
  });

  const url = `${FRED_BASE}?${params}`;
  const res = await fetch(url);

  if (!res.ok) return null;

  const data = await res.json();
  const obs = data?.observations;
  if (!Array.isArray(obs) || obs.length < 2) return null;

  const latest = parseFloat(obs[0]?.value);
  const priorIdx = seriesId === "CPIAUCSL" ? Math.min(12, obs.length - 1) : 1;
  const prior = parseFloat(obs[priorIdx]?.value);
  if (Number.isNaN(latest) || Number.isNaN(prior)) return null;

  if (seriesId === "CPIAUCSL") {
    return ((latest - prior) / prior) * 100;
  }
  return latest;
}
