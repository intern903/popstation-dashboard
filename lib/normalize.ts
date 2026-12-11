import type {
  Action,
  AnalysisReport,
  Bottleneck,
  Effort,
  Impact,
  Opportunity,
  RecommendedService,
  SubScore,
  SubScoreKey,
  Strength,
} from "./types";
import { REPORT_VERSION, SUB_SCORE_KEYS } from "./types";

/**
 * Defensive normalization. Takes an untrusted report-shaped object (from the
 * LLM, a shared link, or an older version) and a trusted `fallback` (the
 * deterministic engine output) and returns a complete, valid AnalysisReport.
 * Any missing or malformed field falls back — the page never crashes on it.
 */

const isStr = (v: unknown): v is string =>
  typeof v === "string" && v.trim().length > 0;

function str(v: unknown, fb: string): string {
  return isStr(v) ? v.trim() : fb;
}

function clampNum(v: unknown, fb: number, min = 0, max = 100): number {
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n)) return fb;
  return Math.max(min, Math.min(max, Math.round(n)));
}

/** Case-insensitive enum match — respects the model's value, canonicalizing it. */
function oneOf<T extends string>(
  v: unknown,
  allowed: readonly T[],
  fb: T,
  field?: string
): T {
  if (typeof v === "string") {
    const needle = v.trim().toLowerCase();
    const hit = allowed.find((a) => a.toLowerCase() === needle);
    if (hit) return hit;
    if (needle && field) warnFallback(field, v);
  }
  return fb;
}

/** Debug log when an unexpected API value is replaced by a fallback. */
function warnFallback(field: string, value: unknown) {
  try {
    // eslint-disable-next-line no-console
    console.warn(
      `[report] unexpected value for "${field}": ${JSON.stringify(value)} — using fallback`
    );
  } catch {
    /* ignore */
  }
}

const IMPACTS: Impact[] = ["High", "Medium", "Low"];
const EFFORTS: Effort[] = ["Easy", "Medium", "Involved"];

function strArray(v: unknown, fb: string[], max = 6): string[] {
  if (!Array.isArray(v)) return fb;
  const out = v.filter(isStr).map((s) => (s as string).trim());
  return out.length ? out.slice(0, max) : fb;
}

function strengthArray(v: unknown, fb: Strength[]): Strength[] {
  if (!Array.isArray(v)) return fb;
  const out = v
    .map((item, i) => {
      if (isStr(item)) return { text: item.trim(), evidence: "" };
      if (item && typeof item === "object") {
        const o = item as Record<string, unknown>;
        if (isStr(o.text))
          return { text: o.text.trim(), evidence: str(o.evidence, "") };
      }
      return null;
    })
    .filter((x): x is Strength => x !== null);
  return out.length ? out.slice(0, 3) : fb;
}

function subScores(v: unknown, fb: SubScore[]): SubScore[] {
  if (!Array.isArray(v) || v.length === 0) return fb;
  const byKey = new Map<SubScoreKey, SubScore>();
  fb.forEach((s) => byKey.set(s.key, s));
  for (const item of v) {
    if (!item || typeof item !== "object") continue;
    const o = item as Record<string, unknown>;
    const key = oneOf(o.key, SUB_SCORE_KEYS, "Website");
    const base = byKey.get(key);
    const value = clampNum(o.value, base?.value ?? 50);
    const potential = Math.max(
      value,
      clampNum(o.potential, base?.potential ?? value)
    );
    byKey.set(key, {
      key,
      label: str(o.label, base?.label ?? key),
      value,
      potential,
      note: str(o.note, base?.note ?? ""),
    });
  }
  // keep canonical order
  return SUB_SCORE_KEYS.map(
    (k) => byKey.get(k) ?? fb.find((f) => f.key === k)
  ).filter((x): x is SubScore => !!x);
}

function bottlenecks(v: unknown, fb: Bottleneck[]): Bottleneck[] {
  if (!Array.isArray(v) || v.length === 0) return fb;
  const out = v
    .map((item, i): Bottleneck | null => {
      if (!item || typeof item !== "object") return null;
      const o = item as Record<string, unknown>;
      const b = fb[i] ?? fb[0];
      if (!isStr(o.title) && !b) return null;
      return {
        id: str(o.id, b?.id ?? `bn-${i}`),
        title: str(o.title, b?.title ?? "Bottleneck"),
        summary: str(o.summary, b?.summary ?? ""),
        evidence: str(o.evidence, b?.evidence ?? ""),
        why: str(o.why, b?.why ?? ""),
        firstStep: str(o.firstStep, b?.firstStep ?? ""),
        effort: oneOf(o.effort, EFFORTS, b?.effort ?? "Medium"),
        effortTag: str(o.effortTag, b?.effortTag ?? "Medium · a few hours"),
        impact: oneOf(o.impact, IMPACTS, b?.impact ?? "Medium"),
        tool: str(o.tool, b?.tool ?? ""),
        serviceName: str(o.serviceName, b?.serviceName ?? "Pop Station"),
        subScore: oneOf(o.subScore, SUB_SCORE_KEYS, b?.subScore ?? "Website"),
      };
    })
    .filter((x): x is Bottleneck => x !== null);
  return out.length ? out.slice(0, 4) : fb;
}

function opportunities(v: unknown, fb: Opportunity[]): Opportunity[] {
  if (!Array.isArray(v) || v.length === 0) return fb;
  const out = v
    .map((item, i): Opportunity | null => {
      if (!item || typeof item !== "object") return null;
      const o = item as Record<string, unknown>;
      const d = fb[i] ?? fb[0];
      return {
        id: str(o.id, d?.id ?? `op-${i}`),
        icon: str(o.icon, d?.icon ?? "Rocket"),
        title: str(o.title, d?.title ?? "Growth opportunity"),
        description: str(o.description, d?.description ?? ""),
        impact: oneOf(o.impact, IMPACTS, d?.impact ?? "Medium"),
        evidence: str(o.evidence, d?.evidence ?? ""),
        plan: strArray(o.plan, d?.plan ?? [], 4),
        tool: str(o.tool, d?.tool ?? ""),
      };
    })
    .filter((x): x is Opportunity => x !== null);
  return out.length ? out.slice(0, 3) : fb;
}

function service(v: unknown, fb: RecommendedService): RecommendedService {
  if (!v || typeof v !== "object") return fb;
  const o = v as Record<string, unknown>;
  return {
    badge: str(o.badge, fb.badge),
    name: str(o.name, fb.name),
    reason: str(o.reason, fb.reason),
    outcomes: strArray(o.outcomes, fb.outcomes, 4),
    cta: str(o.cta, fb.cta),
    why: strArray(o.why, fb.why, 3),
  };
}

function actions(v: unknown, fb: Action[]): Action[] {
  if (!Array.isArray(v) || v.length === 0) return fb;
  const out = v
    .map((item, i): Action | null => {
      if (!item || typeof item !== "object") return null;
      const o = item as Record<string, unknown>;
      const a = fb[i];
      if (!isStr(o.text) && !a) return null;
      return {
        id: str(o.id, a?.id ?? `act-${i}`),
        text: str(o.text, a?.text ?? "Take a first step"),
        effort: oneOf(o.effort, EFFORTS, a?.effort ?? "Medium"),
        effortTag: str(o.effortTag, a?.effortTag ?? "Medium · a few hours"),
        impact: oneOf(o.impact, IMPACTS, a?.impact ?? "Medium"),
        points: clampNum(o.points, a?.points ?? 4, 1, 25),
        subScore: oneOf(o.subScore, SUB_SCORE_KEYS, a?.subScore ?? "Website"),
        source: str(o.source, a?.source ?? ""),
        quickWin: typeof o.quickWin === "boolean" ? o.quickWin : a?.quickWin ?? false,
      };
    })
    .filter((x): x is Action => x !== null);
  return out.length ? out.slice(0, 8) : fb;
}

export function normalizeReport(
  raw: unknown,
  fallback: AnalysisReport
): AnalysisReport {
  if (!raw || typeof raw !== "object") return fallback;
  const r = raw as Record<string, unknown>;
  const snap = (r.snapshot ?? {}) as Record<string, unknown>;
  const fbSnap = fallback.snapshot;
  const biz = (r.business ?? {}) as Record<string, unknown>;
  const basis = (r.basis ?? {}) as Record<string, unknown>;
  const meta = (r.meta ?? {}) as Record<string, unknown>;
  const fbMeta = fallback.meta ?? {
    industry: "",
    industryOther: "",
    businessType: "",
    goal: "",
  };

  return {
    business: {
      name: str(biz.name, fallback.business.name),
      domain: str(biz.domain, fallback.business.domain),
      url: str(biz.url, fallback.business.url),
    },
    meta: {
      industry: str(meta.industry, fbMeta.industry),
      industryOther: str(meta.industryOther, fbMeta.industryOther || ""),
      businessType: str(meta.businessType, fbMeta.businessType),
      goal: str(meta.goal, fbMeta.goal),
    },
    snapshot: {
      stage: oneOf(
        snap.stage,
        ["Startup", "Growth", "Scale", "Mature"] as const,
        fbSnap.stage
      ),
      maturity: clampNum(snap.maturity, fbSnap.maturity),
      maturityLabel: str(snap.maturityLabel, fbSnap.maturityLabel),
      subScores: subScores(snap.subScores, fbSnap.subScores),
      strengths: strengthArray(snap.strengths, fbSnap.strengths),
      bottlenecks: bottlenecks(snap.bottlenecks, fbSnap.bottlenecks),
      summary: str(snap.summary, fbSnap.summary),
    },
    actions: actions(r.actions, fallback.actions),
    opportunities: opportunities(r.opportunities, fallback.opportunities),
    service: service(r.service, fallback.service),
    basis: {
      readable:
        typeof basis.readable === "boolean"
          ? basis.readable
          : fallback.basis.readable,
      note: str(basis.note, fallback.basis.note),
      observed: strArray(basis.observed, fallback.basis.observed, 6),
    },
    generatedAt: str(r.generatedAt, fallback.generatedAt),
    version: REPORT_VERSION,
  };
}
