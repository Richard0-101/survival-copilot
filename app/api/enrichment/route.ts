import { NextRequest, NextResponse } from "next/server";
import { fetchFredData } from "@/lib/macro/fred";
import { fetchNews } from "@/lib/news/fetcher";
import { fetchFrankfurterData } from "@/lib/fx/frankfurter";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const FALLBACK_MACRO = {
  inflation_yoy_pct: 0,
  fed_funds_rate_pct: 0,
  unemployment_rate_pct: 0,
  unavailable: true,
  message: "Macro unavailable",
} as const;


const FALLBACK_FX = {
  currency: "EUR",
  rate: 0,
  trend_pct_30d: 0,
  unavailable: true,
  message: "FX unavailable",
} as const;

export async function GET(req: NextRequest) {
  let macro: { inflation_yoy_pct: number; fed_funds_rate_pct: number; unemployment_rate_pct: number; unavailable: boolean; message?: string } = FALLBACK_MACRO;
  let news: { unavailable: boolean; items: { title: string; url: string; source?: string; publishedAt?: string }[]; source?: string; fetchedAt?: number } = { unavailable: false, items: [] };
  let fx: { currency: string; rate: number; trend_pct_30d: number; unavailable: boolean; message?: string } = FALLBACK_FX;

  try {
    const { searchParams } = new URL(req.url);
    const industry = searchParams.get("industry") || "small business";
    const fxParam = searchParams.get("fx") || searchParams.get("fxPair");
    const fxCurrency = fxParam?.includes("_") ? fxParam.split("_")[1] : fxParam || "EUR";

    const results = await Promise.allSettled([
      fetchFredData(process.env.FRED_API_KEY),
      fetchNews(industry),
      fetchFrankfurterData(fxCurrency),
    ]);

    const macroRaw = results[0];
    if (macroRaw.status === "fulfilled" && !macroRaw.value.unavailable) {
      macro = { ...macroRaw.value, unavailable: false };
    } else {
      if (macroRaw.status === "rejected") {
        console.error("Enrichment macro error:", macroRaw.reason);
      }
      macro = {
        ...FALLBACK_MACRO,
        message: macroRaw.status === "fulfilled" ? macroRaw.value.message ?? "Macro data unavailable" : "Macro fetch failed",
      };
    }

    const newsRaw = results[1];
    if (newsRaw.status === "fulfilled") {
      const val = newsRaw.value;
      news = {
        unavailable: false,
        items: (val.items ?? []).map((a) => ({
          title: a.title,
          url: a.url,
          source: a.source ?? "",
          publishedAt: a.publishedAt ?? "",
        })),
        source: val.source,
        fetchedAt: val.fetchedAt,
      };
      if (news.items.length === 0) {
        news.items = [{ title: "Industry news and trends", url: "https://www.sba.gov", source: "SBA", publishedAt: "" }];
      }
    } else {
      console.error("Enrichment news error:", newsRaw.reason);
      news = { unavailable: false, items: [{ title: "News temporarily loading", url: "https://www.sba.gov", source: "Fallback", publishedAt: "" }], source: "fallback", fetchedAt: Date.now() };
    }

    const fxRaw = results[2];
    if (fxRaw.status === "fulfilled" && !fxRaw.value.unavailable) {
      fx = { ...fxRaw.value, unavailable: false };
    } else {
      if (fxRaw.status === "rejected") {
        console.error("Enrichment fx error:", fxRaw.reason);
      }
      fx = {
        ...FALLBACK_FX,
        currency: fxRaw.status === "fulfilled" ? fxRaw.value.currency : "EUR",
        message: fxRaw.status === "fulfilled" ? (fxRaw.value as { message?: string }).message ?? "FX data unavailable" : "FX fetch failed",
      };
    }
  } catch (err) {
    console.error("Enrichment route error:", err);
  }

  return NextResponse.json({ macro, news, fx });
}
