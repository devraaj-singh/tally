import CategoryEditor from "@/components/CategoryEditor";
import { getActiveMonth } from "@/lib/active-date";
import { requireUserId } from "@/lib/current-user";
import { listCategories, UNCATEGORIZED_NAME } from "@/lib/data/categories";
import { breakdownByCategory } from "@/lib/data/transactions";
import { getUserById } from "@/lib/data/users";
import { currencySymbol } from "@/lib/money";

export const dynamic = "force-dynamic";

export default async function CategoriesPage() {
  const userId = await requireUserId();
  const month = await getActiveMonth();
  const [rows, breakdown, user] = await Promise.all([
    listCategories(userId),
    breakdownByCategory(userId, month),
    getUserById(userId),
  ]);
  const sym = currencySymbol(user?.currency);
  const spentById = new Map(breakdown.map((b) => [b.categoryId, b.totalCents]));
  const monthLabel = new Date(
    Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1, 1),
  ).toLocaleString("en-US", { month: "long", timeZone: "UTC" });

  const items = rows
    .map((c) => ({
      id: c.id,
      name: c.name,
      emoji: c.emoji,
      color: c.color,
      monthlyBudgetCents: c.monthlyBudgetCents,
      spentCents: spentById.get(c.id) ?? 0,
      protected: c.name === UNCATEGORIZED_NAME,
    }))
    .sort((a, b) => b.spentCents - a.spentCents || a.name.localeCompare(b.name));

  return (
    <main className="mx-auto min-h-dvh max-w-md bg-gradient-to-b from-accent-50/70 via-slate-50/40 to-white px-5 pb-24 pt-5">
      <div className="mb-5">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-accent-600">
          {monthLabel} budgets
        </p>
        <h1 className="font-display text-2xl font-semibold text-slate-900">Categories</h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Track monthly caps per category. Deleting moves entries to Uncategorized.
        </p>
      </div>
      <CategoryEditor categories={items} symbol={sym} />
    </main>
  );
}
