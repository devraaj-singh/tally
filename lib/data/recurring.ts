import { and, asc, eq } from "drizzle-orm";
import { getDb } from "../db/index.ts";
import { categories, recurringTransactions } from "../db/schema.ts";
import { resolveCategoryByName } from "./categories.ts";
import { createTransaction } from "./transactions.ts";

export type RecurringItem = {
  id: string;
  amountCents: number;
  categoryId: string;
  categoryName: string;
  note: string | null;
  dayOfMonth: number;
  lastLoggedMonth: string | null;
  active: boolean;
};

export async function listRecurring(userId: string): Promise<RecurringItem[]> {
  const db = await getDb();
  const rows = await db
    .select({
      id: recurringTransactions.id,
      amountCents: recurringTransactions.amountCents,
      categoryId: recurringTransactions.categoryId,
      categoryName: categories.name,
      note: recurringTransactions.note,
      dayOfMonth: recurringTransactions.dayOfMonth,
      lastLoggedMonth: recurringTransactions.lastLoggedMonth,
      active: recurringTransactions.active,
    })
    .from(recurringTransactions)
    .innerJoin(categories, eq(recurringTransactions.categoryId, categories.id))
    .where(and(eq(recurringTransactions.userId, userId), eq(recurringTransactions.active, true)))
    .orderBy(asc(recurringTransactions.dayOfMonth), asc(recurringTransactions.createdAt));
  return rows;
}

export async function createRecurring(
  userId: string,
  data: { amountCents: number; categoryName: string; note?: string | null; dayOfMonth: number },
): Promise<{ id: string } | { error: string }> {
  if (!Number.isInteger(data.amountCents) || data.amountCents <= 0) {
    return { error: "Amount must be greater than zero." };
  }
  if (!Number.isInteger(data.dayOfMonth) || data.dayOfMonth < 1 || data.dayOfMonth > 28) {
    return { error: "Day of month must be between 1 and 28." };
  }

  const cat = await resolveCategoryByName(userId, data.categoryName);
  if ("error" in cat) return cat;

  const db = await getDb();
  const [row] = await db
    .insert(recurringTransactions)
    .values({
      userId,
      amountCents: data.amountCents,
      categoryId: cat.id,
      note: data.note?.trim() || null,
      dayOfMonth: data.dayOfMonth,
    })
    .returning({ id: recurringTransactions.id });
  return { id: row.id };
}

export async function deleteRecurring(userId: string, id: string): Promise<void> {
  const db = await getDb();
  await db
    .delete(recurringTransactions)
    .where(and(eq(recurringTransactions.id, id), eq(recurringTransactions.userId, userId)));
}

export async function logRecurringForMonth(
  userId: string,
  id: string,
  month: string, // "YYYY-MM"
): Promise<{ ok: true } | { error: string }> {
  if (!/^\d{4}-\d{2}$/.test(month)) return { error: "Invalid month." };
  const db = await getDb();
  const [rec] = await db
    .select()
    .from(recurringTransactions)
    .where(and(eq(recurringTransactions.id, id), eq(recurringTransactions.userId, userId)))
    .limit(1);
  if (!rec) return { error: "Recurring bill not found." };
  if (rec.lastLoggedMonth === month) return { error: "Already logged for this month." };

  const day = String(Math.min(28, Math.max(1, rec.dayOfMonth))).padStart(2, "0");
  await createTransaction(userId, {
    amountCents: rec.amountCents,
    categoryId: rec.categoryId,
    date: `${month}-${day}`,
    note: rec.note ? `${rec.note} (recurring)` : "Recurring bill",
  });

  await db
    .update(recurringTransactions)
    .set({ lastLoggedMonth: month })
    .where(and(eq(recurringTransactions.id, id), eq(recurringTransactions.userId, userId)));
  return { ok: true };
}
