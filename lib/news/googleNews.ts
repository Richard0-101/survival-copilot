/**
 * Google News RSS - Industry headlines (no API key, no rate limits)
 */

import { XMLParser } from "fast-xml-parser";

export type IndustryHeadline = {
  title: string;
  url: string;
  source?: string;
  publishedAt?: string;
};

export type IndustryHeadlinesResult = {
  unavailable: boolean;
  items: IndustryHeadline[];
};

function isValidLink(url: string): boolean {
  return typeof url === "string" && (url.startsWith("http://") || url.startsWith("https://"));
}

export async function getIndustryHeadlines(
  industry: string
): Promise<IndustryHeadlinesResult> {
  const query = (industry || "").trim()
    ? `${industry} OR small business OR economy`
    : "small business OR economy OR inflation OR hiring OR consumer spending";

  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-US&gl=US&ceid=US:en`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: "application/rss+xml, application/xml, text/xml" },
    });

    clearTimeout(timeout);

    if (!res.ok) {
      return { unavailable: true, items: [] };
    }

    const xml = await res.text();
    const parser = new XMLParser({
      ignoreAttributes: false,
      attributeNamePrefix: "@_",
    });
    const parsed = parser.parse(xml);

    const channel = parsed?.rss?.channel;
    if (!channel) {
      return { unavailable: true, items: [] };
    }

    let rawItems = channel.item;
    if (!rawItems) {
      return { unavailable: true, items: [] };
    }
    if (!Array.isArray(rawItems)) {
      rawItems = [rawItems];
    }

    const items: IndustryHeadline[] = [];
    for (let i = 0; i < Math.min(rawItems.length, 5) && items.length < 3; i++) {
      const item = rawItems[i];
      const title = (item?.title ?? "").trim();
      const link = item?.link ?? "";
      if (!title || !isValidLink(link)) continue;

      const src = item?.source;
      const source = typeof src === "string" ? src : (src?.["#text"] ?? src?._text);
      const publishedAt = item?.pubDate ?? "";

      items.push({
        title,
        url: link,
        source: typeof source === "string" ? source : undefined,
        publishedAt: typeof publishedAt === "string" ? publishedAt : undefined,
      });
    }

    if (items.length > 0) {
      return { unavailable: false, items };
    }
    return { unavailable: true, items: [] };
  } catch {
    clearTimeout(timeout);
    return { unavailable: true, items: [] };
  }
}
