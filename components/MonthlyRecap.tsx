"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Award,
  ChevronLeft,
  ChevronRight,
  Flame,
  Leaf,
  Lock,
  PiggyBank,
  ShieldCheck,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Trophy,
  Zap,
} from "lucide-react";
import { formatCents } from "@/lib/money";
import type { MonthlyRecapData, RecapBadge } from "@/lib/recap";

function BadgeIcon({ icon, className }: { icon: RecapBadge["icon"]; className?: string }) {
  switch (icon) {
    case "flame":
      return <Flame className={className} aria-hidden="true" />;
    case "leaf":
      return <Leaf className={className} aria-hidden="true" />;
    case "shield":
      return <ShieldCheck className={className} aria-hidden="true" />;
    case "piggy":
      return <PiggyBank className={className} aria-hidden="true" />;
    case "trophy":
      return <Trophy className={className} aria-hidden="true" />;
    default:
      return <Sparkles className={className} aria-hidden="true" />;
  }
}

const GRADE_STYLES: Record<
  MonthlyRecapData["grade"],
  { bg: string; badge: string; accent: string }
> = {
  S: {
    bg: "from-slate-900 via-emerald-950 to-teal-950",
    badge: "bg-gradient-to-br from-amber-300 to-amber-500 text-slate-950",
    accent: "text-amber-300",
  },
  A: {
    bg: "from-slate-900 via-emerald-950 to-slate-900",
    badge: "bg-gradient-to-br from-emerald-300 to-emerald-500 text-slate-950",
    accent: "text-emerald-300",
  },
  B: {
    bg: "from-slate-900 via-sky-950 to-slate-900",
    badge: "bg-gradient-to-br from-sky-300 to-sky-500 text-slate-950",
    accent: "text-sky-300",
  },
  C: {
    bg: "from-slate-900 via-indigo-950 to-slate-900",
    badge: "bg-gradient-to-br from-indigo-300 to-indigo-400 text-slate-950",
    accent: "text-indigo-300",
  },
  New: {
    bg: "from-slate-900 via-slate-800 to-slate-900",
    badge: "bg-white/15 text-white",
    accent: "text-emerald-300",
  },
};

export default function MonthlyRecap({
  recap,
  symbol,
}: {
  recap: MonthlyRecapData;
  symbol: string;
}) {
  const [slide, setSlide] = useState(0);
  const reducedMotion = useReducedMotion();
  const totalSlides = 4;
  const style = GRADE_STYLES[recap.grade];
  const unlockedCount = recap.badges.filter((b) => b.unlocked).length;

  const nextSlide = () => setSlide((s) => (s + 1) % totalSlides);
  const prevSlide = () => setSlide((s) => (s - 1 + totalSlides) % totalSlides);

  return (
    <div className="space-y-5">
      {/* Interactive Story / Wrapped Deck */}
      <section
        aria-label="Monthly recap highlights"
        className={`relative overflow-hidden rounded-3xl bg-gradient-to-br ${style.bg} p-5 text-white shadow-xl`}
      >
        {/* Top story progress bars */}
        <div className="mb-5 flex gap-1.5" role="tablist" aria-label="Recap slides">
          {["Rank", "Spending", "Streaks", "Spotlight"].map((label, idx) => (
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
                className={`block h-1.5 w-full rounded-full transition-colors ${
                  idx <= slide ? "bg-white" : "bg-white/25 group-hover:bg-white/40"
                }`}
              />
            </button>
          ))}
        </div>

        {/* Slide content */}
        <div className="min-h-[235px]">
          <AnimatePresence mode="wait">
            <motion.div
              key={slide}
              initial={reducedMotion ? false : { opacity: 0, x: 18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, x: -18 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
            >
              {slide === 0 && (
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className={`text-xs font-semibold uppercase tracking-wider ${style.accent}`}>
                        {recap.monthLabel} &middot; Rank
                      </p>
                      <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight">
                        {recap.persona}
                      </h2>
                    </div>
                    <div
                      className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl font-display text-2xl font-bold shadow-lg ${style.badge}`}
                      aria-label={`Monthly grade ${recap.grade}`}
                    >
                      {recap.grade}
                    </div>
                  </div>
                  <p className="mt-2.5 text-sm text-white/80">{recap.headline}</p>

                  {/* XP & Level Bar */}
                  <div className="mt-5 rounded-2xl bg-white/10 p-3.5 backdrop-blur-xs">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="inline-flex items-center gap-1.5 text-amber-300">
                        <Zap className="h-4 w-4" aria-hidden="true" />
                        Level {recap.level} &middot; {recap.levelTitle}
                      </span>
                      <span className="tabular-nums text-white/90">
                        {recap.xp} / {recap.nextLevelXp} XP
                      </span>
                    </div>
                    <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-white/15">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-amber-300 transition-[width] duration-500"
                        style={{ width: `${Math.max(6, recap.levelProgressPct)}%` }}
                      />
                    </div>
                    <p className="mt-2 text-[11px] text-white/70">
                      {unlockedCount} of {recap.badges.length} monthly badges unlocked
                    </p>
                  </div>
                </div>
              )}

              {slide === 1 && (
                <div>
                  <p className={`text-xs font-semibold uppercase tracking-wider ${style.accent}`}>
                    The Big Picture
                  </p>
                  <p className="mt-2 font-display text-5xl font-semibold tabular-nums tracking-tight">
                    <span className="text-emerald-400">{symbol}</span>
                    {formatCents(recap.totalCents)}
                  </p>
                  <p className="mt-1 text-sm text-white/75">
                    across {recap.txCount} {recap.txCount === 1 ? "transaction" : "transactions"}
                  </p>

                  <div className="mt-5 grid grid-cols-2 gap-2.5">
                    <div className="rounded-2xl bg-white/10 p-3">
                      <p className="text-[11px] font-medium text-white/70">Daily average</p>
                      <p className="mt-0.5 font-display text-lg font-semibold tabular-nums">
                        {symbol}
                        {formatCents(recap.avgPerDayCents)}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-white/10 p-3">
                      <p className="text-[11px] font-medium text-white/70">vs. last month</p>
                      {recap.deltaPct === null ? (
                        <p className="mt-0.5 font-display text-lg font-semibold text-white/80">
                          First month
                        </p>
                      ) : (
                        <p
                          className={`mt-0.5 inline-flex items-center gap-1 font-display text-lg font-semibold tabular-nums ${
                            recap.deltaPct <= 0 ? "text-emerald-300" : "text-amber-300"
                          }`}
                        >
                          {recap.deltaPct <= 0 ? (
                            <TrendingDown className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <TrendingUp className="h-4 w-4" aria-hidden="true" />
                          )}
                          {recap.deltaPct > 0 ? `+${recap.deltaPct}%` : `${recap.deltaPct}%`}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {slide === 2 && (
                <div>
                  <p className={`text-xs font-semibold uppercase tracking-wider ${style.accent}`}>
                    Streaks &amp; Discipline
                  </p>
                  <div className="mt-3 grid grid-cols-2 gap-3">
                    <div className="rounded-2xl bg-white/10 p-3.5">
                      <Flame className="h-5 w-5 text-amber-300" aria-hidden="true" />
                      <p className="mt-2 font-display text-3xl font-semibold tabular-nums">
                        {recap.longestStreak}d
                      </p>
                      <p className="text-xs text-white/75">Best logging streak</p>
                    </div>
                    <div className="rounded-2xl bg-white/10 p-3.5">
                      <Leaf className="h-5 w-5 text-emerald-300" aria-hidden="true" />
                      <p className="mt-2 font-display text-3xl font-semibold tabular-nums">
                        {recap.noSpendDays}
                      </p>
                      <p className="text-xs text-white/75">
                        Zero-spend {recap.noSpendDays === 1 ? "day" : "days"}
                      </p>
                    </div>
                  </div>
                  {recap.biggestPurchase && (
                    <div className="mt-3 rounded-2xl bg-white/10 px-3.5 py-2.5 text-xs">
                      <span className="text-white/70">Biggest single spend: </span>
                      <span className="font-semibold tabular-nums text-white">
                        {symbol}
                        {formatCents(recap.biggestPurchase.amountCents)}
                      </span>{" "}
                      <span className="text-white/80">
                        in {recap.biggestPurchase.categoryName}
                        {recap.biggestPurchase.note ? ` (${recap.biggestPurchase.note})` : ""}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {slide === 3 && (
                <div>
                  <p className={`text-xs font-semibold uppercase tracking-wider ${style.accent}`}>
                    Top Category Spotlight
                  </p>
                  {recap.topCategory ? (
                    <>
                      <div className="mt-3 flex items-center gap-3">
                        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15 text-2xl">
                          {recap.topCategory.emoji || "🏷️"}
                        </span>
                        <div>
                          <h2 className="font-display text-2xl font-semibold">
                            {recap.topCategory.name}
                          </h2>
                          <p className="text-xs text-white/75">
                            {recap.topCategory.sharePct}% of your monthly spending
                          </p>
                        </div>
                      </div>
                      <p className="mt-4 font-display text-4xl font-semibold tabular-nums">
                        <span className="text-emerald-400">{symbol}</span>
                        {formatCents(recap.topCategory.totalCents)}
                      </p>
                    </>
                  ) : (
                    <p className="mt-4 text-sm text-white/75">
                      No spending categories logged for {recap.monthLabel} yet.
                    </p>
                  )}

                  <div className="mt-4 flex flex-wrap gap-2 text-xs">
                    <span className="rounded-full bg-white/12 px-3 py-1 font-medium text-white/90">
                      Savings added: {symbol}
                      {formatCents(recap.savingsAddedCents)}
                    </span>
                    {recap.budgetsTracked > 0 && (
                      <span className="rounded-full bg-white/12 px-3 py-1 font-medium text-white/90">
                        Budgets on track: {recap.budgetsUnder}/{recap.budgetsTracked}
                      </span>
                    )}
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Slide navigation controls */}
        <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3">
          <button
            type="button"
            onClick={prevSlide}
            aria-label="Previous highlight"
            className="inline-flex min-h-[44px] items-center gap-1 rounded-xl px-3 text-xs font-semibold text-white/80 transition hover:bg-white/10 hover:text-white active:scale-95"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            Prev
          </button>
          <span className="text-xs font-medium tabular-nums text-white/60">
            {slide + 1} / {totalSlides}
          </span>
          <button
            type="button"
            onClick={nextSlide}
            aria-label="Next highlight"
            className="inline-flex min-h-[44px] items-center gap-1 rounded-xl bg-white/15 px-3.5 text-xs font-semibold text-white transition hover:bg-white/25 active:scale-95"
          >
            Next
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* Monthly Badges & Achievements */}
      <section aria-labelledby="badges-heading">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Award className="h-4 w-4 text-accent-600" aria-hidden="true" />
            <h2 id="badges-heading" className="font-display text-base font-semibold text-slate-900">
              Monthly Badges
            </h2>
          </div>
          <span className="rounded-full bg-accent-50 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-accent-700 dark:bg-emerald-950/70 dark:text-emerald-300">
            {unlockedCount}/{recap.badges.length} unlocked
          </span>
        </div>

        <ul className="grid grid-cols-2 gap-3">
          {recap.badges.map((badge) => (
            <li
              key={badge.id}
              className={`rounded-2xl p-3.5 transition ${
                badge.unlocked
                  ? "bg-white shadow-[var(--card-shadow)] ring-1 ring-accent-200 dark:ring-emerald-800/70"
                  : "bg-slate-50/90 opacity-75 ring-1 ring-slate-200/70"
              }`}
            >
              <div className="flex items-center justify-between">
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                    badge.unlocked
                      ? "bg-accent-50 text-accent-600 dark:bg-emerald-950/70 dark:text-emerald-400"
                      : "bg-slate-200/70 text-slate-400"
                  }`}
                >
                  {badge.unlocked ? (
                    <BadgeIcon icon={badge.icon} className="h-5 w-5" />
                  ) : (
                    <Lock className="h-4 w-4" aria-hidden="true" />
                  )}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums ${
                    badge.unlocked
                      ? "bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300"
                      : "bg-slate-200/70 text-slate-500"
                  }`}
                >
                  +{badge.xpBonus} XP
                </span>
              </div>
              <p className="mt-2.5 font-display text-sm font-semibold text-slate-900">
                {badge.title}
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-500">{badge.description}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* Quick next actions to earn more XP */}
      <section className="rounded-3xl bg-white p-4 shadow-[var(--card-shadow)] ring-1 ring-slate-200/80">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Boost your score
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <Link
            href="/savings"
            className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-accent-600 px-3 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-accent-700 active:scale-[0.98]"
          >
            <PiggyBank className="h-4 w-4" aria-hidden="true" />
            Add to Savings
          </Link>
          <Link
            href="/categories"
            className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-800 transition hover:border-accent-500 active:scale-[0.98]"
          >
            <ShieldCheck className="h-4 w-4 text-accent-600" aria-hidden="true" />
            Set Budgets
          </Link>
        </div>
      </section>
    </div>
  );
}
