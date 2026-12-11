"use client";

import { motion } from "framer-motion";
import { Check, Calendar, ArrowRight, Target } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import StarMark from "@/components/StarMark";
import { SectionHeader } from "./BusinessSnapshot";
import { BOOKING_URL } from "@/lib/site";
import type { RecommendedService as Service } from "@/lib/types";

export function RecommendedService({ service }: { service: Service }) {
  return (
    <section>
      <SectionHeader index="04" title="Recommended Pop Station Service" />
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="relative overflow-hidden rounded-3xl p-[1.5px] bg-[linear-gradient(120deg,#8a1f5a,#f6b21c,#8a1f5a)]"
      >
        <div className="relative overflow-hidden rounded-[calc(1.5rem-1.5px)] bg-warm-white p-6 sm:p-8">
          {/* warm glow accents */}
          <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-amber/25 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-20 left-10 h-48 w-48 rounded-full bg-blush/40 blur-3xl" />

          <div className="relative grid gap-6 md:grid-cols-[1.3fr_1fr] md:items-start">
            <div>
              <Badge variant="glow" className="mb-3">
                <StarMark className="h-3.5 w-3.5" />
                {service.badge}
              </Badge>
              <h3 className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
                {service.name}
              </h3>
              <p className="mt-3 max-w-xl text-base leading-relaxed text-clay">
                {service.reason}
              </p>

              {Array.isArray(service.why) && service.why.length > 0 && (
                <div className="mt-4 max-w-xl rounded-2xl border border-hairline bg-cream/70 p-4">
                  <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-clay">
                    <Target className="h-3.5 w-3.5 text-berry" />
                    Why this one
                  </p>
                  <ul className="space-y-1.5">
                    {service.why.map((w, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm text-ink/90">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-coral" />
                        <span className="leading-snug">{w}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <Button
                size="lg"
                className="mt-6"
                data-pdf-link={BOOKING_URL}
                onClick={() => window.open(BOOKING_URL, "_blank")}
              >
                <Calendar className="h-4 w-4" />
                {service.cta}
                <ArrowRight className="transition-transform group-hover:translate-x-1" />
              </Button>
            </div>

            <div className="rounded-2xl border border-hairline bg-cream p-5">
              <p className="mb-3 text-xs font-medium uppercase tracking-[0.16em] text-clay">
                Expected Outcome
              </p>
              <div className="space-y-3">
                {(service.outcomes || []).map((o, i) => (
                  <motion.div
                    key={o}
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.2 + i * 0.1, duration: 0.4 }}
                    className="flex items-center gap-3"
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-sage/20 text-sage">
                      <Check className="h-3.5 w-3.5" />
                    </span>
                    <span className="text-sm font-medium text-ink">{o}</span>
                  </motion.div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </section>
  );
}
