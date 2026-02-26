# Decision Copilot - Project Plan

## Phase 1: Project Scaffolding
- Initialize Next.js 14 (App Router) + TypeScript with pnpm
- Configure Tailwind CSS
- Add shadcn/ui (button, card, badge, slider, tabs, skeleton, table, separator)
- Add Recharts, Zod, React Hook Form, OpenAI SDK, Vitest

## Phase 2: Core Library Layer
- `lib/finance.ts` - Pure financial engine (baseline, scenario, breakeven, decision signal)
- `lib/storage.ts` - localStorage persistence for analyses
- `lib/utils.ts` - cn() and helpers
- `lib/macro/fred.ts` - FRED API (CPIAUCSL, FEDFUNDS, UNRATE)
- `lib/news/gdelt.ts` - GDELT 2.1 headlines (no key)
- `lib/fx/frankfurter.ts` - Frankfurter FX API (no key)
- `lib/ai/schema.ts` - Zod DecisionBrief schema
- `lib/ai/prompt.ts` - Prompt construction for OpenAI

## Phase 3: API Route
- `app/api/brief/route.ts` - POST handler, OpenAI SDK, Zod validation, Node runtime

## Phase 4: UI Components
- `components/sidebar.tsx` - Left navigation
- `components/header.tsx` - Top bar
- `components/metric-card.tsx` - Reusable metric display
- `components/onboarding-wizard.tsx` - Multi-step business baseline form
- `components/charts/` - Revenue vs costs, profit comparison, risk quadrant

## Phase 5: Tab Components
- `snapshot-tab.tsx` - Metrics, macro/news/fx cards, revenue chart
- `scenario-tab.tsx` - Sliders, baseline vs scenario, decision badge
- `decision-brief-tab.tsx` - Executive summary, ranked options, KPIs
- `action-plan-tab.tsx` - Table with copy
- `risk-radar-tab.tsx` - Risk table + quadrant scatter
- `export-tab.tsx` - JSON + Markdown download

## Phase 6: Pages & Layout
- `app/layout.tsx` - Root layout
- `app/page.tsx` - Landing → redirect or onboarding
- `app/dashboard/page.tsx` - Main dashboard with tabs

## Phase 7: Testing & Docs
- `tests/finance.test.ts` - Vitest unit tests for financial engine
- `README.md` - Setup, deploy, env vars
- `DEMO_SCRIPT.md` - 2-3 min demo script
- `.env.example` - Env template

## File Count: ~35 files
