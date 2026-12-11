import { NextRequest, NextResponse } from "next/server";
import { hasLLM, llmComplete } from "@/lib/llm";
import type { AnalysisReport, Opportunity } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 20;

// ── naive per-report, per-instance rate limit ────────────────────────────────
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 12;
const buckets = new Map<string, number[]>();

function rateLimited(key: string): boolean {
  const now = Date.now();
  const hits = (buckets.get(key) || []).filter((t) => now - t < WINDOW_MS);
  if (hits.length >= MAX_PER_WINDOW) {
    buckets.set(key, hits);
    return true;
  }
  hits.push(now);
  buckets.set(key, hits);
  return false;
}

function clampAnswer(s: string, max = 600): string {
  const t = s.trim();
  return t.length > max ? t.slice(0, max).replace(/\s+\S*$/, "") + "…" : t;
}

/** On-topic answer without an LLM, synthesized from the report itself. */
function offlineAnswer(
  q: string,
  opp: Opportunity | undefined,
  report: AnalysisReport
): string {
  const ql = q.toLowerCase();
  const title = opp?.title ?? "this opportunity";
  const tool = opp?.tool ? ` A good starting tool is ${opp.tool}.` : "";
  const steps = opp?.plan?.length ? opp.plan : [];

  if (/cost|price|budget|how much|expensive/.test(ql)) {
    return clampAnswer(
      `Most of the first steps for "${title}" are low-cost or free to start — the main investment is time. Tools like ${
        opp?.tool || "the ones suggested"
      } typically have a free tier, with paid plans from ~$20–100/month as you scale. For a done-for-you build, book a call and we'll scope it to your budget.`
    );
  }
  if (/tool|software|stack|app|platform/.test(ql)) {
    return clampAnswer(
      `For "${title}", start with ${
        opp?.tool || "a simple, well-supported tool"
      }. Pair it with your existing website and analytics so everything talks to each other. Keep the stack small at first — add tools only when a step clearly needs one.`
    );
  }
  if (/start|begin|first|how do i|how would i|step/.test(ql)) {
    const first = steps[0] || "Pick the single highest-impact change and ship it this week.";
    return clampAnswer(
      `Start here: ${first}${
        steps[1] ? ` Then: ${steps[1]}` : ""
      }${tool} You don't need to do everything at once — momentum matters more than perfection.`
    );
  }
  if (/time|long|how long|timeline|week/.test(ql)) {
    return clampAnswer(
      `A first version of "${title}" is usually a few hours to a couple of days of focused work. The plan breaks into ${
        steps.length || 3
      } steps so you can ship one at a time.${tool}`
    );
  }
  // default
  return clampAnswer(
    `For "${title}": ${
      steps.length
        ? steps.join(" → ")
        : opp?.description || "focus on the single change that moves the needle most."
    }.${tool} Want it done for you? Book a strategy call and we'll build it with you.`
  );
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const report = body?.report as AnalysisReport | undefined;
    const question = typeof body?.question === "string" ? body.question.trim() : "";
    const opportunityId =
      typeof body?.opportunityId === "string" ? body.opportunityId : "";

    if (!report || !report.business || !question) {
      return NextResponse.json({ error: "Missing question or report." }, { status: 400 });
    }
    if (question.length > 200) {
      return NextResponse.json(
        { error: "Please keep your question under 200 characters." },
        { status: 400 }
      );
    }

    const rlKey = (report.business.domain || "anon").toLowerCase();
    if (rateLimited(rlKey)) {
      return NextResponse.json(
        { error: "You've asked a lot of questions — take a breather and try again in a few minutes." },
        { status: 429 }
      );
    }

    const opp = report.opportunities?.find((o) => o.id === opportunityId);

    if (!hasLLM()) {
      return NextResponse.json({
        answer: offlineAnswer(question, opp, report),
        source: "offline",
      });
    }

    const system = [
      "You are a Pop Station business advisor answering a follow-up question about ONE specific report you already produced.",
      "Only discuss this business, its findings, and the selected opportunity. If asked something off-topic, gently steer back to their report.",
      "Be concrete and practical. Max 90 words. No markdown headers, no preamble — just the answer.",
      "Never invent facts about their website beyond what the report states.",
    ].join(" ");

    const context = {
      business: report.business,
      stage: report.snapshot?.stage,
      summary: report.snapshot?.summary,
      bottlenecks: report.snapshot?.bottlenecks?.map((b) => b.title),
      opportunity: opp
        ? { title: opp.title, description: opp.description, plan: opp.plan, tool: opp.tool }
        : null,
      service: report.service?.name,
    };

    const prompt = `Report context:\n${JSON.stringify(
      context
    )}\n\nUser question: ${question}\n\nAnswer in under 90 words.`;

    const text = await llmComplete({ system, prompt, maxTokens: 300, timeoutMs: 12000 });
    if (!text) {
      return NextResponse.json({
        answer: offlineAnswer(question, opp, report),
        source: "offline",
      });
    }
    return NextResponse.json({ answer: clampAnswer(text, 700), source: "ai" });
  } catch {
    return NextResponse.json(
      { error: "Something went wrong answering that. Please try again." },
      { status: 500 }
    );
  }
}
