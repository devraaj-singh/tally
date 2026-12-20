import Link from "next/link";
import { Wallet } from "lucide-react";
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

function monthTabLabel(target: string, currentMonth: string): string {
  if (target === currentMonth) return "This month";
  if (target === shiftMonth(currentMonth, -1)) return "Last month";
  if (target === shiftMonth(currentMonth, 1)) return "Next month";
  return `${target.slice(5, 7)}/${target.slice(0, 4)}`;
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
  const currentMonth = today.slice(0, 7);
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

  const monthTabs = [-3, -2, -1, 0, 1].map((delta) => shiftMonth(month, delta));
  const activeCategoryName = categoryId ? names.get(categoryId) : null;

  const chip = (active: boolean) =>
    `shrink-0 min-h-[36px] inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
      active
        ? "bg-accent-600 text-white shadow-xs shadow-accent-600/25"
        : "bg-white text-slate-600 ring-1 ring-slate-200/80 hover:ring-slate-300 active:bg-slate-100"
    }`;

  return (
    <main className="mx-auto min-h-dvh max-w-md bg-gradient-to-b from-slate-50 via-slate-50/70 to-white px-5 pb-24 pt-5">
      {/* Top Balance / Total Spent card matching mockup */}
      <section className="mb-5 flex items-center gap-3.5 rounded-3xl bg-white p-4 shadow-[var(--card-shadow)] ring-1 ring-slate-200/80">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-accent-600 text-white shadow-sm shadow-accent-600/25">
          <Wallet className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-slate-400">
            {activeCategoryName ? `${activeCategoryName} spent` : "Total Spent"}
          </p>
          <p className="mt-0.5 font-display text-2xl font-bold tabular-nums tracking-tight text-slate-900">
            {sym}
            {formatCents(total)}
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold tabular-nums text-slate-600">
          {txs.length} {txs.length === 1 ? "entry" : "entries"}
        </span>
      </section>

      {/* Horizontal Month Tab Bar with active underline */}
      <nav
        aria-label="Month"
        className="no-scrollbar -mx-5 mb-4 flex items-center gap-5 overflow-x-auto border-b border-slate-200/80 px-5"
      >
        {monthTabs.map((m) => {
          const active = m === month;
          return (
            <Link
              key={m}
              href={href(m, categoryId)}
              aria-current={active ? "page" : undefined}
              className={`shrink-0 border-b-2 pb-2.5 text-sm font-semibold transition ${
                active
                  ? "border-accent-600 text-accent-700 dark:border-emerald-400 dark:text-emerald-400"
                  : "border-transparent text-slate-400 hover:text-slate-700"
              }`}
            >
              {monthTabLabel(m, currentMonth)}
            </Link>
          );
        })}
      </nav>

      {/* Category filter pills */}
      <div
        className="no-scrollbar -mx-5 mb-4 flex items-center gap-2 overflow-x-auto px-5 py-1"
        role="group"
        aria-label="Filter by category"
      >
        <Link href={href(month)} aria-current={!categoryId} className={chip(!categoryId)}>
          All
        </Link>
        {categories.map((c) => (
          <Link
            key={c.id}
            href={href(month, c.id)}
            aria-current={categoryId === c.id}
            className={chip(categoryId === c.id)}
          >
            {c.emoji && <span aria-hidden="true">{c.emoji}</span>}
            <span>{c.name}</span>
          </Link>
        ))}
      </div>

      <TransactionList
        categories={categories.map((c) => c.name)}
        symbol={sym}
        today={today}
        groupByDay
        searchable
        empty={{ title: "No transactions yet", hint: "Head to Home and tap + Log an expense to add one." }}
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
