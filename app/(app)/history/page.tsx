import Link from "next/link";
import ExportButtons from "@/components/ExportButtons";
import TransactionList from "@/components/TransactionList";
import { getActiveMonth, getActiveToday } from "@/lib/active-date";
import { requireUserId } from "@/lib/current-user";
import { currencySymbol, formatCents } from "@/lib/money";
import { listCategories } from "@/lib/data/categories";
import { listTransactions } from "@/lib/data/transactions";
import { getUserById } from "@/lib/data/users";

export const dynamic = "force-dynamic";

function shiftMonth(month: string, delta: number): string {
  const d = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1 + delta, 1));
  return d.toISOString().slice(0, 7);
}

function href(month: string, categoryId?: string) {
  const q = new URLSearchParams({ month });
  if (categoryId) q.set("categoryId", categoryId);
  return `/history?${q.toString()}`;
}

export default async function HistoryPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; categoryId?: string }>;
}) {
  const userId = await requireUserId();
  const sp = await searchParams;
  const [month, today] = await Promise.all([getActiveMonth(sp.month), getActiveToday()]);
  // The category filter depends on the categories list, so fetch the whole month alongside it
  // (concurrently) and narrow in memory afterwards; a month's transactions are a small list.
  const [categories, monthTxs, user] = await Promise.all([
    listCategories(userId),
    listTransactions(userId, { month }),
    getUserById(userId),
  ]);
  const sym = currencySymbol(user?.currency);
  // Ignore unknown/garbage category ids rather than filtering with them.
  const categoryId = categories.some((c) => c.id === sp.categoryId) ? sp.categoryId : undefined;
  const txs = categoryId ? monthTxs.filter((t) => t.categoryId === categoryId) : monthTxs;
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const names = new Map(categories.map((c) => [c.id, c.name]));
  const total = txs.reduce((sum, t) => sum + t.amountCents, 0);
  const monthLabel = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1, 1))
    .toLocaleString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

  const chip = (active: boolean) =>
    `shrink-0 min-h-[38px] inline-flex items-center rounded-full px-4 py-1.5 text-sm font-medium transition ${
      active
        ? "bg-accent-600 text-white shadow-sm shadow-accent-600/25"
        : "bg-white text-slate-700 ring-1 ring-slate-200/80 hover:ring-slate-300 active:bg-slate-100"
    }`;
  const arrow =
    "flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-lg text-slate-600 shadow-xs ring-1 ring-slate-200/80 transition hover:ring-slate-300 active:scale-95";
  const activeCategoryName = categoryId ? names.get(categoryId) : null;

  return (
    <main className="mx-auto min-h-dvh max-w-md bg-gradient-to-b from-accent-50/70 via-slate-50/40 to-white px-5 pb-20 pt-5">
      <nav className="mb-4 grid grid-cols-[44px_1fr_44px] items-center gap-2" aria-label="Month">
        <Link href={href(shiftMonth(month, -1), categoryId)} aria-label="Previous month" className={arrow}>
          &lsaquo;
        </Link>
        <h1 className="truncate text-center font-display text-xl font-semibold text-slate-900">
          {monthLabel}
        </h1>
        <Link href={href(shiftMonth(month, 1), categoryId)} aria-label="Next month" className={arrow}>
          &rsaquo;
        </Link>
      </nav>

      <div
        className="no-scrollbar -mx-5 mb-4 flex items-center gap-2 overflow-x-auto px-5 py-1.5"
        role="group"
        aria-label="Filter by category"
      >
        <Link href={href(month)} aria-current={!categoryId} className={chip(!categoryId)}>
          All
        </Link>
        {categories.map((c) => (
          <Link key={c.id} href={href(month, c.id)} aria-current={categoryId === c.id} className={chip(categoryId === c.id)}>
            {c.name}
          </Link>
        ))}
      </div>

      <section className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3.5 shadow-[var(--card-shadow)] ring-1 ring-slate-200/80">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            {activeCategoryName ? `${activeCategoryName} · ` : ""}
            {txs.length} {txs.length === 1 ? "entry" : "entries"}
          </p>
          <p className="mt-0.5 font-display text-2xl font-semibold tabular-nums tracking-tight text-slate-900">
            <span className="text-accent-600">{sym}</span>
            {formatCents(total)}
          </p>
        </div>
        <ExportButtons
          month={month}
          items={txs.map((t) => ({
            date: t.date,
            category: (t.categoryId && names.get(t.categoryId)) || "Uncategorized",
            amount: formatCents(t.amountCents),
            note: t.note,
          }))}
        />
      </section>

      <TransactionList
        categories={categories.map((c) => c.name)}
        symbol={sym}
        today={today}
        groupByDay
        searchable
        empty={{ title: "Nothing here", hint: "No transactions match this month and filter." }}
        items={txs.map((t) => {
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
    </main>
  );
}
