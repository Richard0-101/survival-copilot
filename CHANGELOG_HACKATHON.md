# Hackathon Upgrades – Files Changed & Run Guide

## Summary of Changes

### 1. News Reliability
- **`lib/news/fetcher.ts`** (new): In-memory cache (TTL 45 min), exponential backoff (max 2 retries), RSS fallback (Google News queries)
- **`app/api/news/route.ts`** (new): GET `/api/news?industry=...&refresh=1` – returns items, source (live/cached/fallback), fetchedAt
- **`app/api/enrichment/route.ts`**: Uses `fetchNews` instead of `getIndustryHeadlines`; never returns "unavailable"
- **`components/snapshot-tab.tsx`**: Live/Cached/Fallback badge, Refresh button (disabled 10s after click), last updated timestamp
- **`app/dashboard/page.tsx`**: `handleRefreshNews`, `newsRefreshDisabled` state, passes `onRefreshNews` and `newsRefreshDisabled` to SnapshotTab

### 2. Demo Presets
- **`lib/presets.ts`** (new): 4 presets – Local Cafe, Retail Store, Home Services, E-commerce
- **`components/onboarding-wizard.tsx`**: Preset buttons on step 1 (Business Baseline) that autofill revenue, COGS, fixed/variable costs, cash, industry

### 3. AI Rescue Plan (3 plans)
- **`app/api/rescue/route.ts`**: Returns 3 plans (Conservative, Balanced, Aggressive) with recommendations, rationale, guardrails, profitDelta, runwayDelta
- **`components/scenario-tab.tsx`**: 3 plan cards; "Use this plan" applies sliders and triggers brief generation
- **`app/dashboard/page.tsx`**: `handleUsePlanAndBrief`, `RescuePlan` type with `plans[]`

### 4. Evidence-Locked Decision Brief
- **`lib/ai/schema.ts`**: Added `BriefEvidence` type (scenarioDeltas, evidenceSources, assumptions, confidence)
- **`app/api/brief/route.ts`**: Uses `fetchNews`, computes `briefEvidence` (confidence heuristic from data completeness + volatility), returns `briefEvidence`
- **`components/decision-brief-tab.tsx`**: Evidence & assumptions card, confidence badge, "Copy for email" button
- **`app/dashboard/page.tsx`**: `briefEvidence` state, passes to DecisionBriefTab
- **`lib/storage.ts`**: Added `briefEvidence` to `StoredAnalysis`

### Tests Updated
- **`tests/enrichment.test.ts`**: Adjusted for news always having items
- **`tests/rescue.test.ts`**: Updated for 3-plan response shape

---

## How to Run Locally

```bash
# Install dependencies
pnpm install

# Run dev server
pnpm dev

# Run tests
pnpm test

# Production build
pnpm run build
```

## Environment

- `OPENAI_API_KEY` in `.env.local` (required for brief + rescue)
- `FRED_API_KEY` (optional, for macro)
- `OPENAI_MODEL` (optional, default `gpt-4o` for brief, `gpt-4o-mini` for rescue)
