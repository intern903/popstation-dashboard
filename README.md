# Pop Station — Business Advisor

A premium, AI-powered business advisor web app. Drop in a website or Google
Business Profile URL, answer a few quick questions, and get an interactive,
consultant-grade growth report in ~30 seconds.

Styled to match the **Pop Station** brand — warm, editorial, and soulful:
a cream canvas, the coral / amber / sage / blush palette, **Fraunces** display
serif with italic accent words, **Instrument Sans** body, the four-point star
mark, pill buttons, and subtle motion instead of walls of text.

## Brand system

- Palette: cream `#f7ede2`, coral `#f28482`, amber `#f6bd60`, blush `#f5cac3`,
  sage `#84a59d`, ink `#2b211b`, clay `#5a4a42`, warm-white cards `#fffdfa`
- Fonts: Fraunces (display, with `SOFT`/`WONK` axes) + Instrument Sans (body)
- Accents: `.text-gradient` coral→amber headings, `.bg-brand-gradient`,
  `.hero-glow`, `.ink-underline`, film `.grain`, four-point `StarMark`

## Stack

- **Next.js 14** (App Router) · **React 18** · **TypeScript**
- **Tailwind CSS** + **shadcn/ui** primitives
- **Framer Motion** for micro-interactions & transitions
- **Lucide** icons
- **jsPDF** + **html2canvas** for PDF export

## Flow

1. **Website** — enter a website or Google Business Profile URL
2. **Business** — industry, business type, primary goal, biggest challenges (multi-select)
3. **Analysis** — animated loading experience with changing status messages
4. **Report** — an interactive dashboard, not a document:
   - **Report header** — business name, URL, date (in the PDF too)
   - **Quick wins this week** — 3 checkable actions with a "N of 3 done" counter
   - **Business Snapshot** — stage, animated maturity ring with a 4-part score
     breakdown (Website · Automation · Retention · Data), strengths, and an
     expandable bottleneck accordion — each finding carries a "We noticed…"
     line grounded in the actual site
   - **Your Action Plan** — a live score simulator: tick actions and the overall
     score + relevant sub-score rise; sort by Easiest / Highest impact; progress
     saved per-report in `localStorage`
   - **Top 3 Growth Opportunities** — each with a 3-step mini-plan, a suggested
     tool, and an inline **"Ask a follow-up"** Q&A
   - **Recommended Pop Station Service** — featured card with a "Why this one"
     tied to the user's findings, outcomes, and CTA

Findings are grounded in the submitted website: the server reads it and derives
real signals. If the site can't be read, the report falls back gracefully and is
labelled as based on the form answers only.

The report can be **downloaded as PDF** (the score number and every section
render) and **shared** via a link (Web Share API with clipboard fallback).
Shared links encode the report, so recipients see the exact same dashboard.

## Getting started

```bash
npm install
npm run dev       # http://localhost:3000
```

Production build:

```bash
npm run build && npm run start
```

## AI / analysis engine

Analysis runs server-side at `POST /api/analyze`, which (1) reads the submitted
site (`lib/siteFetch.ts`), (2) drafts the report with a deterministic,
consultant-grade engine (`lib/analyzer.ts`) grounded in those signals, and
(3) optionally refines the copy with an LLM, always re-validating the result
(`lib/normalize.ts`). Follow-up questions go to `POST /api/ask` (rate-limited,
length-limited, with an on-topic offline fallback). The deterministic path means
the app always returns a complete, tailored report with no external dependency.

To layer an LLM on top for sharper copy and site-grounded evidence, set a valid
Anthropic key:

```bash
# .env.local
ANTHROPIC_API_KEY=sk-ant-...
```

When present, the API asks the model to refine the copy while preserving the
exact report structure; any failure falls back to the built-in engine.

> The provided integration key is stored in `.env.local` as `AI_API_KEY` for
> reference. `.env*.local` files are gitignored.

## Project structure

```
app/
  page.tsx            # flow orchestrator + shared-link loading
  api/analyze/route.ts
components/
  steps/              # StepUrl, StepBusinessInfo, StepAnalysis
  report/             # Report, BusinessSnapshot, GrowthOpportunities, RecommendedService
  animated/           # CountUp, CircularProgress
  ui/                 # shadcn primitives
lib/
  analyzer.ts         # consultant engine
  export.ts           # PDF + share helpers
  types.ts, options.ts
```
