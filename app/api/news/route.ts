import { NextRequest, NextResponse } from "next/server";
import { fetchNews } from "@/lib/news/fetcher";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const industry = searchParams.get("industry") || "small business";
    const skipCache = searchParams.get("refresh") === "1";

    const result = await fetchNews(industry, skipCache);

    return NextResponse.json({
      items: result.items,
      source: result.source,
      fetchedAt: result.fetchedAt,
    });
  } catch (err) {
    console.error("News API error:", err);
    return NextResponse.json(
      {
        items: [
          { title: "News temporarily unavailable", url: "https://www.sba.gov", source: "Fallback", publishedAt: "" },
        ],
        source: "fallback" as const,
        fetchedAt: Date.now(),
      },
      { status: 200 }
    );
  }
}
