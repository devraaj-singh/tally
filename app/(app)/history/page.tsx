import Link from "next/link";
import ExportButtons from "@/components/ExportButtons";
import TransactionList from "@/components/TransactionList";
import { getActiveMonth } from "@/lib/active-date";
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
  const month = await getActiveMonth(sp.month);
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
    "flex h-11 w-11 items-center justify-center rounded-full bg-white text-lg text-slate-600 shadow-xs ring-1 ring-slate-200/80 transition hover:ring-slate-300 active:scale-95";

  return (
    <main className="mx-auto min-h-dvh max-w-md bg-gradient-to-b from-accent-50/70 via-slate-50/40 to-white px-5 pb-16 pt-5">
      <nav className="mb-5 flex items-center justify-between" aria-label="Month">
        <Link href={href(shiftMonth(month, -1), categoryId)} aria-label="Previous month" className={arrow}>
          &lsaquo;
        </Link>
        <h1 className="font-display text-xl font-semibold text-slate-900">{monthLabel}</h1>
        <Link href={href(shiftMonth(month, 1), categoryId)} aria-label="Next month" className={arrow}>
          &rsaquo;
        </Link>
      </nav>

      <div className="no-scrollbar -mx-5 mb-5 flex gap-2 overflow-x-auto px-5 pb-1" role="group" aria-label="Filter by category">
        <Link href={href(month)} aria-current={!categoryId} className={chip(!categoryId)}>
          All
        </Link>
        {categories.map((c) => (
          <Link key={c.id} href={href(month, c.id)} aria-current={categoryId === c.id} className={chip(categoryId === c.id)}>
            {c.name}
          </Link>
        ))}
      </div>

      <div className="mb-4 flex items-center justify-between gap-2">
        <p className="text-sm font-medium text-slate-500">
          {txs.length} {txs.length === 1 ? "transaction" : "transactions"} &middot;{" "}
          <span className="font-display font-semibold tabular-nums text-slate-900">
            <span className="text-accent-600">{sym}</span>
            {formatCents(total)}
          </span>
        </p>
        <ExportButtons
          month={month}
          items={txs.map((t) => ({
            date: t.date,
            category: (t.categoryId && names.get(t.categoryId)) || "Uncategorized",
            amount: formatCents(t.amountCents),
            note: t.note,
          }))}
        />
      </div>

      <TransactionList
        categories={categories.map((c) => c.name)}
        empty={{ title: "Nothing here", hint: "No transactions match this month and filter." }}
        items={txs.map((t) => ({
          id: t.id,
          amount: formatCents(t.amountCents),
          category: (t.categoryId && names.get(t.categoryId)) || "Uncategorized",
          note: t.note,
          date: t.date,
        }))}
      />
    </main>
  );
}
