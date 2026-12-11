import RecurringView from "@/components/RecurringView";
import { getActiveMonth } from "@/lib/active-date";
import { requireUserId } from "@/lib/current-user";
import { listCategories } from "@/lib/data/categories";
import { listRecurring } from "@/lib/data/recurring";
import { getUserById } from "@/lib/data/users";

export const dynamic = "force-dynamic";

export default async function RecurringPage() {
  const userId = await requireUserId();
  const [month, items, cats, user] = await Promise.all([
    getActiveMonth(),
    listRecurring(userId),
    listCategories(userId),
    getUserById(userId),
  ]);

  return (
    <main className="mx-auto min-h-dvh max-w-md bg-gradient-to-b from-accent-50/60 to-white px-5 pb-24 pt-6">
      <h1 className="mb-1 font-display text-2xl font-semibold text-slate-900">Recurring bills</h1>
      <p className="mb-5 text-sm text-slate-500">
        Track monthly subscriptions and bills, and log them in one tap.
      </p>
      <RecurringView
        items={items}
        categories={cats.map((c) => c.name)}
        currentMonth={month}
        currency={user?.currency ?? "USD"}
      />
    </main>
  );
}
