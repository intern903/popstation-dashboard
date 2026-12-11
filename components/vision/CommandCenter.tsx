"use client";

import { useMemo, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  Radar,
  Target,
  Users,
  History,
  Maximize2,
  Share2,
  Download,
  RefreshCw,
  Loader2,
  Check,
  ListChecks,
  Gauge,
  Sparkles,
  Rocket,
} from "lucide-react";
import { DynamicIcon } from "@/components/DynamicIcon";
import { VisionScene } from "./VisionScene";
import { VoiceButton } from "./VoiceButton";
import { Modal } from "./Modal";
import { DotDashMark } from "@/components/Logo";
import { BusinessSnapshot } from "@/components/report/BusinessSnapshot";
import { QuickWins } from "@/components/report/QuickWins";
import { ActionPlan } from "@/components/report/ActionPlan";
import { GrowthOpportunities } from "@/components/report/GrowthOpportunities";
import { RecommendedService } from "@/components/report/RecommendedService";
import { buildVision, type Direction, type Possibility } from "@/lib/vision";
import { BOOKING_URL } from "@/lib/site";
import { useCheckedActions } from "@/lib/useCheckedActions";
import { simulate } from "@/lib/score";
import { buildShareUrl, exportToPdf } from "@/lib/export";
import { cn } from "@/lib/utils";
import type { AnalysisReport } from "@/lib/types";

const DIR_COLOR: Record<Direction, string> = {
  forward: "#F6B21C",
  backward: "#C2578F",
  upward: "#FAD38A",
  horizontal: "#9DBCB2",
};

const SHORT: Record<string, string> = {
  d2c: "D2C site",
  flagship: "Flagship",
  marketplace: "Marketplace",
  quick: "Quick-commerce",
  "private-label": "Private label",
  manufacturing: "Manufacture",
  franchise: "Franchise",
  export: "Export",
};

type PanelKey = "stand" | "plan" | "moves" | "service" | "past" | "market" | "competitors";

export function CommandCenter({
  report,
  onRestart,
  shared = false,
  example = false,
}: {
  report: AnalysisReport;
  onRestart?: () => void;
  shared?: boolean;
  example?: boolean;
}) {
  const vision = useMemo(() => buildVision(report), [report]);
  const [selectedId, setSelectedId] = useState(vision.possibilities[0]?.id);
  const [open, setOpen] = useState<PanelKey | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [shareState, setShareState] = useState<"idle" | "copied" | "shared">("idle");
  const reduce = useReducedMotion();
  const liveRef = useRef<HTMLParagraphElement>(null);
  const captureRef = useRef<HTMLDivElement>(null);

  const reportKey = `${report.business.domain}:${report.generatedAt}`;
  const { checked, toggle, reset } = useCheckedActions(reportKey);
  const sim = useMemo(
    () => simulate(report.snapshot.subScores, report.actions, checked),
    [report.snapshot.subScores, report.actions, checked]
  );
  const quickWins = report.actions.filter((a) => a.quickWin);
  const doneCount = report.actions.filter((a) => checked[a.id]).length;

  const selected =
    vision.possibilities.find((p) => p.id === selectedId) ?? vision.possibilities[0];

  const n = vision.possibilities.length;
  const R = 38;
  const pos = (i: number) => {
    const a = (-90 + (i * 360) / n) * (Math.PI / 180);
    return { x: 50 + R * Math.cos(a), y: 50 + R * Math.sin(a) };
  };

  const handleVoice = (text: string) => {
    const t = text.toLowerCase();
    const hit =
      vision.possibilities.find((p) =>
        [p.id, p.title, SHORT[p.id] || ""].some((s) =>
          t.includes(s.toLowerCase().split(" ")[0])
        )
      ) ||
      vision.possibilities.find((p) =>
        t.includes(p.title.toLowerCase().split(" ").slice(-1)[0])
      );
    const target = hit || selected;
    if (target) setSelectedId(target.id);
    const line = target
      ? `${target.title}. ${target.blurb} ${target.stat}.`
      : `Here's what's possible for ${vision.brand}.`;
    try {
      const u = new SpeechSynthesisUtterance(line);
      u.rate = 1.02;
      window.speechSynthesis?.speak(u);
    } catch {
      /* ignore */
    }
    if (liveRef.current)
      liveRef.current.textContent = `Heard: "${text}". Showing ${target?.title ?? "possibilities"}.`;
  };

  const handleShare = async () => {
    const url = buildShareUrl(report);
    const data = {
      title: `${vision.brand} — Pop Station Vision`,
      text: "See where this business could go — a Pop Station vision.",
      url,
    };
    try {
      if (navigator.share && navigator.canShare?.(data)) {
        await navigator.share(data);
        setShareState("shared");
      } else {
        await navigator.clipboard.writeText(url);
        setShareState("copied");
      }
      setTimeout(() => setShareState("idle"), 2200);
    } catch {
      try {
        await navigator.clipboard.writeText(url);
        setShareState("copied");
        setTimeout(() => setShareState("idle"), 2200);
      } catch {
        /* ignore */
      }
    }
  };

  const handleDownload = async () => {
    if (!captureRef.current) return;
    setDownloading(true);
    try {
      await exportToPdf(
        captureRef.current,
        `${vision.brand.replace(/\s+/g, "-")}-Pop-Station-Vision.pdf`
      );
    } catch (e) {
      console.error(e);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <section
      ref={captureRef}
      className="command-bg cc-grid relative overflow-hidden rounded-[28px] border border-white/10 px-4 py-6 text-cream sm:px-7 sm:py-8"
      aria-label="Vision command center"
    >
      {/* Header */}
      <div className="relative flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex items-start gap-3">
          <DotDashMark className="mt-1 h-7 w-[72px] shrink-0" />
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-marigold">
              Pop Station · Command Center
            </p>
            <h2 className="mt-1 font-display text-3xl font-bold italic leading-none tracking-tight text-cream sm:text-4xl">
              {vision.brand}
            </h2>
            <p className="mt-1.5 text-sm text-cream/70">
              {vision.industry}
              {vision.businessType ? ` · ${vision.businessType}` : ""} · {vision.stage} stage
              {vision.domain ? ` · ${vision.domain}` : ""}
            </p>
          </div>
        </div>
        <div className="no-print flex flex-col items-start gap-2 lg:items-end">
          <div className="flex flex-wrap items-center gap-2">
            {example && (
              <span className="rounded-full border border-marigold/50 bg-marigold/15 px-3 py-1 text-xs font-semibold text-marigold">
                Example
              </span>
            )}
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-300/30 bg-emerald-300/10 px-3 py-1 text-xs font-semibold text-emerald-200">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-300" />
              Ready to grow
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <VoiceButton
              greeting={`Welcome to the ${vision.brand} command center. From where you are today, here's everywhere you could go.`}
              onTranscript={handleVoice}
            />
            <HeaderBtn onClick={handleShare}>
              {shareState === "idle" ? <Share2 className="h-4 w-4" /> : <Check className="h-4 w-4" />}
              {shareState === "copied" ? "Copied" : shareState === "shared" ? "Shared" : "Share"}
            </HeaderBtn>
            <HeaderBtn onClick={handleDownload} disabled={downloading}>
              {downloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              PDF
            </HeaderBtn>
            {onRestart && (
              <HeaderBtn onClick={onRestart}>
                <RefreshCw className="h-4 w-4" />
                {shared || example ? "Analyze mine" : "Start over"}
              </HeaderBtn>
            )}
          </div>
        </div>
      </div>

      <p className="relative mt-4 max-w-2xl font-display text-lg italic text-cream/90">
        From where you are today — to everywhere {vision.brand} could go.
      </p>
      <p ref={liveRef} className="sr-only" aria-live="polite" />

      {/* Main grid */}
      <div className="relative mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_minmax(0,1fr)]">
        {/* LEFT */}
        <div className="order-2 flex flex-col gap-4 lg:order-none">
          <Panel
            eyebrow="Present · where you are"
            icon={<Radar className="h-3.5 w-3.5" />}
            onExpand={() => setOpen("stand")}
          >
            <div className="flex items-end gap-4">
              <div>
                <div className="font-display text-4xl font-bold italic leading-none text-gradient-bright">
                  {vision.present.maturity}
                </div>
                <p className="mt-0.5 text-[10px] uppercase tracking-wider text-cream/60">
                  Digital maturity
                </p>
              </div>
              <div className="pb-1 text-sm text-cream/75">{vision.present.maturityLabel}</div>
            </div>
            <div className="mt-3 space-y-2">
              {vision.present.subScores.map((s) => (
                <div key={s.label}>
                  <div className="mb-0.5 flex justify-between text-[11px] text-cream/70">
                    <span>{s.label}</span>
                    <span className="tabular-nums">{s.value}</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                    <div className="h-full rounded-full bg-marigold" style={{ width: `${s.value}%` }} />
                  </div>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setOpen("stand")}
              className="no-print mt-3 inline-flex items-center gap-1 text-xs font-semibold text-marigold hover:underline"
            >
              See strengths & bottlenecks <ArrowRight className="h-3 w-3" />
            </button>
          </Panel>

          <Panel
            eyebrow="Past · your industry"
            icon={<History className="h-3.5 w-3.5" />}
            onExpand={() => setOpen("past")}
          >
            <ol className="relative space-y-3 pl-4">
              <span className="absolute left-[5px] top-1 bottom-1 w-px bg-white/15" aria-hidden />
              {vision.eras.map((e) => (
                <li key={e.era} className="relative">
                  <span className="absolute -left-4 top-1 h-2.5 w-2.5 rounded-full bg-berry-light ring-2 ring-[#3c0f2a]" />
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-marigold">
                    {e.era} · {e.label}
                  </p>
                  <p className="text-xs leading-snug text-cream/70">{e.note}</p>
                </li>
              ))}
            </ol>
            <button
              type="button"
              onClick={() => setOpen("past")}
              className="no-print mt-2 inline-flex items-center gap-1 text-xs font-semibold text-marigold hover:underline"
            >
              Industry fun facts <ArrowRight className="h-3 w-3" />
            </button>
          </Panel>
        </div>

        {/* CENTER */}
        <div className="order-1 flex flex-col lg:order-none">
          <p className="mb-1 text-center text-[11px] font-semibold uppercase tracking-[0.22em] text-marigold">
            Future · where you could go
          </p>
          <PossibilityMap
            brand={vision.brand}
            possibilities={vision.possibilities}
            selectedId={selected?.id}
            onSelect={setSelectedId}
            pos={pos}
            reduce={!!reduce}
          />
          <div className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-[11px] text-cream/70">
            <Legend color={DIR_COLOR.forward} label="Forward · to customers" />
            <Legend color={DIR_COLOR.backward} label="Backward · to supply" />
            <Legend color={DIR_COLOR.upward} label="Upward · brand & scale" />
          </div>
        </div>

        {/* RIGHT */}
        <div className="order-3 flex flex-col gap-4 lg:order-none">
          <Panel
            eyebrow="The prize · market potential"
            icon={<Target className="h-3.5 w-3.5" />}
            onExpand={() => setOpen("market")}
          >
            <div className="grid grid-cols-3 gap-2">
              {vision.market.map((m) => (
                <div key={m.label} className="rounded-xl bg-white/5 p-2.5 text-center">
                  <div className="font-display text-xl font-bold italic leading-none text-marigold">
                    {m.value}
                  </div>
                  <p className="mt-1 text-[10px] leading-tight text-cream/70">{m.label}</p>
                </div>
              ))}
            </div>
            <p className="mt-2 text-[11px] leading-snug text-cream/55">{vision.market[0]?.note}</p>
          </Panel>

          <Panel
            eyebrow="In your region · competitors"
            icon={<Users className="h-3.5 w-3.5" />}
            onExpand={() => setOpen("competitors")}
          >
            <ul className="space-y-2">
              {vision.competitors.map((c, i) => (
                <li key={i} className="flex gap-2 text-xs leading-snug text-cream/80">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-berry-light" />
                  <span>
                    <strong className="font-semibold text-cream">{c.kind}</strong> {c.move}
                  </span>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => setOpen("competitors")}
              className="no-print mt-2 inline-flex items-center gap-1 text-xs font-semibold text-marigold hover:underline"
            >
              What this means for you <ArrowRight className="h-3 w-3" />
            </button>
          </Panel>
        </div>
      </div>

      {/* DETAIL — selected possibility + vision scene */}
      {selected && (
        <motion.div
          key={selected.id}
          initial={reduce ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="relative mt-6 grid gap-5 rounded-2xl border border-white/12 bg-white/[0.04] p-4 sm:p-5 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] md:items-center"
        >
          <div>
            <div className="flex items-center gap-2">
              <span
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl"
                style={{ background: DIR_COLOR[selected.direction], color: "#1A0F16" }}
              >
                <DynamicIcon name={selected.icon} className="h-5 w-5" />
              </span>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-cream/60">
                {selected.dirLabel}
              </span>
            </div>
            <h3 className="mt-2.5 font-display text-2xl font-bold italic tracking-tight text-cream">
              {selected.title}
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-cream/80">{selected.blurb}</p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="cc-chip rounded-full px-3 py-1 text-xs font-semibold">{selected.stat}</span>
              <span className="rounded-full border border-white/15 px-3 py-1 text-xs text-cream/70">
                Impact: {selected.impact}
              </span>
              <span className="rounded-full border border-white/15 px-3 py-1 text-xs text-cream/70">
                Effort: {selected.effort}
              </span>
            </div>
            <ul className="mt-3 space-y-1.5">
              {selected.facts.map((f, i) => (
                <li key={i} className="flex gap-2 text-sm text-cream/80">
                  <ArrowUpRight className="mt-0.5 h-4 w-4 shrink-0 text-marigold" />
                  <span className="leading-snug">{f}</span>
                </li>
              ))}
            </ul>
            <a
              href={BOOKING_URL}
              target="_blank"
              rel="noreferrer"
              className="mt-4 inline-flex items-center gap-2 rounded-full bg-marigold px-5 py-2.5 text-sm font-semibold text-ink transition-all hover:-translate-y-0.5 hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marigold"
            >
              Explore this with Pop Station
              <ArrowRight className="h-4 w-4" />
            </a>
          </div>

          <figure className="overflow-hidden rounded-xl border border-white/12 bg-[#2a0a1e]">
            <VisionScene scene={selected.scene} name={vision.brand} className="block aspect-[320/200] w-full" />
            <figcaption className="border-t border-white/10 px-3 py-2 text-center text-xs text-cream/70">
              {selected.sceneCaption}
            </figcaption>
          </figure>
        </motion.div>
      )}

      {/* MISSION CARDS — the "what to do now", expandable */}
      <div className="no-print relative mt-6">
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-marigold">
          Where you are now · tap to open
        </p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <MissionCard
            icon={<Gauge className="h-5 w-5" />}
            title="Where you stand"
            hint={`Maturity ${vision.present.maturity} · strengths & gaps`}
            onClick={() => setOpen("stand")}
          />
          <MissionCard
            icon={<ListChecks className="h-5 w-5" />}
            title="Your action plan"
            hint={`${doneCount}/${report.actions.length} done · move the score`}
            onClick={() => setOpen("plan")}
          />
          <MissionCard
            icon={<Rocket className="h-5 w-5" />}
            title="Priority moves"
            hint={`${report.opportunities.length} tailored · ask follow-ups`}
            onClick={() => setOpen("moves")}
          />
          <MissionCard
            icon={<Sparkles className="h-5 w-5" />}
            title="Recommended service"
            hint={report.service.name}
            onClick={() => setOpen("service")}
          />
        </div>
      </div>

      {/* ── Modals (expanded detail) ── */}
      <Modal open={open === "stand"} onClose={() => setOpen(null)} eyebrow="Present" title="Where you stand">
        <BusinessSnapshot
          snapshot={report.snapshot}
          basisNote={report.basis.note}
          simSubScores={sim.subScores}
          simOverall={sim.overall}
        />
      </Modal>

      <Modal open={open === "plan"} onClose={() => setOpen(null)} eyebrow="Act" title="Your action plan">
        <div className="space-y-6">
          <QuickWins actions={quickWins} checked={checked} toggle={toggle} />
          <ActionPlan
            actions={report.actions}
            subScores={report.snapshot.subScores}
            checked={checked}
            toggle={toggle}
            reset={reset}
            baseOverall={sim.base}
            simOverall={sim.overall}
            potentialOverall={sim.potential}
          />
        </div>
      </Modal>

      <Modal open={open === "moves"} onClose={() => setOpen(null)} eyebrow="Do these first" title="Priority moves">
        <GrowthOpportunities report={report} />
      </Modal>

      <Modal open={open === "service"} onClose={() => setOpen(null)} eyebrow="Recommended" title={report.service.name}>
        <RecommendedService service={report.service} />
      </Modal>

      <Modal open={open === "past"} onClose={() => setOpen(null)} eyebrow="Past" title={`${vision.industry} — then & now`}>
        <FactList
          intro="How this industry has moved, and where it's heading:"
          eras={vision.eras}
          facts={vision.industryFacts}
        />
      </Modal>

      <Modal open={open === "market"} onClose={() => setOpen(null)} eyebrow="The prize" title="Market potential">
        <div className="grid gap-3 sm:grid-cols-3">
          {vision.market.map((m) => (
            <div key={m.label} className="surface-card rounded-2xl p-4 text-center">
              <div className="font-display text-3xl font-bold italic text-plum">{m.value}</div>
              <p className="mt-1 text-sm font-semibold text-ink">{m.label}</p>
              <p className="mt-1 text-xs leading-snug text-clay">{m.note}</p>
            </div>
          ))}
        </div>
        <p className="mt-4 text-sm leading-relaxed text-clay">
          These are category signals for {vision.industry.toLowerCase()} — the point is simple: the
          room to grow is real, and the brands that act on it tend to win.
        </p>
      </Modal>

      <Modal open={open === "competitors"} onClose={() => setOpen(null)} eyebrow="In your region" title="What competitors are doing">
        <ul className="space-y-3">
          {vision.competitors.map((c, i) => (
            <li key={i} className="surface-card flex items-start gap-3 rounded-2xl p-4">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-berry/15 text-berry">
                <Users className="h-4 w-4" />
              </span>
              <p className="text-sm leading-snug text-ink/90">
                <strong className="font-semibold text-plum">{c.kind}</strong> {c.move}
              </p>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm leading-relaxed text-clay">
          You don&apos;t have to match every move — pick the one expansion on the map that competitors
          haven&apos;t claimed yet, and own it first.
        </p>
      </Modal>
    </section>
  );
}

function HeaderBtn({
  children,
  onClick,
  disabled,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex items-center gap-1.5 rounded-full border border-cream/25 px-3.5 py-2 text-xs font-semibold text-cream transition-colors hover:border-cream/60 hover:bg-cream/10 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marigold"
    >
      {children}
    </button>
  );
}

function Panel({
  eyebrow,
  icon,
  onExpand,
  children,
}: {
  eyebrow: string;
  icon: React.ReactNode;
  onExpand?: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="cc-panel relative p-4">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-cream/60">
          <span className="text-marigold">{icon}</span>
          {eyebrow}
        </p>
        {onExpand && (
          <button
            type="button"
            onClick={onExpand}
            aria-label={`Expand ${eyebrow}`}
            className="no-print flex h-6 w-6 items-center justify-center rounded-md text-cream/50 transition-colors hover:bg-white/10 hover:text-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marigold"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      {children}
    </div>
  );
}

function MissionCard({
  icon,
  title,
  hint,
  onClick,
}: {
  icon: React.ReactNode;
  title: string;
  hint: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="cc-panel group flex items-center gap-3 p-3.5 text-left transition-all hover:-translate-y-0.5 hover:border-marigold/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marigold"
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-marigold/15 text-marigold">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-cream">{title}</span>
        <span className="block truncate text-[11px] text-cream/60">{hint}</span>
      </span>
      <Maximize2 className="h-4 w-4 shrink-0 text-cream/40 transition-colors group-hover:text-marigold" />
    </button>
  );
}

function FactList({
  intro,
  eras,
  facts,
}: {
  intro: string;
  eras: { era: string; label: string; note: string }[];
  facts: string[];
}) {
  return (
    <div className="space-y-5">
      <p className="text-sm text-clay">{intro}</p>
      <ol className="relative space-y-4 pl-5">
        <span className="absolute left-[6px] top-1 bottom-1 w-px bg-hairline" aria-hidden />
        {eras.map((e) => (
          <li key={e.era} className="relative">
            <span className="absolute -left-5 top-1 h-3 w-3 rounded-full bg-berry ring-4 ring-cream" />
            <p className="text-xs font-semibold uppercase tracking-wider text-berry">
              {e.era} · {e.label}
            </p>
            <p className="text-sm leading-snug text-ink/90">{e.note}</p>
          </li>
        ))}
      </ol>
      <div>
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-clay">
          Fun facts · where it&apos;s going
        </p>
        <ul className="space-y-2">
          {facts.map((f, i) => (
            <li key={i} className="flex gap-2 text-sm text-ink/90">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-marigold" />
              <span className="leading-snug">{f}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="h-2 w-2 rounded-full" style={{ background: color }} />
      {label}
    </span>
  );
}

function PossibilityMap({
  brand,
  possibilities,
  selectedId,
  onSelect,
  pos,
  reduce,
}: {
  brand: string;
  possibilities: Possibility[];
  selectedId?: string;
  onSelect: (id: string) => void;
  pos: (i: number) => { x: number; y: number };
  reduce: boolean;
}) {
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[460px]">
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        <circle cx="50" cy="50" r="38" fill="none" stroke="rgba(255,244,220,0.12)" strokeWidth="0.3" />
        <circle cx="50" cy="50" r="24" fill="none" stroke="rgba(255,244,220,0.08)" strokeWidth="0.3" />
        {possibilities.map((p, i) => {
          const { x, y } = pos(i);
          const active = p.id === selectedId;
          return (
            <line
              key={p.id}
              x1="50"
              y1="50"
              x2={x}
              y2={y}
              stroke={active ? DIR_COLOR[p.direction] : "rgba(255,244,220,0.22)"}
              strokeWidth={active ? 0.7 : 0.4}
              className={reduce ? "" : "cc-line"}
            />
          );
        })}
      </svg>

      <div className="absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2">
        <div className="relative flex items-center justify-center">
          {!reduce && (
            <>
              <span className="absolute inset-[-14px] rounded-full border border-marigold/25" />
              <span className="absolute inset-[-14px] rounded-full bg-marigold/20 blur-xl" />
            </>
          )}
          <span className="flex h-24 w-24 flex-col items-center justify-center rounded-full bg-[radial-gradient(circle,#8A1F5A,#5C1840)] text-center shadow-[0_0_40px_-6px_rgba(246,178,28,0.5)] ring-1 ring-marigold/40">
            <span className="px-2 font-display text-[13px] font-bold italic leading-tight text-cream">
              {brand.length > 18 ? brand.slice(0, 17) + "…" : brand}
            </span>
            <span className="mt-0.5 text-[8px] font-semibold uppercase tracking-wider text-marigold">
              You are here
            </span>
          </span>
        </div>
      </div>

      {possibilities.map((p, i) => {
        const { x, y } = pos(i);
        const active = p.id === selectedId;
        const color = DIR_COLOR[p.direction];
        return (
          <button
            key={p.id}
            type="button"
            onClick={() => onSelect(p.id)}
            aria-pressed={active}
            aria-label={p.title}
            className="group absolute z-20 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center focus:outline-none"
            style={{ left: `${x}%`, top: `${y}%` }}
          >
            <span
              className={cn(
                "flex h-12 w-12 items-center justify-center rounded-full border-2 transition-all duration-300 group-focus-visible:ring-2 group-focus-visible:ring-marigold sm:h-14 sm:w-14",
                active ? "scale-110" : "bg-[#2a0a1e] hover:scale-105"
              )}
              style={{
                borderColor: color,
                background: active ? color : undefined,
                color: active ? "#1A0F16" : color,
                boxShadow: active ? `0 0 24px -4px ${color}` : undefined,
              }}
            >
              <DynamicIcon name={p.icon} className="h-5 w-5 sm:h-6 sm:w-6" />
            </span>
            <span
              className={cn(
                "mt-1 w-[72px] text-center text-[10px] font-semibold leading-tight transition-colors sm:text-[11px]",
                active ? "text-cream" : "text-cream/65"
              )}
            >
              {SHORT[p.id] || p.title}
            </span>
          </button>
        );
      })}
    </div>
  );
}
