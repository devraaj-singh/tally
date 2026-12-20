import Link from "next/link";
import CategoryBar from "@/components/CategoryBar";
import { getActiveMonth } from "@/lib/active-date";
import { requireUserId } from "@/lib/current-user";
import { currencySymbol, formatCents } from "@/lib/money";
import { breakdownByCategory, monthlyTotalCents } from "@/lib/data/transactions";
import { getUserById } from "@/lib/data/users";

export const dynamic = "force-dynamic";

const FALLBACK_COLOR = "#059669";
const HEX = /^#[0-9a-fA-F]{3,8}$/;

function shiftMonth(month: string, delta: number): string {
  const d = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1 + delta, 1));
  return d.toISOString().slice(0, 7);
}

export default async function InsightsPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const userId = await requireUserId();
  const sp = await searchParams;
  const month = await getActiveMonth(sp.month);
  const [rows, total, user] = await Promise.all([
    breakdownByCategory(userId, month),
    monthlyTotalCents(userId, month),
    getUserById(userId),
  ]);
  const sym = currencySymbol(user?.currency);
  const shown = rows.filter((r) => r.totalCents > 0);
  const categorized = shown.reduce((s, r) => s + r.totalCents, 0);
  const leftover = Math.max(0, total - categorized);
  // Fold null-category spend into the real "Uncategorized" row if present, so only one bar shows.
  const realUncatIdx = shown.findIndex((r) => r.name === "Uncategorized");
  const bars = shown.map((r, i) => (i === realUncatIdx ? { ...r, totalCents: r.totalCents + leftover } : r));
  const uncategorized = realUncatIdx >= 0 ? 0 : leftover;
  const pct = (cents: number) => (total > 0 ? (cents / total) * 100 : 0);
  const yearNum = Number(month.slice(0, 4));
  const monthNum = Number(month.slice(5, 7));
  const monthLabel = new Date(Date.UTC(yearNum, monthNum - 1, 1))
    .toLocaleString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

  // Projected end-of-month spend when viewing the current calendar month
  const now = new Date();
  const currentMonthStr = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  const daysInMonth = new Date(Date.UTC(yearNum, monthNum, 0)).getUTCDate();
  const dayOfMonth = Math.max(1, now.getUTCDate());
  const projectedCents =
    month === currentMonthStr && total > 0 ? Math.round((total / dayOfMonth) * daysInMonth) : null;
  const budgeted = bars.filter((b) => b.monthlyBudgetCents && b.monthlyBudgetCents > 0);

  const arrow =
    "flex h-11 w-11 items-center justify-center rounded-full bg-white text-lg text-slate-600 shadow-xs ring-1 ring-slate-200/80 transition hover:ring-slate-300 active:scale-95";

  return (
    <main className="mx-auto min-h-dvh max-w-md bg-gradient-to-b from-accent-50/70 via-slate-50/40 to-white px-5 pb-24 pt-5">
      <nav className="mb-5 flex items-center justify-between" aria-label="Month">
        <Link href={`/insights?month=${shiftMonth(month, -1)}`} aria-label="Previous month" className={arrow}>
          &lsaquo;
        </Link>
        <h1 className="font-display text-xl font-semibold text-slate-900">{monthLabel}</h1>
        <Link href={`/insights?month=${shiftMonth(month, 1)}`} aria-label="Next month" className={arrow}>
          &rsaquo;
        </Link>
      </nav>

      <div className="mb-6 rounded-3xl bg-white p-5 text-center shadow-[var(--card-shadow)] ring-1 ring-slate-200/80">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total spent</p>
        <p className="mt-1 font-display text-5xl font-semibold tabular-nums tracking-tight text-slate-900">
          <span className="text-accent-600">{sym}</span>
          {formatCents(total)}
        </p>
        {projectedCents !== null && (
          <p className="mt-2 text-xs font-medium text-slate-500">
            Projected month-end:{" "}
            <span className="font-semibold tabular-nums text-slate-800">
              {sym}
              {formatCents(projectedCents)}
            </span>{" "}
            (day {dayOfMonth} of {daysInMonth})
          </p>
        )}
      </div>

      {budgeted.length > 0 && (
        <section className="mb-6 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200" aria-labelledby="budgets-heading">
          <div className="mb-3 flex items-center justify-between">
            <h2 id="budgets-heading" className="font-display text-sm font-semibold text-slate-900">
              Monthly budgets
            </h2>
            <Link href="/categories" className="text-xs font-semibold text-accent-700 hover:underline">
              Edit caps
            </Link>
          </div>
          <ul className="space-y-3">
            {budgeted.map((b) => {
              const cap = b.monthlyBudgetCents!;
              const ratio = Math.min(100, Math.round((b.totalCents / cap) * 100));
              const over = b.totalCents > cap;
              const warn = !over && ratio >= 80;
              return (
                <li key={b.categoryId}>
                  <div className="flex items-center justify-between text-xs font-medium">
                    <span className="text-slate-800">
                      {b.emoji ?? "🏷️"} {b.name}
                    </span>
                    <span className={over ? "font-semibold text-red-600" : warn ? "font-semibold text-amber-600" : "text-slate-600"}>
                      {sym}
                      {formatCents(b.totalCents)} / {sym}
                      {formatCents(cap)}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${over ? "bg-red-500" : warn ? "bg-amber-500" : "bg-accent-600"}`}
                      style={{ width: `${ratio}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {total <= 0 ? (
        <div className="rounded-3xl bg-white p-8 text-center ring-1 ring-slate-100">
          <p className="mb-2 text-4xl" aria-hidden>🌱</p>
          <p className="font-display text-lg font-semibold text-slate-900">No spending yet</p>
          <p className="mt-1 text-sm text-slate-500">
            Nothing logged for {monthLabel}. Add a transaction and your breakdown will show up here.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {bars.map((r, i) => (
            <li key={r.categoryId}>
              <CategoryBar
                href={`/history?${new URLSearchParams({ month, categoryId: r.categoryId }).toString()}`}
                emoji={r.emoji ?? "🏷️"}
                name={r.name}
                amount={formatCents(r.totalCents)}
                percent={pct(r.totalCents)}
                color={r.color && HEX.test(r.color) ? r.color : FALLBACK_COLOR}
                index={i}
              />
            </li>
          ))}
          {uncategorized > 0 && (
            <li>
              <CategoryBar
                emoji="❔"
                name="Uncategorized"
                amount={formatCents(uncategorized)}
                percent={pct(uncategorized)}
                color="#94a3b8"
                index={bars.length}
              />
            </li>
          )}
        </ul>
      )}
    </main>
  );
}
