"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { formatCents } from "@/lib/money";
import type { MonthlyRecapData } from "@/lib/recap";

const SLIDE_THEMES = [
  // 0: Intro / Vibe (Spotify-inspired neon emerald + deep ink)
  "from-emerald-950 via-teal-900 to-slate-950",
  // 1: Big Number (bold violet + magenta)
  "from-violet-950 via-fuchsia-900 to-slate-950",
  // 2: Top Categories (electric sunset coral + amber)
  "from-rose-950 via-orange-900 to-slate-950",
  // 3: Spending Rhythm (cobalt + cyan)
  "from-blue-950 via-cyan-900 to-slate-950",
  // 4: Shareable Poster Finale (deep obsidian + emerald glow)
  "from-slate-950 via-emerald-950 to-slate-900",
] as const;

const SLIDE_LABELS = ["Vibe", "Total", "Top Picks", "Rhythm", "Poster"] as const;

export default function MonthlyRecap({
  recap,
  symbol,
}: {
  recap: MonthlyRecapData;
  symbol: string;
}) {
  const [slide, setSlide] = useState(0);
  const [copied, setCopied] = useState(false);
  const reducedMotion = useReducedMotion();
  const totalSlides = SLIDE_LABELS.length;

  const nextSlide = () => setSlide((s) => (s + 1) % totalSlides);
  const prevSlide = () => setSlide((s) => (s - 1 + totalSlides) % totalSlides);

  async function copyRecapSummary() {
    const lines = [
      `✨ My ${recap.monthLabel} Tally Wrapped`,
      `Vibe: ${recap.persona}`,
      `Total spent: ${symbol}${formatCents(recap.totalCents)} (${recap.txCount} entries)`,
      recap.topCategory
        ? `#1 Category: ${recap.topCategory.emoji ? `${recap.topCategory.emoji} ` : ""}${recap.topCategory.name} (${recap.topCategory.sharePct}%)`
        : null,
      recap.busiestWeekday ? `Biggest day: ${recap.busiestWeekday.day}s` : null,
      `Zero-spend days: ${recap.noSpendDays}`,
      recap.savingsAddedCents > 0
        ? `Savings added: ${symbol}${formatCents(recap.savingsAddedCents)}`
        : null,
    ].filter(Boolean);

    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard may be unavailable in non-secure contexts.
    }
  }

  return (
    <div className="space-y-5">
      {/* Spotify Wrapped-style Story Card Deck */}
      <section
        aria-label={`${recap.monthLabel} Wrapped story`}
        className={`relative overflow-hidden rounded-[2rem] bg-gradient-to-br ${SLIDE_THEMES[slide]} p-5 text-white shadow-2xl transition-colors duration-300`}
      >
        {/* Subtle decorative glow blobs */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-white/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-14 -left-10 h-44 w-44 rounded-full bg-emerald-400/10 blur-3xl"
        />

        {/* Top story progress segments */}
        <div className="relative z-10 mb-5 flex gap-1.5" role="tablist" aria-label="Wrapped slides">
          {SLIDE_LABELS.map((label, idx) => (
            <button
              key={label}
              type="button"
              role="tab"
              aria-selected={slide === idx}
              aria-label={`Slide ${idx + 1}: ${label}`}
              onClick={() => setSlide(idx)}
              className="group flex-1 py-2"
            >
              <span
                className={`block h-1 w-full rounded-full transition-colors ${
                  idx <= slide ? "bg-white" : "bg-white/25 group-hover:bg-white/45"
                }`}
              />
            </button>
          ))}
        </div>

        {/* Slide viewport */}
        <div className="relative z-10 min-h-[290px]">
          <AnimatePresence mode="wait">
            <motion.div
              key={slide}
              initial={reducedMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -14 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              className="flex min-h-[290px] flex-col justify-between"
            >
              {/* Slide 0: Intro & Persona */}
              {slide === 0 && (
                <>
                  <div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-emerald-200 backdrop-blur-xs">
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      {recap.shortMonth} Wrapped
                    </span>
                    <p className="mt-5 text-sm font-medium text-white/75">
                      Your spending persona this month
                    </p>
                    <h2 className="mt-1 font-display text-4xl font-bold leading-tight tracking-tight">
                      {recap.persona}
                    </h2>
                    <p className="mt-3 text-sm leading-relaxed text-white/85">
                      {recap.personaTagline}
                    </p>
                  </div>
                  <div className="mt-6 flex items-center justify-between rounded-2xl bg-white/10 px-4 py-3 text-xs backdrop-blur-xs">
                    <span className="text-white/75">Moments logged</span>
                    <span className="font-display text-base font-semibold tabular-nums text-white">
                      {recap.txCount} {recap.txCount === 1 ? "purchase" : "purchases"}
                    </span>
                  </div>
                </>
              )}

              {/* Slide 1: The Big Number */}
              {slide === 1 && (
                <>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-widest text-fuchsia-200">
                      The Big Number
                    </p>
                    <p className="mt-4 text-sm text-white/80">
                      In {recap.shortMonth}, your total came to
                    </p>
                    <p className="mt-2 font-display text-5xl font-bold tabular-nums tracking-tight">
                      <span className="text-fuchsia-300">{symbol}</span>
                      {formatCents(recap.totalCents)}
                    </p>
                    {recap.deltaPct !== null && (
                      <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1.5 text-xs font-semibold">
                        {recap.deltaPct <= 0 ? (
                          <TrendingDown className="h-4 w-4 text-emerald-300" aria-hidden="true" />
                        ) : (
                          <TrendingUp className="h-4 w-4 text-amber-300" aria-hidden="true" />
                        )}
                        <span>
                          {recap.deltaPct === 0
                            ? "Same as last month"
                            : recap.deltaPct < 0
                              ? `${Math.abs(recap.deltaPct)}% lighter than last month`
                              : `${recap.deltaPct}% more than last month`}
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="mt-6 grid grid-cols-2 gap-2.5">
                    <div className="rounded-2xl bg-white/10 p-3.5">
                      <p className="text-[11px] font-medium text-white/70">Daily average</p>
                      <p className="mt-1 font-display text-xl font-semibold tabular-nums">
                        {symbol}
                        {formatCents(recap.avgPerDayCents)}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-white/10 p-3.5">
                      <p className="text-[11px] font-medium text-white/70">Active days</p>
                      <p className="mt-1 font-display text-xl font-semibold tabular-nums">
                        {recap.activeDays} / {recap.elapsedDays}
                      </p>
                    </div>
                  </div>
                </>
              )}

              {/* Slide 2: Top Categories (like Top Artists) */}
              {slide === 2 && (
                <>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-widest text-orange-200">
                      Your Top Categories
                    </p>
                    {recap.topCategory ? (
                      <>
                        <div className="mt-3 flex items-center gap-3">
                          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 text-3xl">
                            {recap.topCategory.emoji || "🏷️"}
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-orange-200">#1 Obsession</p>
                            <h2 className="truncate font-display text-2xl font-bold">
                              {recap.topCategory.name}
                            </h2>
                            <p className="text-xs text-white/80">
                              {recap.topCategory.sharePct}% of your month &middot; {symbol}
                              {formatCents(recap.topCategory.totalCents)}
                            </p>
                          </div>
                        </div>

                        <ol className="mt-5 space-y-2">
                          {recap.topCategories.slice(0, 4).map((cat, idx) => (
                            <li
                              key={cat.name}
                              className="flex items-center justify-between gap-2 rounded-xl bg-white/10 px-3.5 py-2 text-xs"
                            >
                              <span className="flex min-w-0 items-center gap-2 font-semibold">
                                <span className="w-4 text-white/60 tabular-nums">{idx + 1}</span>
                                <span className="truncate">
                                  {cat.emoji ? `${cat.emoji} ` : ""}
                                  {cat.name}
                                </span>
                              </span>
                              <span className="shrink-0 font-display font-semibold tabular-nums">
                                {symbol}
                                {formatCents(cat.totalCents)}
                              </span>
                            </li>
                          ))}
                        </ol>
                      </>
                    ) : (
                      <p className="mt-6 text-sm text-white/80">
                        Log a few purchases in {recap.shortMonth} to reveal your top categories.
                      </p>
                    )}
                  </div>
                </>
              )}

              {/* Slide 3: Your Spending Rhythm */}
              {slide === 3 && (
                <>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-widest text-cyan-200">
                      Your Spending Rhythm
                    </p>
                    {recap.busiestWeekday ? (
                      <>
                        <p className="mt-4 text-sm text-white/80">Your biggest spend day was</p>
                        <h2 className="mt-1 font-display text-4xl font-bold tracking-tight">
                          {recap.busiestWeekday.day}s
                        </h2>
                        <p className="mt-1.5 text-sm text-cyan-100/85">
                          {symbol}
                          {formatCents(recap.busiestWeekday.totalCents)} across{" "}
                          {recap.busiestWeekday.txCount}{" "}
                          {recap.busiestWeekday.txCount === 1 ? "entry" : "entries"}
                        </p>
                      </>
                    ) : (
                      <p className="mt-4 text-sm text-white/80">
                        No spending days recorded yet for {recap.shortMonth}.
                      </p>
                    )}
                  </div>

                  <div className="mt-6 space-y-2.5">
                    <div className="flex items-center justify-between rounded-2xl bg-white/10 px-4 py-3 text-xs">
                      <span className="text-white/75">Quiet zero-spend days</span>
                      <span className="font-display text-base font-semibold tabular-nums">
                        {recap.noSpendDays} {recap.noSpendDays === 1 ? "day" : "days"}
                      </span>
                    </div>
                    {recap.biggestPurchase && (
                      <div className="rounded-2xl bg-white/10 px-4 py-3 text-xs">
                        <p className="text-white/70">Biggest single moment</p>
                        <p className="mt-0.5 font-display text-base font-semibold tabular-nums">
                          {symbol}
                          {formatCents(recap.biggestPurchase.amountCents)}{" "}
                          <span className="font-sans text-xs font-normal text-white/80">
                            in {recap.biggestPurchase.categoryName}
                            {recap.biggestPurchase.note ? ` · ${recap.biggestPurchase.note}` : ""}
                          </span>
                        </p>
                      </div>
                    )}
                  </div>
                </>
              )}

              {/* Slide 4: Shareable Wrapped Poster */}
              {slide === 4 && (
                <>
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-widest text-emerald-300">
                        Tally Wrapped
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-white/70">
                        <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                        {recap.monthLabel}
                      </span>
                    </div>
                    <h2 className="mt-2 font-display text-2xl font-bold tracking-tight">
                      {recap.persona}
                    </h2>

                    <div className="mt-4 grid grid-cols-2 gap-2.5">
                      <div className="rounded-2xl bg-white/10 p-3">
                        <p className="text-[11px] text-white/65">Total Spent</p>
                        <p className="mt-0.5 font-display text-lg font-bold tabular-nums">
                          {symbol}
                          {formatCents(recap.totalCents)}
                        </p>
                      </div>
                      <div className="rounded-2xl bg-white/10 p-3">
                        <p className="text-[11px] text-white/65">#1 Category</p>
                        <p className="mt-0.5 truncate font-display text-base font-bold">
                          {recap.topCategory
                            ? `${recap.topCategory.emoji ? `${recap.topCategory.emoji} ` : ""}${recap.topCategory.name}`
                            : "—"}
                        </p>
                      </div>
                      <div className="rounded-2xl bg-white/10 p-3">
                        <p className="text-[11px] text-white/65">Zero-Spend Days</p>
                        <p className="mt-0.5 font-display text-lg font-bold tabular-nums">
                          {recap.noSpendDays}
                        </p>
                      </div>
                      <div className="rounded-2xl bg-white/10 p-3">
                        <p className="text-[11px] text-white/65">Savings Added</p>
                        <p className="mt-0.5 font-display text-lg font-bold tabular-nums text-emerald-300">
                          {symbol}
                          {formatCents(recap.savingsAddedCents)}
                        </p>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={copyRecapSummary}
                    className="mt-5 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 shadow-sm transition hover:bg-emerald-50 active:scale-[0.99]"
                  >
                    {copied ? (
                      <>
                        <Check className="h-4 w-4 text-accent-600" aria-hidden="true" />
                        Copied recap to clipboard
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4" aria-hidden="true" />
                        Copy {recap.shortMonth} Wrapped
                      </>
                    )}
                  </button>
                </>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Slide navigation controls */}
        <div className="relative z-10 mt-5 flex items-center justify-between border-t border-white/10 pt-3">
          <button
            type="button"
            onClick={prevSlide}
            aria-label="Previous slide"
            className="inline-flex min-h-[44px] items-center gap-1 rounded-xl px-3 text-xs font-semibold text-white/80 transition hover:bg-white/10 hover:text-white active:scale-95"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            Back
          </button>
          <span className="text-xs font-medium tabular-nums text-white/65">
            {SLIDE_LABELS[slide]} &middot; {slide + 1}/{totalSlides}
          </span>
          <button
            type="button"
            onClick={nextSlide}
            aria-label="Next slide"
            className="inline-flex min-h-[44px] items-center gap-1 rounded-xl bg-white/15 px-3.5 text-xs font-semibold text-white transition hover:bg-white/25 active:scale-95"
          >
            Next
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* Top Categories Breakdown Card */}
      {recap.topCategories.length > 0 && (
        <section className="rounded-3xl bg-white p-5 shadow-[var(--card-shadow)] ring-1 ring-slate-200/80">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Top Categories in {recap.shortMonth}
          </h2>
          <ol className="mt-3.5 space-y-3">
            {recap.topCategories.map((cat, idx) => (
              <li key={cat.name} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="flex min-w-0 items-center gap-2 font-medium text-slate-800">
                    <span className="w-4 text-xs font-bold tabular-nums text-slate-400">
                      #{idx + 1}
                    </span>
                    <span className="truncate">
                      {cat.emoji ? `${cat.emoji} ` : ""}
                      {cat.name}
                    </span>
                  </span>
                  <span className="shrink-0 font-display font-semibold tabular-nums text-slate-900">
                    {symbol}
                    {formatCents(cat.totalCents)}{" "}
                    <span className="font-sans text-xs font-normal text-slate-400">
                      ({cat.sharePct}%)
                    </span>
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-accent-600"
                    style={{
                      width: `${Math.max(4, cat.sharePct)}%`,
                      backgroundColor: cat.color || undefined,
                    }}
                  />
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
