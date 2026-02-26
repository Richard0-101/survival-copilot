/**
 * Reliable news fetcher with caching, exponential backoff, and RSS fallback.
 * Never returns "unavailable" - always provides items from live, cache, or fallback.
 */

import { XMLParser } from "fast-xml-parser";
import { getIndustryHeadlines } from "./googleNews";

export type NewsSource = "live" | "cached" | "fallback";

export type NewsItem = {
  title: string;
  url: string;
  source?: string;
  publishedAt?: string;
};

export type NewsResult = {
  items: NewsItem[];
  source: NewsSource;
  fetchedAt: number;
};

const CACHE_TTL_MS = 45 * 60 * 1000; // 45 min
const cache = new Map<string, { data: NewsResult; ts: number }>();

const FALLBACK_RSS_QUERIES = [
  "small business OR economy OR inflation OR hiring",
  "consumer spending OR retail OR small business",
  "small business OR economy",
];

async function fetchRss(url: string): Promise<NewsItem[]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: "application/rss+xml, application/xml, text/xml" },
    });
    clearTimeout(timeout);
    if (!res.ok) return [];
    const xml = await res.text();
    const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@_" });
    const parsed = parser.parse(xml);
    const channel = parsed?.rss?.channel ?? parsed?.feed;
    if (!channel) return [];
    let rawItems = channel.item ?? channel.entry;
    if (!rawItems) return [];
    if (!Array.isArray(rawItems)) rawItems = [rawItems];
    const items: NewsItem[] = [];
    for (let i = 0; i < Math.min(rawItems.length, 5); i++) {
      const item = rawItems[i];
      const title = (item?.title ?? item?.["media:title"] ?? "").trim();
      const link = item?.link ?? item?.id ?? item?.["atom:link"]?.["@_href"] ?? "";
      const href = typeof link === "string" ? link : link?.["@_href"] ?? "";
      const url = href.startsWith("http") ? href : (item?.guid ?? "");
      if (!title || !url.startsWith("http")) continue;
      items.push({
        title,
        url: typeof url === "string" ? url : (url?.["#text"] ?? ""),
        source: item?.source?.["#text"] ?? undefined,
        publishedAt: item?.pubDate ?? item?.published ?? undefined,
      });
    }
    return items;
  } catch {
    clearTimeout(timeout);
    return [];
  }
}

async function fetchFallbackNews(industry: string): Promise<NewsItem[]> {
  const queries = industry?.trim()
    ? [`${industry} OR small business`, ...FALLBACK_RSS_QUERIES]
    : FALLBACK_RSS_QUERIES;
  for (const q of queries) {
    const url = `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=en-US&gl=US&ceid=US:en`;
    const items = await fetchRss(url);
    if (items.length >= 2) return items.slice(0, 5);
  }
  return [
    { title: "Small business trends and economic indicators", url: "https://www.sba.gov", source: "SBA", publishedAt: "" },
    { title: "US small business outlook and policy updates", url: "https://www.sba.gov/news", source: "SBA", publishedAt: "" },
  ];
}

async function fetchWithBackoff(
  fn: () => Promise<{ unavailable: boolean; items: NewsItem[] }>,
  maxRetries = 2
): Promise<{ unavailable: boolean; items: NewsItem[] }> {
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const result = await fn();
      if (!result.unavailable && result.items?.length > 0) return result;
      if (attempt < maxRetries) {
        const delay = Math.pow(2, attempt) * 1000;
        await new Promise((r) => setTimeout(r, delay));
      }
    } catch (e) {
      if (attempt < maxRetries) {
        const delay = Math.pow(2, attempt) * 1000;
        await new Promise((r) => setTimeout(r, delay));
      }
    }
  }
  return { unavailable: true, items: [] };
}

export async function fetchNews(industry: string, skipCache = false): Promise<NewsResult> {
  const cacheKey = `news:${industry}`;
  if (!skipCache) {
    const cached = cache.get(cacheKey);
    if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
      return { ...cached.data, source: "cached" as const };
    }
  }

  const primary = await fetchWithBackoff(() => getIndustryHeadlines(industry));
  if (!primary.unavailable && primary.items.length > 0) {
    const result: NewsResult = {
      items: primary.items,
      source: "live",
      fetchedAt: Date.now(),
    };
    cache.set(cacheKey, { data: result, ts: Date.now() });
    return result;
  }

  const fallbackItems = await fetchFallbackNews(industry);
  const result: NewsResult = {
    items: fallbackItems,
    source: "fallback",
    fetchedAt: Date.now(),
  };
  cache.set(cacheKey, { data: result, ts: Date.now() });
  return result;
}
