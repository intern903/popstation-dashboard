import type {
  Action,
  AnalysisReport,
  Bottleneck,
  BusinessStage,
  Effort,
  Impact,
  Opportunity,
  RecommendedService,
  SiteBasis,
  Snapshot,
  Strength,
  SubScore,
  SubScoreKey,
} from "./types";
import { REPORT_VERSION, SUB_SCORE_KEYS } from "./types";
import type { SiteSignals } from "./siteFetch";

/**
 * Consultant-grade heuristic engine.
 *
 * Produces the full report schema deterministically, grammatically, and
 * tailored to the business type. When site signals are available, findings are
 * grounded in real observations; otherwise evidence is left empty and the
 * report is labelled as based on the form answers only.
 *
 * The API route may layer an LLM on top for sharper copy, but this guarantees
 * a complete, valid, specific report with no external dependency.
 */

// ── helpers ──────────────────────────────────────────────────────────────

function extractDomain(raw: string): { name: string; domain: string; url: string } {
  let url = (raw || "").trim();
  if (!url) return { name: "Your Business", domain: "your-business.com", url: "" };
  if (!/^https?:\/\//i.test(url)) url = "https://" + url;
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, "");
    const core = host.split(".")[0] || host;
    const name = core.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
    return { name, domain: host, url };
  } catch {
    return { name: "Your Business", domain: raw, url };
  }
}

function resolveIndustry(input: BusinessInputLike): string {
  if (input.industry === "Other" && input.industryOther?.trim()) {
    return input.industryOther.trim();
  }
  return input.industry || "business";
}

const GOAL_PHRASE: Record<string, string> = {
  "Increase revenue": "growing revenue",
  "Generate more leads": "generating more leads",
  "Automate operations": "automating operations",
  "Improve customer retention": "improving customer retention",
  "Expand to new markets": "expanding into new markets",
  "Build brand awareness": "building brand awareness",
};
function goalPhrase(goal: string): string {
  return GOAL_PHRASE[goal] || goal.toLowerCase();
}

interface Vocab {
  audience: string; // who they serve
  leadWord: string; // a prospective customer
  leadsPlural: string;
  revenue: string; // the thing they grow
  growth: string; // the growth outcome
  pipeline: string; // the acquisition funnel
}
function vocabFor(type: string): Vocab {
  switch (type) {
    case "Non-profit":
      return {
        audience: "supporters",
        leadWord: "new supporter",
        leadsPlural: "new supporters",
        revenue: "donations",
        growth: "impact",
        pipeline: "supporter funnel",
      };
    case "Marketplace":
      return {
        audience: "buyers and sellers",
        leadWord: "new sign-up",
        leadsPlural: "sign-ups",
        revenue: "GMV",
        growth: "marketplace activity",
        pipeline: "supply and demand",
      };
    case "Local / Brick-and-mortar":
      return {
        audience: "local customers",
        leadWord: "enquiry",
        leadsPlural: "enquiries and walk-ins",
        revenue: "sales",
        growth: "footfall and bookings",
        pipeline: "local demand",
      };
    case "B2B":
    case "Agency":
      return {
        audience: "clients",
        leadWord: "lead",
        leadsPlural: "qualified leads",
        revenue: "revenue",
        growth: "pipeline",
        pipeline: "sales pipeline",
      };
    default:
      return {
        audience: "customers",
        leadWord: "lead",
        leadsPlural: "leads",
        revenue: "revenue",
        growth: "growth",
        pipeline: "customer funnel",
      };
  }
}

export interface BusinessInputLike {
  url: string;
  industry: string;
  industryOther?: string;
  businessType: string;
  goal: string;
  challenges: string[];
}

function hasChallenge(challenges: string[], key: string): boolean {
  return challenges.some((c) => c.toLowerCase().includes(key));
}

// ── evidence grounded in the actual site ──────────────────────────────────

type Theme =
  | "visibility"
  | "automation"
  | "leads"
  | "conversion"
  | "support"
  | "data"
  | "brand"
  | "scaling"
  | "retention";

function evidenceFor(theme: Theme, s?: SiteSignals): string {
  if (!s || !s.readable) return ""; // nothing observed → say nothing
  switch (theme) {
    case "visibility":
      if (!s.description)
        return "Your homepage has no meta description, which search engines show in results.";
      if (!s.social.length)
        return "No social profile links were found to help people discover you.";
      return s.title ? `Your title tag reads “${s.title.slice(0, 70)}”.` : "";
    case "conversion":
      if (!s.hasBooking && !s.hasContact)
        return "We couldn't find a clear booking or contact call-to-action on your homepage.";
      return "You have a contact path, but it may not be the clearest next step for visitors.";
    case "leads":
      if (!s.hasForm) return "No lead-capture form was visible on your homepage.";
      return "You have a form, but no visible incentive to earn the opt-in.";
    case "support":
      if (!s.hasChat)
        return "No live-chat or instant-support option was visible to visitors.";
      return "You offer live chat — automating it could speed up replies.";
    case "data":
      if (!s.hasAnalytics)
        return "No analytics tracking was detected, so results are hard to measure.";
      return "Analytics is installed; the next step is acting on what it shows.";
    case "brand":
      if (s.wordCount && s.wordCount < 120)
        return "Your homepage copy is light, so your value may not land quickly.";
      if (!s.description)
        return "Without a meta description, your pitch is missing where it counts.";
      return "Your messaging is present but could be sharper.";
    case "automation":
      // Not directly visible, but observable proxies hint at manual effort.
      if (!s.hasBooking && !s.hasForm)
        return "No booking or forms were found, so enquiries likely need manual follow-up.";
      if (!s.hasChat)
        return "No automation or chat was visible, so routine questions are handled by hand.";
      return "Your site has some self-serve pieces — more could be automated behind them.";
    case "retention":
      if (!s.hasForm && !s.social.length)
        return "No email capture or social links were found, so there's little to bring visitors back.";
      if (!s.hasChat)
        return "No post-visit touchpoint (chat or capture) was obvious for staying in touch.";
      return "You have channels to reach people again — a lifecycle flow would use them.";
    case "scaling":
      if (s.wordCount && s.wordCount < 200)
        return "Your homepage is light on detail, which can slow down scaling trust.";
      return "Your site covers the basics; repeatable systems would help it scale.";
    default:
      return "";
  }
}

function positiveEvidence(s?: SiteSignals): string[] {
  if (!s || !s.readable) return [];
  const out: string[] = [];
  if (s.hasHttps) out.push("Your site loads securely over HTTPS.");
  if (s.description) out.push("Your homepage has a clear meta description for search.");
  if (s.hasBooking) out.push("You already offer online booking.");
  if (s.hasAnalytics) out.push("Analytics tracking is already in place.");
  if (s.social.length) out.push(`You're active on ${s.social.join(", ")}.`);
  if (s.hasChat) out.push("You already offer live chat to visitors.");
  return out;
}

// ── strengths ──────────────────────────────────────────────────────────────

function strengthsFor(input: BusinessInputLike, s?: SiteSignals): Strength[] {
  const v = vocabFor(input.businessType);
  const industry = resolveIndustry(input);
  const bank: Record<string, string> = {
    "SaaS / Software": "Product-led foundation with recurring revenue potential",
    "E-commerce / Retail": "Direct customer relationships and first-party data",
    "Professional Services": "Deep expertise and high-trust client relationships",
    "Health & Wellness": "A loyal audience and strong word-of-mouth potential",
    "Real Estate": "High-value transactions and local market knowledge",
    "Food & Beverage": "Repeat local demand and strong brand affinity",
    "Marketing & Agency": "Creative capability and a portfolio of results",
    Education: "A mission-driven audience and a content advantage",
    "Finance & Fintech": "A trust-sensitive niche with clear ROI on efficiency",
    Manufacturing: "Established operations and deep process know-how",
    "Hospitality & Travel": "An experience-led brand and repeat guests",
    "Non-profit": "A mission that earns trust and committed supporters",
    "Media / Community": "An engaged audience and a content flywheel",
    "Pets / Animals": "A passionate, high-repeat customer base",
  };

  const texts: string[] = [];
  texts.push(bank[input.industry] || `A clear focus in ${industry.toLowerCase()} with a defined offer`);

  if (input.goal === "Automate operations")
    texts.push("Operationally minded — ready to put AI to work");
  else if (input.goal === "Generate more leads")
    texts.push(`Clear demand to capture among ${v.audience}`);
  else if (input.goal === "Increase revenue")
    texts.push(`Momentum and appetite to grow ${v.revenue}`);
  else if (input.goal === "Improve customer retention")
    texts.push(`An existing base of ${v.audience} worth keeping close`);
  else texts.push(`A clear goal — ${goalPhrase(input.goal)} — to rally around`);

  if (input.businessType === "B2B" || input.businessType === "Agency")
    texts.push("High-value client relationships worth nurturing");
  else if (input.businessType === "Local / Brick-and-mortar")
    texts.push("A strong local presence to amplify online");
  else if (input.businessType === "Non-profit")
    texts.push("A story that supporters want to share");
  else texts.push("A digital-first model that scales efficiently");

  // When the site is readable, give every strength an observed evidence line:
  // prefer positive signals, then fall back to any observed fact.
  const pool =
    s && s.readable ? [...positiveEvidence(s), ...s.observed] : [];
  return texts
    .slice(0, 3)
    .map((text, i) => ({ text, evidence: pool[i] || "" }));
}

// ── bottlenecks (expandable) ────────────────────────────────────────────────

interface BnTemplate {
  theme: Theme;
  make: (v: Vocab) => Omit<Bottleneck, "id" | "evidence">;
}

const BN_BANK: Record<string, BnTemplate> = {
  "Low online visibility": {
    theme: "visibility",
    make: (v) => ({
      title: "Low online visibility",
      summary: `Hard for ready-to-act ${v.audience} to find you.`,
      why: "Search engines don't have enough clear, keyword-rich content to rank your pages.",
      firstStep:
        "Add a clear title tag and meta description to your homepage and top 3 pages.",
      effort: "Easy",
      effortTag: "Easy · 1 hour",
      impact: "High",
      tool: "Google Search Console + Google Business Profile",
      serviceName: "Pop Station Growth Engine",
      subScore: "Website",
    }),
  },
  "Manual, repetitive work": {
    theme: "automation",
    make: () => ({
      title: "Manual, repetitive work",
      summary: "Team hours lost to tasks AI could handle.",
      why: "Routine steps are done by hand because no automation connects your tools.",
      firstStep: "List your 5 most-repeated weekly tasks and pick one to automate first.",
      effort: "Medium",
      effortTag: "Medium · an afternoon",
      impact: "High",
      tool: "Zapier or Make, then custom AI agents",
      serviceName: "Pop Station Accelerator",
      subScore: "Automation",
    }),
  },
  "Not enough leads": {
    theme: "leads",
    make: (v) => ({
      title: `Not enough ${v.leadsPlural}`,
      summary: `Too few ${v.leadsPlural} are coming in to hit your ${v.growth} goal.`,
      why: "Not enough qualified traffic is reaching a clear next step.",
      firstStep: "Add one lead magnet or clear CTA to your highest-traffic page.",
      effort: "Medium",
      effortTag: "Medium · a day",
      impact: "High",
      tool: "A simple landing page + email capture (e.g. ConvertKit)",
      serviceName: "Pop Station Growth Engine",
      subScore: "Website",
    }),
  },
  "Poor conversion rates": {
    theme: "conversion",
    make: (v) => ({
      title: "Poor conversion rates",
      summary: `Visitors aren't turning into ${v.leadsPlural}.`,
      why: "The path from landing to action has friction or an unclear call-to-action.",
      firstStep: "Make your primary CTA the most obvious thing on the page this week.",
      effort: "Easy",
      effortTag: "Easy · 2 hours",
      impact: "High",
      tool: "Microsoft Clarity (free heatmaps)",
      serviceName: "Pop Station Growth Engine",
      subScore: "Website",
    }),
  },
  "Slow customer support": {
    theme: "support",
    make: () => ({
      title: "Slow customer support",
      summary: "Response lag hurts retention and reviews.",
      why: "Every question is handled manually, so replies wait for a human.",
      firstStep: "Draft answers to your top 10 questions and add an FAQ or chatbot.",
      effort: "Medium",
      effortTag: "Medium · a day",
      impact: "Medium",
      tool: "An AI support assistant / helpdesk",
      serviceName: "Pop Station Accelerator",
      subScore: "Retention",
    }),
  },
  "No data / analytics": {
    theme: "data",
    make: () => ({
      title: "No data / analytics",
      summary: "Decisions made on gut, not signal.",
      why: "Without tracking, you can't see what's working or where visitors drop off.",
      firstStep: "Install analytics and define 3 key metrics to watch weekly.",
      effort: "Easy",
      effortTag: "Easy · 1 hour",
      impact: "Medium",
      tool: "Google Analytics 4 or Plausible",
      serviceName: "Pop Station Scale OS",
      subScore: "Data",
    }),
  },
  "Weak brand presence": {
    theme: "brand",
    make: () => ({
      title: "Weak brand presence",
      summary: "You blend in instead of standing out.",
      why: "Your message and visuals aren't consistent or distinctive enough to stick.",
      firstStep: "Write one sharp sentence on who you help and how — put it up top.",
      effort: "Easy",
      effortTag: "Easy · 2 hours",
      impact: "Medium",
      tool: "A simple brand & message guide",
      serviceName: "Pop Station Launchpad",
      subScore: "Website",
    }),
  },
  "Scaling the team": {
    theme: "scaling",
    make: () => ({
      title: "Scaling the team",
      summary: "Growth is outpacing your systems and headcount.",
      why: "Processes live in people's heads, so growth adds chaos, not capacity.",
      firstStep: "Document one core process end-to-end so it can be delegated or automated.",
      effort: "Involved",
      effortTag: "Involved · a week",
      impact: "Medium",
      tool: "Process docs + an automation layer",
      serviceName: "Pop Station Scale OS",
      subScore: "Automation",
    }),
  },
};

const BN_FALLBACK_ORDER = [
  "Low online visibility",
  "Manual, repetitive work",
  "No data / analytics",
];

function bottlenecksFor(input: BusinessInputLike, s?: SiteSignals): Bottleneck[] {
  const v = vocabFor(input.businessType);
  const selected = input.challenges.filter((c) => BN_BANK[c]);
  const keys = [...selected];
  for (const k of BN_FALLBACK_ORDER) {
    if (keys.length >= 3) break;
    if (!keys.includes(k)) keys.push(k);
  }
  return keys.slice(0, 4).map((k, i) => {
    const t = BN_BANK[k];
    const base = t.make(v);
    return {
      ...base,
      id: `bn-${i}`,
      evidence: evidenceFor(t.theme, s),
    };
  });
}

// ── sub-scores ──────────────────────────────────────────────────────────────

function subScoresFor(
  input: BusinessInputLike,
  s: SiteSignals | undefined,
  bottlenecks: Bottleneck[]
): SubScore[] {
  const ch = input.challenges;
  const readable = !!s?.readable;

  // base values
  let website = 56;
  if (hasChallenge(ch, "visibility")) website -= 16;
  if (hasChallenge(ch, "conversion")) website -= 12;
  if (hasChallenge(ch, "brand")) website -= 8;
  if (hasChallenge(ch, "lead")) website -= 6;
  if (readable) {
    if (s!.description) website += 8;
    if (s!.hasBooking) website += 7;
    if (s!.hasContact) website += 4;
    if (s!.social.length) website += 4;
    if (s!.hasHttps) website += 4;
    if (!s!.description) website -= 6;
  }

  let automation = 58;
  if (hasChallenge(ch, "manual")) automation -= 20;
  if (hasChallenge(ch, "scaling")) automation -= 10;
  if (input.goal === "Automate operations") automation -= 8;
  if (readable && s!.hasChat) automation += 6;

  let retention = 60;
  if (hasChallenge(ch, "support")) retention -= 14;
  if (hasChallenge(ch, "conversion")) retention -= 6;
  if (input.goal === "Improve customer retention") retention -= 8;
  if (readable && s!.hasChat) retention += 6;

  let data = 56;
  if (hasChallenge(ch, "data")) data -= 22;
  if (readable) data += s!.hasAnalytics ? 14 : -10;

  const clamp = (n: number) => Math.max(18, Math.min(92, Math.round(n)));
  const base: Record<SubScoreKey, number> = {
    Website: clamp(website),
    Automation: clamp(automation),
    Retention: clamp(retention),
    Data: clamp(data),
  };

  // potential = current + lift from mapped bottlenecks (weights come from data)
  const lift: Record<SubScoreKey, number> = {
    Website: 0,
    Automation: 0,
    Retention: 0,
    Data: 0,
  };
  const topAction: Partial<Record<SubScoreKey, string>> = {};
  for (const b of bottlenecks) {
    const pts = pointsFor(b.effort, b.impact);
    lift[b.subScore] += pts;
    if (!topAction[b.subScore]) topAction[b.subScore] = b.title.toLowerCase();
  }

  const labels: Record<SubScoreKey, string> = {
    Website: "Website & SEO",
    Automation: "Automation",
    Retention: "Retention",
    Data: "Data",
  };

  return SUB_SCORE_KEYS.map((key) => {
    const value = base[key];
    const potential = Math.min(95, value + lift[key]);
    const note =
      lift[key] > 0 && topAction[key]
        ? `Fix ${topAction[key]} to move from ${value} to about ${potential}.`
        : value >= 75
          ? "Strong — keep it sharp."
          : "Solid base — small tweaks compound here.";
    return { key, label: labels[key], value, potential, note };
  });
}

function pointsFor(effort: Effort, impact: Impact): number {
  const impactW = impact === "High" ? 9 : impact === "Medium" ? 6 : 4;
  // easier wins are weighted slightly higher for momentum
  const effortBonus = effort === "Easy" ? 1 : 0;
  return impactW + effortBonus;
}

// ── actions (quick wins + action plan) ──────────────────────────────────────

function actionsFor(bottlenecks: Bottleneck[]): Action[] {
  const actions: Action[] = bottlenecks.map((b, i) => ({
    id: `act-${i}`,
    text: b.firstStep,
    effort: b.effort,
    effortTag: b.effortTag,
    impact: b.impact,
    points: pointsFor(b.effort, b.impact),
    subScore: b.subScore,
    source: b.title,
    quickWin: false,
  }));

  // quick wins = the 3 with the best momentum (easy first, then impact)
  const effortRank: Record<Effort, number> = { Easy: 0, Medium: 1, Involved: 2 };
  const impactRank: Record<Impact, number> = { High: 0, Medium: 1, Low: 2 };
  const order = [...actions].sort((a, b) => {
    if (effortRank[a.effort] !== effortRank[b.effort])
      return effortRank[a.effort] - effortRank[b.effort];
    return impactRank[a.impact] - impactRank[b.impact];
  });
  order.slice(0, 3).forEach((a) => (a.quickWin = true));
  return actions;
}

// ── opportunities (with mini-plans) ─────────────────────────────────────────

interface OppTemplate {
  theme: Theme;
  match: (i: BusinessInputLike) => boolean;
  weight: (i: BusinessInputLike) => number;
  opp: Omit<Opportunity, "id" | "evidence">;
}

const OPP_BANK: OppTemplate[] = [
  {
    theme: "visibility",
    match: (i) => hasChallenge(i.challenges, "visibility") || i.goal === "Generate more leads",
    weight: (i) => (hasChallenge(i.challenges, "visibility") ? 3 : 1.5),
    opp: {
      icon: "Search",
      title: "Own Local & Organic Search",
      description: "Rank for the terms buyers actually use so the right people find you first.",
      impact: "High",
      plan: [
        "Claim and complete your Google Business Profile.",
        "Target 5 buyer-intent keywords across your top pages.",
        "Earn 3 local reviews or backlinks this month.",
      ],
      tool: "Google Search Console",
    },
  },
  {
    theme: "automation",
    match: (i) => hasChallenge(i.challenges, "manual") || i.goal === "Automate operations",
    weight: (i) => (hasChallenge(i.challenges, "manual") ? 3 : 2),
    opp: {
      icon: "Workflow",
      title: "Automate Repetitive Workflows",
      description: "Deploy AI agents to handle busywork and free your team for higher-value work.",
      impact: "High",
      plan: [
        "Map your 5 most-repeated weekly tasks.",
        "Automate the highest-volume one first.",
        "Layer an AI agent onto the rest.",
      ],
      tool: "Zapier / Make + AI",
    },
  },
  {
    theme: "support",
    match: (i) => hasChallenge(i.challenges, "support") || i.goal === "Improve customer retention",
    weight: () => 2,
    opp: {
      icon: "MessageCircle",
      title: "AI-Powered Customer Support",
      description: "Answer instantly around the clock and turn support into a retention engine.",
      impact: "Medium",
      plan: [
        "Collect your top 10 customer questions.",
        "Train an AI assistant on your answers.",
        "Hand off only the edge cases to a human.",
      ],
      tool: "AI helpdesk / chatbot",
    },
  },
  {
    theme: "conversion",
    match: (i) => hasChallenge(i.challenges, "conversion"),
    weight: () => 2.5,
    opp: {
      icon: "MousePointerClick",
      title: "Optimize Your Conversion Funnel",
      description: "Fix the leaks between visit and action to get more from the traffic you already have.",
      impact: "High",
      plan: [
        "Set one clear primary CTA per page.",
        "Remove fields and friction from forms.",
        "A/B test your headline and offer.",
      ],
      tool: "Microsoft Clarity",
    },
  },
  {
    theme: "data",
    match: (i) => hasChallenge(i.challenges, "data") || i.goal === "Increase revenue",
    weight: (i) => (hasChallenge(i.challenges, "data") ? 2.5 : 1),
    opp: {
      icon: "BarChart3",
      title: "Turn Data Into Decisions",
      description: "Unify your metrics into one view so you act on signal, not guesswork.",
      impact: "Medium",
      plan: [
        "Install analytics and goal tracking.",
        "Pick 3 metrics that map to outcomes.",
        "Review them weekly in one dashboard.",
      ],
      tool: "GA4 / Looker Studio",
    },
  },
  {
    theme: "brand",
    match: (i) => hasChallenge(i.challenges, "brand") || i.goal === "Build brand awareness",
    weight: () => 2,
    opp: {
      icon: "Sparkles",
      title: "Sharpen Brand & Content",
      description: "Ship a consistent, distinctive brand that earns trust and travels by word of mouth.",
      impact: "Medium",
      plan: [
        "Write a one-line value proposition.",
        "Apply it consistently across pages.",
        "Ship a simple visual style guide.",
      ],
      tool: "Brand message guide",
    },
  },
  {
    theme: "scaling",
    match: (i) => i.goal === "Expand to new markets" || hasChallenge(i.challenges, "scaling"),
    weight: () => 1.8,
    opp: {
      icon: "Globe",
      title: "Build Systems to Scale",
      description: "Put repeatable, AI-assisted systems in place so growth doesn't break operations.",
      impact: "Medium",
      plan: [
        "Document one core process.",
        "Automate the repetitive parts.",
        "Templatize it so it's repeatable.",
      ],
      tool: "Process docs + automation",
    },
  },
];

function pickOpportunities(input: BusinessInputLike, s?: SiteSignals): Opportunity[] {
  const scored = OPP_BANK.filter((t) => t.match(input))
    .map((t) => ({ t, w: t.weight(input) }))
    .sort((a, b) => b.w - a.w);

  const chosen: OppTemplate[] = [];
  const seen = new Set<string>();
  for (const { t } of scored) {
    if (seen.has(t.opp.title)) continue;
    chosen.push(t);
    seen.add(t.opp.title);
    if (chosen.length === 3) break;
  }
  // fill if fewer than 3 matched
  for (const t of OPP_BANK) {
    if (chosen.length === 3) break;
    if (!seen.has(t.opp.title)) {
      chosen.push(t);
      seen.add(t.opp.title);
    }
  }

  const impactRank = (x: Impact) => (x === "High" ? 3 : x === "Medium" ? 2 : 1);
  return chosen
    .sort((a, b) => impactRank(b.opp.impact) - impactRank(a.opp.impact))
    .slice(0, 3)
    .map((t, i) => ({
      ...t.opp,
      id: `op-${i}`,
      evidence: evidenceFor(t.theme, s),
    }));
}

// ── recommended service ─────────────────────────────────────────────────────

function pickService(
  input: BusinessInputLike,
  stage: BusinessStage,
  bottlenecks: Bottleneck[]
): RecommendedService {
  const v = vocabFor(input.businessType);
  const top = bottlenecks[0];
  const automation =
    hasChallenge(input.challenges, "manual") || input.goal === "Automate operations";
  const leadGen =
    hasChallenge(input.challenges, "visibility") ||
    hasChallenge(input.challenges, "lead") ||
    input.goal === "Generate more leads" ||
    input.goal === "Build brand awareness";

  const whyStage = `You're at the ${stage} stage, where this is the highest-leverage move.`;
  const whyBottleneck = top
    ? `It directly targets your top gap: ${top.title.toLowerCase()}.`
    : `It's aligned with your goal of ${goalPhrase(input.goal)}.`;

  if (stage === "Startup") {
    return {
      badge: "Recommended",
      name: "Pop Station Launchpad",
      reason: `You're building momentum. A sharp digital foundation and an AI-ready presence will help you get found and convert your first wave of ${v.audience}.`,
      outcomes: [
        "Launch a high-converting online presence",
        `Get discovered by your ideal ${v.audience}`,
        `Start capturing ${v.leadsPlural} on autopilot`,
      ],
      cta: "Book a Strategy Call",
      why: [whyStage, whyBottleneck],
    };
  }
  if (automation && (stage === "Scale" || stage === "Mature")) {
    return {
      badge: "Recommended",
      name: "Pop Station Accelerator",
      reason:
        "Your business has real traction but leans on manual processes. Custom internal AI tools will cut repetitive work and let your team scale without adding headcount.",
      outcomes: [
        "Save hours of operational time each week",
        "Improve team productivity and focus",
        "Scale confidently with AI systems",
      ],
      cta: "Book a Strategy Call",
      why: [whyStage, whyBottleneck],
    };
  }
  if (leadGen) {
    return {
      badge: "Recommended",
      name: "Pop Station Growth Engine",
      reason: `You have a strong offer, but demand isn't compounding yet. An AI-driven growth system will boost visibility and turn more visitors into ${v.leadsPlural}.`,
      outcomes: [
        "Increase visibility where buyers look",
        `Attract more qualified ${v.leadsPlural}`,
        `Convert traffic into predictable ${v.growth}`,
      ],
      cta: "Book a Strategy Call",
      why: [whyStage, whyBottleneck],
    };
  }
  return {
    badge: "Recommended",
    name: "Pop Station Scale OS",
    reason:
      "You've proven the model — now it's about compounding. An AI operating system unifies your data, automations, and growth so the whole business scales as one.",
    outcomes: [
      "Unify data into one source of truth",
      "Automate growth and operations end-to-end",
      `Scale ${v.growth} without scaling chaos`,
    ],
    cta: "Book a Strategy Call",
    why: [whyStage, whyBottleneck],
  };
}

// ── stage + maturity ────────────────────────────────────────────────────────

function pickStage(input: BusinessInputLike): BusinessStage {
  const ch = input.challenges;
  const has = (s: string) => hasChallenge(ch, s);
  let score = 0;
  if (input.goal === "Build brand awareness") score -= 1;
  if (input.goal === "Generate more leads") score -= 0.5;
  if (input.goal === "Automate operations") score += 1;
  if (input.goal === "Expand to new markets") score += 1;
  if (input.goal === "Improve customer retention") score += 0.5;
  if (has("scaling the team")) score += 1.5;
  if (has("manual")) score += 0.5;
  if (has("visibility") || has("brand")) score -= 1;
  if (has("not enough")) score -= 0.5;
  if (input.businessType === "Local / Brick-and-mortar") score -= 0.5;
  if (input.businessType === "Marketplace") score += 0.5;
  if (score <= -1) return "Startup";
  if (score < 0.5) return "Growth";
  if (score < 1.5) return "Scale";
  return "Mature";
}

function maturityLabel(score: number): string {
  if (score < 40) return "Early — big AI upside";
  if (score < 60) return "Developing — clear next steps";
  if (score < 78) return "Advancing — ready to compound";
  return "Advanced — optimize the edges";
}

function summaryFor(input: BusinessInputLike, stage: BusinessStage): string {
  const industry = resolveIndustry(input);
  const ind = industry.replace(/\s*\/.*$/, "").toLowerCase();
  return `A ${stage.toLowerCase()}-stage ${ind} business focused on ${goalPhrase(
    input.goal
  )}, with clear room to grow through AI.`;
}

function basisFor(domain: string, s?: SiteSignals): SiteBasis {
  if (s?.readable) {
    return {
      readable: true,
      note: `Based on publicly available information from ${domain} and your answers.`,
      observed: s.observed.slice(0, 6),
    };
  }
  return {
    readable: false,
    note: `We couldn't read ${domain}, so this report is based on your answers only.`,
    observed: [],
  };
}

// ── entry point ─────────────────────────────────────────────────────────────

export function analyze(
  input: BusinessInputLike,
  signals?: SiteSignals
): AnalysisReport {
  const business = extractDomain(input.url);
  const stage = pickStage(input);
  const bottlenecks = bottlenecksFor(input, signals);
  const subScores = subScoresFor(input, signals, bottlenecks);
  const maturity = Math.round(
    subScores.reduce((sum, s) => sum + s.value, 0) / subScores.length
  );

  const snapshot: Snapshot = {
    stage,
    maturity,
    maturityLabel: maturityLabel(maturity),
    subScores,
    strengths: strengthsFor(input, signals),
    bottlenecks,
    summary: summaryFor(input, stage),
  };

  return {
    business,
    meta: {
      industry: input.industry || "",
      industryOther: input.industryOther || "",
      businessType: input.businessType || "",
      goal: input.goal || "",
    },
    snapshot,
    actions: actionsFor(bottlenecks),
    opportunities: pickOpportunities(input, signals),
    service: pickService(input, stage, bottlenecks),
    basis: basisFor(business.domain, signals),
    generatedAt: new Date().toISOString(),
    version: REPORT_VERSION,
  };
}
