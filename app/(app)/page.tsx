import AddTransactionForm from "@/components/AddTransactionForm";
import Link from "next/link";
import { CalendarClock, ReceiptText, ChevronRight, Users } from "lucide-react";
import TransactionList from "@/components/TransactionList";
import { getActiveMonth } from "@/lib/active-date";
import { requireUserId } from "@/lib/current-user";
import { currencySymbol, formatCents } from "@/lib/money";
import { listCategories } from "@/lib/data/categories";
import { getUserOwedSummary } from "@/lib/data/sharedReceipts";
import { listTransactions, monthlyTotalCents } from "@/lib/data/transactions";
import { getUserById } from "@/lib/data/users";

export const dynamic = "force-dynamic";

export default async function Home() {
  const userId = await requireUserId();
  const month = await getActiveMonth();
  const [categories, txs, total, owed, user] = await Promise.all([
    listCategories(userId),
    listTransactions(userId, { month }),
    monthlyTotalCents(userId, month),
    getUserOwedSummary(userId),
    getUserById(userId),
  ]);
  const sym = currencySymbol(user?.currency);
  const names = new Map(categories.map((c) => [c.id, c.name]));
  const monthLabel = new Date(
    Number(month.slice(0, 4)),
    Number(month.slice(5, 7)) - 1,
    1,
  ).toLocaleString("en-US", { month: "long", year: "numeric" });

  return (
    <main className="mx-auto min-h-dvh max-w-md bg-gradient-to-b from-accent-50/60 to-white px-5 pb-16 pt-6">
      <header className="mb-6">
        <p className="text-sm font-medium text-slate-500">{monthLabel} &middot; spent</p>
        <p className="font-display text-6xl font-semibold tracking-tight text-slate-900">
          <span className="text-accent-600">{sym}</span>
          {formatCents(total)}
        </p>
      </header>

      {(owed.youOweCents > 0 || owed.owedToYouCents > 0) && (
        <Link
          href="/groups"
          className="mb-4 flex items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3 shadow-sm ring-1 ring-slate-200 hover:ring-accent-500"
        >
          <div className="flex items-center gap-4 text-xs">
            <div>
              <p className="text-slate-500">You owe</p>
              <p className="font-display text-base font-semibold text-amber-600">
                {sym}
                {formatCents(owed.youOweCents)}
              </p>
            </div>
            <div className="h-7 w-px bg-slate-200" aria-hidden="true" />
            <div>
              <p className="text-slate-500">Owed to you</p>
              <p className="font-display text-base font-semibold text-accent-600">
                {sym}
                {formatCents(owed.owedToYouCents)}
              </p>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
        </Link>
      )}

      <AddTransactionForm categories={categories.map((c) => c.name)} />

      <div className="mt-4 grid grid-cols-3 gap-2.5">
        <Link
          href="/receipt"
          className="flex flex-col items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-3 text-center text-slate-900 hover:border-accent-500"
        >
          <ReceiptText className="h-5 w-5 text-accent-600" aria-hidden="true" />
          <span className="text-xs font-semibold">Split receipt</span>
        </Link>
        <Link
          href="/groups"
          className="flex flex-col items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-3 text-center text-slate-900 hover:border-accent-500"
        >
          <Users className="h-5 w-5 text-accent-600" aria-hidden="true" />
          <span className="text-xs font-semibold">Groups</span>
        </Link>
        <Link
          href="/recurring"
          className="flex flex-col items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-3 text-center text-slate-900 hover:border-accent-500"
        >
          <CalendarClock className="h-5 w-5 text-accent-600" aria-hidden="true" />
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
