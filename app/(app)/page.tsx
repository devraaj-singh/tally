import FishBowlCard from "@/components/FishBowlCard";
import QuickAddSheet from "@/components/QuickAddSheet";
import Link from "next/link";
import { ChevronRight, Sparkles, TrendingDown, TrendingUp } from "lucide-react";
import TransactionList from "@/components/TransactionList";
import { getActiveMonth, getActiveToday } from "@/lib/active-date";
import { requireUserId } from "@/lib/current-user";
import { currencySymbol, formatCents } from "@/lib/money";
import { listCategories } from "@/lib/data/categories";
import { monthlySavingsCents } from "@/lib/data/savings";
import { getUserOwedSummary } from "@/lib/data/sharedReceipts";
import { breakdownByCategory, listTransactions, monthlyTotalCents } from "@/lib/data/transactions";
import { getUserById } from "@/lib/data/users";
import { computeMonthlyFishBowl } from "@/lib/fishbowl";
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
  const fishBowl = computeMonthlyFishBowl({
    month,
    today,
    dates: txs.map((t) => t.date),
  });
  const firstName = (user?.displayName || user?.username || "").split(" ")[0];

  return (
    <main className="mx-auto min-h-dvh max-w-md space-y-6 bg-gradient-to-b from-accent-50/70 via-slate-50/40 to-white px-5 pb-24 pt-6">
      {/* Friendly Greeting */}
      <div className="px-0.5">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
          {firstName ? `Hi, ${firstName}` : "Welcome back"}
        </h1>
        <p className="mt-0.5 text-sm text-slate-500">
          {txs.length === 0
            ? `Nothing logged yet for ${recap.shortMonth}.`
            : `Here's your ${monthLabel} spending at a glance.`}
        </p>
      </div>

      {/* Hero Spend Card with subtle Wrapped pill inside */}
      <header className="rounded-3xl bg-gradient-to-br from-slate-900 via-emerald-950 to-slate-900 p-6 text-white shadow-xl">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-300/90">
            Spent in {recap.shortMonth}
          </p>
          <Link
            href="/recap"
            className="inline-flex items-center gap-1 rounded-full bg-white/12 px-2.5 py-1 text-[11px] font-semibold text-emerald-200 transition hover:bg-white/20 active:scale-95"
          >
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            {recap.shortMonth} Wrapped
          </Link>
        </div>

        <p className="mt-2.5 font-display text-5xl font-semibold tabular-nums tracking-tight text-white">
          <span className="text-emerald-400">{sym}</span>
          {formatCents(total)}
        </p>

        {recap.deltaPct !== null && (
          <p className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-white/80">
            {recap.deltaPct <= 0 ? (
              <TrendingDown className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
            ) : (
              <TrendingUp className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
            )}
            {recap.deltaPct === 0
              ? "Right on pace with last month"
              : recap.deltaPct < 0
                ? `${Math.abs(recap.deltaPct)}% less than last month`
                : `${recap.deltaPct}% more than last month`}
          </p>
        )}

        {/* Budget or month pace progress bar */}
        <div className="mt-5">
          <div className="flex items-center justify-between text-[11px] font-medium text-white/75">
            <span>
              {budgetPct !== null
                ? `${budgetPct}% of your ${sym}${formatCents(totalBudgetCents)} budget`
                : `Day ${recap.elapsedDays} of ${recap.daysInMonth}`}
            </span>
            <span className="tabular-nums">
              {total > 0
                ? `About ${sym}${formatCents(recap.avgPerDayCents)}/day so far`
                : "Ready for your first log"}
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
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

      {/* Full-width Log an Expense + 1-tap category shortcuts */}
      <QuickAddSheet
        categories={categories.map((c) => ({
          name: c.name,
          emoji: c.emoji,
          color: c.color,
        }))}
        symbol={sym}
      />

      {/* Animated Fish Bowl (goldfish, blue tang, electric eel & tortoise) */}
      <FishBowlCard bowl={fishBowl} />

      {/* Only show shared balance card when there is an active balance */}
      {(owed.youOweCents > 0 || owed.owedToYouCents > 0) && (
        <Link
          href="/groups"
          className="flex items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3.5 shadow-[var(--card-shadow)] ring-1 ring-slate-200/80 transition hover:ring-accent-500 active:scale-[0.99]"
        >
          <div className="flex items-center gap-4 text-xs">
            <div>
              <p className="font-medium text-slate-500">You owe friends</p>
              <p className="font-display text-base font-semibold tabular-nums text-amber-600">
                {sym}
                {formatCents(owed.youOweCents)}
              </p>
            </div>
            <div className="h-7 w-px bg-slate-200" aria-hidden="true" />
            <div>
              <p className="font-medium text-slate-500">Friends owe you</p>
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
      <section className="pt-1" aria-labelledby="recent-heading">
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
