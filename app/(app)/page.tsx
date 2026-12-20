import MonthlyPlantCard from "@/components/MonthlyPlantCard";
import QuickAddSheet from "@/components/QuickAddSheet";
import Link from "next/link";
import { CalendarClock, ReceiptText, ChevronRight, Sparkles, TrendingDown, TrendingUp, Users } from "lucide-react";
import TransactionList from "@/components/TransactionList";
import { getActiveMonth, getActiveToday } from "@/lib/active-date";
import { requireUserId } from "@/lib/current-user";
import { currencySymbol, formatCents } from "@/lib/money";
import { listCategories } from "@/lib/data/categories";
import { monthlySavingsCents } from "@/lib/data/savings";
import { getUserOwedSummary } from "@/lib/data/sharedReceipts";
import { breakdownByCategory, listTransactions, monthlyTotalCents } from "@/lib/data/transactions";
import { getUserById } from "@/lib/data/users";
import { computeMonthlyPlant } from "@/lib/plant";
import { computeMonthlyRecap } from "@/lib/recap";

export const dynamic = "force-dynamic";

function prevMonthOf(month: string): string {
  const d = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 2, 1));
  return d.toISOString().slice(0, 7);
}

export default async function Home() {
  const userId = await requireUserId();
  const [month, today] = await Promise.all([getActiveMonth(), getActiveToday()]);
  const [categories, txs, total, prevTotal, breakdown, savingsAddedCents, owed, user] =
    await Promise.all([
      listCategories(userId),
      listTransactions(userId, { month }),
      monthlyTotalCents(userId, month),
      monthlyTotalCents(userId, prevMonthOf(month)),
      breakdownByCategory(userId, month),
      monthlySavingsCents(userId, month),
      getUserOwedSummary(userId),
      getUserById(userId),
    ]);
  const sym = currencySymbol(user?.currency);
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const names = new Map(categories.map((c) => [c.id, c.name]));
  const recap = computeMonthlyRecap({
    month,
    today,
    transactions: txs.map((t) => {
      const cat = t.categoryId ? catMap.get(t.categoryId) : undefined;
      return {
        amountCents: t.amountCents,
        categoryName: cat?.name || "Uncategorized",
        categoryEmoji: cat?.emoji ?? null,
        date: t.date,
        note: t.note,
      };
    }),
    prevMonthTotalCents: prevTotal,
    categoryBreakdown: breakdown.map((b) => ({
      name: b.name,
      emoji: b.emoji,
      color: b.color,
      totalCents: b.totalCents,
      monthlyBudgetCents: b.monthlyBudgetCents,
    })),
    savingsAddedCents,
  });
  const monthLabel = recap.monthLabel;
  const totalBudgetCents = breakdown.reduce(
    (sum, b) => sum + (b.monthlyBudgetCents && b.monthlyBudgetCents > 0 ? b.monthlyBudgetCents : 0),
    0,
  );
  const budgetPct =
    totalBudgetCents > 0 ? Math.min(100, Math.round((total / totalBudgetCents) * 100)) : null;
  const pacePct = Math.min(100, Math.round((recap.elapsedDays / recap.daysInMonth) * 100));
  const recentTxs = txs.slice(0, 5);
  const plant = computeMonthlyPlant({
    month,
    today,
    dates: txs.map((t) => t.date),
  });

  return (
    <main className="mx-auto min-h-dvh max-w-md bg-gradient-to-b from-accent-50/70 via-slate-50/40 to-white px-5 pb-20 pt-5">
      {/* Fintech Hero Spend Card */}
      <header className="mb-4 rounded-3xl bg-gradient-to-br from-slate-900 via-emerald-950 to-slate-900 p-5 text-white shadow-xl">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-300/90">
            {monthLabel}
          </p>
          {recap.deltaPct !== null ? (
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                recap.deltaPct <= 0
                  ? "bg-emerald-400/20 text-emerald-200"
                  : "bg-amber-400/20 text-amber-200"
              }`}
            >
              {recap.deltaPct <= 0 ? (
                <TrendingDown className="h-3 w-3" aria-hidden="true" />
              ) : (
                <TrendingUp className="h-3 w-3" aria-hidden="true" />
              )}
              {recap.deltaPct > 0 ? `+${recap.deltaPct}%` : `${recap.deltaPct}%`} vs last mo
            </span>
          ) : (
            <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-white/80">
              {txs.length} {txs.length === 1 ? "entry" : "entries"}
            </span>
          )}
        </div>

        <p className="mt-2 font-display text-5xl font-semibold tabular-nums tracking-tight text-white">
          <span className="text-emerald-400">{sym}</span>
          {formatCents(total)}
        </p>

        {/* Budget or month pace progress bar */}
        <div className="mt-4">
          <div className="flex items-center justify-between text-[11px] font-medium text-white/75">
            <span>
              {budgetPct !== null
                ? `${budgetPct}% of ${sym}${formatCents(totalBudgetCents)} budget`
                : `Day ${recap.elapsedDays} of ${recap.daysInMonth}`}
            </span>
            <span className="tabular-nums">
              Avg {sym}
              {formatCents(recap.avgPerDayCents)}/day
            </span>
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
            <div
              className={`h-full rounded-full transition-[width] ${
                budgetPct !== null && total > totalBudgetCents
                  ? "bg-amber-400"
                  : "bg-emerald-400"
              }`}
              style={{ width: `${Math.max(4, budgetPct ?? pacePct)}%` }}
            />
          </div>
        </div>
      </header>

      {/* Quick-Add bar + preset pills (opens bottom sheet) */}
      <QuickAddSheet categories={categories.map((c) => c.name)} symbol={sym} />

      {/* Forest-style animated monthly streak plant */}
      <MonthlyPlantCard plant={plant} />

      {/* Compact shortcut pill strip */}
      <div className="mt-3.5 grid grid-cols-3 gap-2">
        <Link
          href="/receipt"
          className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl bg-white px-2.5 py-2.5 text-slate-800 shadow-xs ring-1 ring-slate-200/80 transition hover:ring-accent-500 active:scale-[0.98]"
        >
          <ReceiptText className="h-4 w-4 shrink-0 text-accent-600" aria-hidden="true" />
          <span className="truncate text-xs font-semibold">Split</span>
        </Link>
        <Link
          href="/groups"
          className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl bg-white px-2.5 py-2.5 text-slate-800 shadow-xs ring-1 ring-slate-200/80 transition hover:ring-accent-500 active:scale-[0.98]"
        >
          <Users className="h-4 w-4 shrink-0 text-accent-600" aria-hidden="true" />
          <span className="truncate text-xs font-semibold">Groups</span>
        </Link>
        <Link
          href="/recurring"
          className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl bg-white px-2.5 py-2.5 text-slate-800 shadow-xs ring-1 ring-slate-200/80 transition hover:ring-accent-500 active:scale-[0.98]"
        >
          <CalendarClock className="h-4 w-4 shrink-0 text-accent-600" aria-hidden="true" />
          <span className="truncate text-xs font-semibold">Bills</span>
        </Link>
      </div>

      {/* Spotify Wrapped-style Monthly Recap teaser */}
      <Link
        href="/recap"
        className="mt-3.5 flex items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-emerald-950 via-teal-900 to-slate-950 px-4 py-3 text-white shadow-sm transition hover:brightness-110 active:scale-[0.99]"
      >
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 text-base backdrop-blur-xs">
            {recap.topCategory?.emoji || "✨"}
          </span>
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              {recap.shortMonth} Wrapped
            </p>
            <p className="truncate text-xs text-white/85">
              {recap.persona}
              {recap.topCategory ? ` · #1 ${recap.topCategory.name}` : ""}
            </p>
          </div>
        </div>
        <ChevronRight className="h-4 w-4 shrink-0 text-white/70" aria-hidden="true" />
      </Link>

      {(owed.youOweCents > 0 || owed.owedToYouCents > 0) && (
        <Link
          href="/groups"
          className="mt-3.5 flex items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3 shadow-[var(--card-shadow)] ring-1 ring-slate-200/80 transition hover:ring-accent-500 active:scale-[0.99]"
        >
          <div className="flex items-center gap-4 text-xs">
            <div>
              <p className="font-medium text-slate-500">You owe</p>
              <p className="font-display text-base font-semibold tabular-nums text-amber-600">
                {sym}
                {formatCents(owed.youOweCents)}
              </p>
            </div>
            <div className="h-7 w-px bg-slate-200" aria-hidden="true" />
            <div>
              <p className="font-medium text-slate-500">Owed to you</p>
              <p className="font-display text-base font-semibold tabular-nums text-accent-600">
                {sym}
                {formatCents(owed.owedToYouCents)}
              </p>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
        </Link>
      )}

      {/* Recent 5 transactions grouped by day */}
      <section className="mt-6" aria-labelledby="recent-heading">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="recent-heading" className="font-display text-base font-semibold text-slate-900">
            Recent activity
          </h2>
          {txs.length > 0 && (
            <Link
              href={`/history?month=${month}`}
              className="text-xs font-semibold text-accent-700 hover:underline dark:text-emerald-400"
            >
              See all ({txs.length}) &rarr;
            </Link>
          )}
        </div>
        <TransactionList
          categories={categories.map((c) => c.name)}
          symbol={sym}
          today={today}
          groupByDay
          items={recentTxs.map((t) => {
            const cat = t.categoryId ? catMap.get(t.categoryId) : undefined;
            return {
              id: t.id,
              amount: formatCents(t.amountCents),
              amountCents: t.amountCents,
              category: (t.categoryId && names.get(t.categoryId)) || "Uncategorized",
              categoryEmoji: cat?.emoji ?? null,
              categoryColor: cat?.color ?? null,
              note: t.note,
              date: t.date,
            };
          })}
        />
      </section>
    </main>
  );
}
