import AddTransactionForm from "@/components/AddTransactionForm";
import Link from "next/link";
import { CalendarClock, ReceiptText, ChevronRight, Sparkles, Users } from "lucide-react";
import TransactionList from "@/components/TransactionList";
import { getActiveMonth, getActiveToday } from "@/lib/active-date";
import { requireUserId } from "@/lib/current-user";
import { currencySymbol, formatCents } from "@/lib/money";
import { listCategories } from "@/lib/data/categories";
import { monthlySavingsCents } from "@/lib/data/savings";
import { getUserOwedSummary } from "@/lib/data/sharedReceipts";
import { breakdownByCategory, listTransactions, monthlyTotalCents } from "@/lib/data/transactions";
import { getUserById } from "@/lib/data/users";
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
  const unlockedBadges = recap.badges.filter((b) => b.unlocked).length;
  const monthLabel = recap.monthLabel;

  return (
    <main className="mx-auto min-h-dvh max-w-md bg-gradient-to-b from-accent-50/70 via-slate-50/40 to-white px-5 pb-16 pt-5">
      <header className="mb-4 rounded-3xl bg-white p-5 shadow-[var(--card-shadow)] ring-1 ring-slate-200/80">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {monthLabel}
          </p>
          <span className="rounded-full bg-accent-50 px-2.5 py-0.5 text-[11px] font-semibold text-accent-700 dark:bg-emerald-950/70 dark:text-emerald-300">
            {txs.length} {txs.length === 1 ? "entry" : "entries"}
          </span>
        </div>
        <p className="mt-1.5 font-display text-5xl font-semibold tabular-nums tracking-tight text-slate-900">
          <span className="text-accent-600">{sym}</span>
          {formatCents(total)}
        </p>
        <p className="mt-1 text-xs text-slate-500">Total spent this month</p>
      </header>

      {/* Gamified Monthly Recap teaser */}
      <Link
        href="/recap"
        className="mb-4 flex items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 px-4 py-3.5 text-white shadow-md transition hover:brightness-110 active:scale-[0.99]"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-300 to-amber-500 font-display text-lg font-bold text-slate-950 shadow-xs">
            {recap.grade}
          </span>
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Monthly Recap &middot; Lvl {recap.level}
            </p>
            <p className="truncate text-xs text-white/80">
              {recap.xp} XP &middot; {unlockedBadges}/{recap.badges.length} badges unlocked
            </p>
          </div>
        </div>
        <ChevronRight className="h-4 w-4 shrink-0 text-white/70" aria-hidden="true" />
      </Link>

      {(owed.youOweCents > 0 || owed.owedToYouCents > 0) && (
        <Link
          href="/groups"
          className="mb-4 flex items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3.5 shadow-[var(--card-shadow)] ring-1 ring-slate-200/80 transition hover:ring-accent-500 active:scale-[0.99]"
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

      <AddTransactionForm categories={categories.map((c) => c.name)} symbol={sym} />

      <div className="mt-4 grid grid-cols-3 gap-2.5">
        <Link
          href="/receipt"
          className="flex min-h-[76px] flex-col items-center justify-center gap-1.5 rounded-2xl bg-white px-2.5 py-3 text-center text-slate-900 shadow-[var(--card-shadow)] ring-1 ring-slate-200/80 transition hover:ring-accent-500 active:scale-[0.98]"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent-50 text-accent-600 dark:bg-emerald-950/70 dark:text-emerald-400">
            <ReceiptText className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="text-xs font-semibold">Split receipt</span>
        </Link>
        <Link
          href="/groups"
          className="flex min-h-[76px] flex-col items-center justify-center gap-1.5 rounded-2xl bg-white px-2.5 py-3 text-center text-slate-900 shadow-[var(--card-shadow)] ring-1 ring-slate-200/80 transition hover:ring-accent-500 active:scale-[0.98]"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent-50 text-accent-600 dark:bg-emerald-950/70 dark:text-emerald-400">
            <Users className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="text-xs font-semibold">Groups &amp; Join</span>
        </Link>
        <Link
          href="/recurring"
          className="flex min-h-[76px] flex-col items-center justify-center gap-1.5 rounded-2xl bg-white px-2.5 py-3 text-center text-slate-900 shadow-[var(--card-shadow)] ring-1 ring-slate-200/80 transition hover:ring-accent-500 active:scale-[0.98]"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent-50 text-accent-600 dark:bg-emerald-950/70 dark:text-emerald-400">
            <CalendarClock className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="text-xs font-semibold">Recurring</span>
        </Link>
      </div>

      <section className="mt-8">
        <TransactionList
          categories={categories.map((c) => c.name)}
          items={txs.map((t) => ({
            id: t.id,
            amount: formatCents(t.amountCents),
            category: (t.categoryId && names.get(t.categoryId)) || "Uncategorized",
            note: t.note,
            date: t.date,
          }))}
        />
      </section>
    </main>
  );
}
