import Link from "next/link";
import MonthlyRecap from "@/components/MonthlyRecap";
import { getActiveMonth, getActiveToday } from "@/lib/active-date";
import { requireUserId } from "@/lib/current-user";
import { listCategories } from "@/lib/data/categories";
import { monthlySavingsCents } from "@/lib/data/savings";
import { breakdownByCategory, listTransactions, monthlyTotalCents } from "@/lib/data/transactions";
import { getUserById } from "@/lib/data/users";
import { currencySymbol } from "@/lib/money";
import { computeMonthlyRecap } from "@/lib/recap";

export const dynamic = "force-dynamic";

function shiftMonth(month: string, delta: number): string {
  const d = new Date(
    Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1 + delta, 1),
  );
  return d.toISOString().slice(0, 7);
}

export default async function RecapPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const userId = await requireUserId();
  const sp = await searchParams;
  const [month, today] = await Promise.all([getActiveMonth(sp.month), getActiveToday()]);
  const prevMonth = shiftMonth(month, -1);

  const [categories, txs, prevTotal, breakdown, savingsAddedCents, user] = await Promise.all([
    listCategories(userId),
    listTransactions(userId, { month }),
    monthlyTotalCents(userId, prevMonth),
    breakdownByCategory(userId, month),
    monthlySavingsCents(userId, month),
    getUserById(userId),
  ]);

  const catMap = new Map(categories.map((c) => [c.id, c]));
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

  const sym = currencySymbol(user?.currency);
  const arrow =
    "flex h-11 w-11 items-center justify-center rounded-full bg-white text-lg text-slate-600 shadow-xs ring-1 ring-slate-200/80 transition hover:ring-slate-300 active:scale-95";

  return (
    <main className="mx-auto min-h-dvh max-w-md bg-gradient-to-b from-accent-50/70 via-slate-50/40 to-white px-5 pb-24 pt-5">
      <nav className="mb-5 grid grid-cols-[44px_1fr_44px] items-center gap-2" aria-label="Month">
        <Link href={`/recap?month=${shiftMonth(month, -1)}`} aria-label="Previous month" className={arrow}>
          &lsaquo;
        </Link>
        <div className="min-w-0 text-center">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-accent-600">
            Monthly Wrapped
          </p>
          <h1 className="truncate font-display text-xl font-semibold text-slate-900">
            {recap.monthLabel}
          </h1>
        </div>
        <Link href={`/recap?month=${shiftMonth(month, 1)}`} aria-label="Next month" className={arrow}>
          &rsaquo;
        </Link>
      </nav>

      <MonthlyRecap recap={recap} symbol={sym} />
    </main>
  );
}
