# Decision Copilot

AI-powered strategic intelligence for US small businesses. Collect a business baseline, run financial scenarios, and get structured AI decision briefs.

## Features

- **Business Baseline** – Revenue, COGS, fixed/variable costs, cash on hand
- **Scenario Lab** – Sliders for price, conversion, COGS, marketing, headcount
- **Financial Engine** – Pure local math (no AI): profit, runway, breakeven, decision signals
- **Live Data** – FRED macro, GDELT news, Frankfurter FX (optional)
- **Decision Brief** – OpenAI-generated JSON: options, KPIs, risks, action plan
- **Export** – JSON and Markdown reports

## Tech Stack

- Next.js 14 (App Router)
- TypeScript
- Tailwind CSS
- shadcn/ui
- Recharts
- Zod, React Hook Form
- OpenAI SDK
- Vitest

## Setup

```bash
pnpm install   # or: npm install
cp .env.example .env
# Add OPENAI_API_KEY (required for Decision Brief)
# Add FRED_API_KEY (optional, for macro data)
```

## Run

```bash
pnpm dev   # or: npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Test

```bash
pnpm test
```

## Deploy (Vercel)

1. Push to GitHub
2. Import in Vercel
3. Add env vars: `OPENAI_API_KEY`, `OPENAI_MODEL`, `FRED_API_KEY` (optional)
4. Deploy

## Environment Variables

| Variable        | Required | Description                    |
|-----------------|----------|--------------------------------|
| OPENAI_API_KEY  | Yes      | OpenAI API key for briefs      |
| OPENAI_MODEL    | No       | Model (default: gpt-4o)        |
| FRED_API_KEY    | No       | FRED API key for macro data    |

GDELT and Frankfurter APIs require no keys.
