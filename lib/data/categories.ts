import { and, asc, eq } from "drizzle-orm";
import { getDb } from "../db/index.ts";
import { categories, transactions } from "../db/schema.ts";

export const UNCATEGORIZED_NAME = "Uncategorized";

export type CategoryInput = {
  name: string;
  color?: string | null;
  emoji?: string | null;
  monthlyBudgetCents?: number | null;
};

export async function listCategories(userId: string) {
  const db = await getDb();
  return db
    .select()
    .from(categories)
    .where(eq(categories.userId, userId))
    .orderBy(asc(categories.name));
}

export async function createCategory(userId: string, data: CategoryInput) {
  const db = await getDb();
  const [row] = await db
    .insert(categories)
    .values({
      userId,
      name: data.name,
      color: data.color ?? null,
      emoji: data.emoji ?? null,
      monthlyBudgetCents: data.monthlyBudgetCents ?? null,
    })
    .returning();
  return row;
}

export async function updateCategory(userId: string, id: string, data: Partial<CategoryInput>) {
  const db = await getDb();
  const patch: Partial<typeof categories.$inferInsert> = {};
  if (data.name !== undefined) patch.name = data.name;
  if (data.color !== undefined) patch.color = data.color;
  if (data.emoji !== undefined) patch.emoji = data.emoji;
  if (data.monthlyBudgetCents !== undefined) patch.monthlyBudgetCents = data.monthlyBudgetCents;
  if (Object.keys(patch).length === 0) {
    const [row] = await db
      .select()
      .from(categories)
      .where(and(eq(categories.id, id), eq(categories.userId, userId)));
    return row;
  }
  const [row] = await db
    .update(categories)
    .set(patch)
    .where(and(eq(categories.id, id), eq(categories.userId, userId)))
    .returning();
  return row;
}

/** Returns the id of the user's "Uncategorized" category, creating it if missing. */
export async function ensureUncategorized(userId: string): Promise<string> {
  const db = await getDb();
  const [existing] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(and(eq(categories.userId, userId), eq(categories.name, UNCATEGORIZED_NAME)))
    .limit(1);
  if (existing) return existing.id;

  const [created] = await db
    .insert(categories)
    .values({ userId, name: UNCATEGORIZED_NAME, color: "#94a3b8", emoji: "📦" })
    .onConflictDoNothing()
    .returning({ id: categories.id });
  if (created) return created.id;

  const [raced] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(and(eq(categories.userId, userId), eq(categories.name, UNCATEGORIZED_NAME)))
    .limit(1);
  return raced.id;
}

/**
 * Deletes a user's category, first moving its transactions to that user's "Uncategorized"
 * so no transaction is ever lost.
 */
export async function deleteCategory(userId: string, id: string): Promise<void> {
  const uncategorizedId = await ensureUncategorized(userId);
  if (id === uncategorizedId) throw new Error("Cannot delete the Uncategorized category");

  const db = await getDb();
  await db
    .update(transactions)
    .set({ categoryId: uncategorizedId })
    .where(and(eq(transactions.categoryId, id), eq(transactions.userId, userId)));
  await db
    .delete(categories)
    .where(and(eq(categories.id, id), eq(categories.userId, userId)));
}

/**
 * Resolve a user-typed tag to a category owned by userId: trim + case-insensitive match
 * against their existing categories, else create it.
 */
export async function resolveCategoryByName(
  userId: string,
  name: string,
): Promise<{ id: string } | { error: string }> {
  const trimmed = name.trim();
  if (trimmed === "") return { error: "Pick or type a category" };
  const existing = (await listCategories(userId)).find(
    (c) => c.name.trim().toLowerCase() === trimmed.toLowerCase(),
  );
  const category = existing ?? (await createCategory(userId, { name: trimmed }));
  return { id: category.id };
}
