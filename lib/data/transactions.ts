import { and, desc, eq, gte, lt, sql } from "drizzle-orm";
import { getDb } from "../db/index.ts";
import { categories, transactions } from "../db/schema.ts";
import { monthRange } from "./month.ts";

export type TransactionInput = {
  amountCents: number;
  categoryId: string;
  date: string; // "YYYY-MM-DD"
  note?: string | null;
};

export type TransactionFilter = { month?: string; categoryId?: string };

function assertPositiveCents(amountCents: number) {
  if (!Number.isInteger(amountCents) || amountCents <= 0) {
    throw new Error("amountCents must be a positive integer");
  }
}

async function assertCategoryOwnedByUser(userId: string, categoryId: string) {
  const db = await getDb();
  const [row] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(and(eq(categories.id, categoryId), eq(categories.userId, userId)))
    .limit(1);
  if (!row) throw new Error("Category not found");
}

export async function listTransactions(userId: string, filter: TransactionFilter = {}) {
  const db = await getDb();
  const conditions = [eq(transactions.userId, userId)];
  if (filter.month !== undefined) {
    const { start, end } = monthRange(filter.month);
    conditions.push(gte(transactions.date, start), lt(transactions.date, end));
  }
  if (filter.categoryId !== undefined) {
    conditions.push(eq(transactions.categoryId, filter.categoryId));
  }
  return db
    .select()
    .from(transactions)
    .where(and(...conditions))
    .orderBy(desc(transactions.date), desc(transactions.createdAt));
}

export async function createTransaction(userId: string, data: TransactionInput) {
  assertPositiveCents(data.amountCents);
  await assertCategoryOwnedByUser(userId, data.categoryId);
  const db = await getDb();
  const [row] = await db
    .insert(transactions)
    .values({
      userId,
      amountCents: data.amountCents,
      categoryId: data.categoryId,
      date: data.date,
      note: data.note ?? null,
    })
    .returning();
  return row;
}

export async function updateTransaction(
  userId: string,
  id: string,
  data: Partial<TransactionInput>,
) {
  if (data.amountCents !== undefined) assertPositiveCents(data.amountCents);
  if (data.categoryId !== undefined) await assertCategoryOwnedByUser(userId, data.categoryId);
  const db = await getDb();
  const patch: Partial<typeof transactions.$inferInsert> = {};
  if (data.amountCents !== undefined) patch.amountCents = data.amountCents;
  if (data.categoryId !== undefined) patch.categoryId = data.categoryId;
  if (data.date !== undefined) patch.date = data.date;
  if (data.note !== undefined) patch.note = data.note;
  if (Object.keys(patch).length === 0) {
    const [row] = await db
      .select()
      .from(transactions)
      .where(and(eq(transactions.id, id), eq(transactions.userId, userId)));
    return row;
  }
  const [row] = await db
    .update(transactions)
    .set(patch)
    .where(and(eq(transactions.id, id), eq(transactions.userId, userId)))
    .returning();
  return row;
}

export async function deleteTransaction(userId: string, id: string): Promise<void> {
  const db = await getDb();
  await db
    .delete(transactions)
    .where(and(eq(transactions.id, id), eq(transactions.userId, userId)));
}

export async function monthlyTotalCents(userId: string, month: string): Promise<number> {
  const db = await getDb();
  const { start, end } = monthRange(month);
  const [row] = await db
    .select({ total: sql<string>`coalesce(sum(${transactions.amountCents}), 0)` })
    .from(transactions)
    .where(and(eq(transactions.userId, userId), gte(transactions.date, start), lt(transactions.date, end)));
  return Number(row.total);
}

export async function breakdownByCategory(userId: string, month: string): Promise<
  {
    categoryId: string;
    name: string;
    color: string | null;
    emoji: string | null;
    monthlyBudgetCents: number | null;
    totalCents: number;
  }[]
> {
  const db = await getDb();
  const { start, end } = monthRange(month);
  const rows = await db
    .select({
      categoryId: categories.id,
      name: categories.name,
      color: categories.color,
      emoji: categories.emoji,
      monthlyBudgetCents: categories.monthlyBudgetCents,
      total: sql<string>`coalesce(sum(${transactions.amountCents}), 0)`,
    })
    .from(transactions)
    .innerJoin(categories, eq(transactions.categoryId, categories.id))
    .where(
      and(
        eq(transactions.userId, userId),
        eq(categories.userId, userId),
        gte(transactions.date, start),
        lt(transactions.date, end),
      ),
    )
    .groupBy(
      categories.id,
      categories.name,
      categories.color,
      categories.emoji,
      categories.monthlyBudgetCents,
    )
    .orderBy(desc(sql`sum(${transactions.amountCents})`));

  return rows.map((r) => ({
    categoryId: r.categoryId,
    name: r.name,
    color: r.color,
    emoji: r.emoji,
    monthlyBudgetCents: r.monthlyBudgetCents,
    totalCents: Number(r.total),
  }));
}
