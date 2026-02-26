import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { getIndustryHeadlines } from "@/lib/news/googleNews";

describe("getIndustryHeadlines", () => {
  const mockFetch = vi.fn();

  beforeEach(() => {
    vi.stubGlobal("fetch", mockFetch);
    mockFetch.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns 1-3 items on success", async () => {
    const rssXml = `<?xml version="1.0"?>
<rss version="2.0">
  <channel>
    <item>
      <title>Restaurant industry news</title>
      <link>https://example.com/1</link>
      <pubDate>Wed, 25 Feb 2026 12:00:00 GMT</pubDate>
      <source>Example News</source>
    </item>
    <item>
      <title>Economy update</title>
      <link>https://example.com/2</link>
      <pubDate>Wed, 25 Feb 2026 11:00:00 GMT</pubDate>
    </item>
  </channel>
</rss>`;

    mockFetch.mockResolvedValue({
      ok: true,
      text: async () => rssXml,
    });

    const result = await getIndustryHeadlines("restaurant");

    expect(result.unavailable).toBe(false);
    expect(result.items.length).toBeGreaterThanOrEqual(1);
    expect(result.items.length).toBeLessThanOrEqual(3);
    expect(result.items[0].title).toBe("Restaurant industry news");
    expect(result.items[0].url).toBe("https://example.com/1");
    expect(result.items[0].source).toBe("Example News");
  });

  it("returns unavailable when fetch throws", async () => {
    mockFetch.mockRejectedValue(new Error("Network error"));

    const result = await getIndustryHeadlines("retail");

    expect(result.unavailable).toBe(true);
    expect(result.items).toEqual([]);
  });

  it("returns unavailable when response not ok", async () => {
    mockFetch.mockResolvedValue({ ok: false });

    const result = await getIndustryHeadlines("retail");

    expect(result.unavailable).toBe(true);
    expect(result.items).toEqual([]);
  });

  it("uses default query when industry empty", async () => {
    mockFetch.mockResolvedValue({ ok: true, text: async () => "<rss><channel></channel></rss>" });

    await getIndustryHeadlines("");

    expect(mockFetch).toHaveBeenCalled();
    const url = typeof mockFetch.mock.calls[0][0] === "string"
      ? mockFetch.mock.calls[0][0]
      : (mockFetch.mock.calls[0][0] as Request).url;
    expect(url).toContain("small%20business");
    expect(url).toContain("hl=en-US");
    expect(url).toContain("gl=US");
  });
});
