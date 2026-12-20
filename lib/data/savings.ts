import { and, asc, desc, eq, gte, isNull, lt, sql } from "drizzle-orm";
import { getDb } from "../db/index.ts";
import { savingsContributions, savingsGoals } from "../db/schema.ts";
import type { SavingsContribution, SavingsGoal } from "../db/schema.ts";
import { monthRange } from "./month.ts";

export type GoalInput = {
  name: string;
  targetCents: number;
  emoji?: string | null;
  color?: string | null;
};
export type GoalWithProgress = SavingsGoal & { savedCents: number; pct: number };
export type ContributionInput = {
  goalId: string;
  amountCents: number;
  date?: string;
  note?: string | null;
};

function assertPositiveCents(value: number, label: string): void {
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`${label} must be a positive integer (cents)`);
  }
}

function todayLocal(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Active (non-archived) goals with saved total and raw progress ratio. */
export async function listGoals(userId: string): Promise<GoalWithProgress[]> {
  const db = await getDb();
  const rows = await db
    .select({
      goal: savingsGoals,
      saved: sql<string>`coalesce(sum(${savingsContributions.amountCents}), 0)`,
    })
    .from(savingsGoals)
    .leftJoin(savingsContributions, eq(savingsContributions.goalId, savingsGoals.id))
    .where(and(eq(savingsGoals.userId, userId), isNull(savingsGoals.archivedAt)))
    .groupBy(savingsGoals.id)
    .orderBy(asc(savingsGoals.createdAt));
  return rows.map(({ goal, saved }) => {
    const savedCents = Number(saved);
    return { ...goal, savedCents, pct: goal.targetCents > 0 ? savedCents / goal.targetCents : 0 };
  });
}

export async function createGoal(userId: string, data: GoalInput): Promise<SavingsGoal> {
  assertPositiveCents(data.targetCents, "targetCents");
  const db = await getDb();
  const [row] = await db
    .insert(savingsGoals)
    .values({
      userId,
      name: data.name,
      targetCents: data.targetCents,
      emoji: data.emoji ?? null,
      color: data.color ?? null,
    })
    .returning();
  return row;
}

export async function updateGoal(
  userId: string,
  id: string,
  data: Partial<GoalInput>,
): Promise<SavingsGoal | undefined> {
  const patch: Partial<typeof savingsGoals.$inferInsert> = {};
  if (data.name !== undefined) patch.name = data.name;
  if (data.targetCents !== undefined) {
    assertPositiveCents(data.targetCents, "targetCents");
    patch.targetCents = data.targetCents;
  }
  if (data.emoji !== undefined) patch.emoji = data.emoji;
  if (data.color !== undefined) patch.color = data.color;
  const db = await getDb();
  if (Object.keys(patch).length === 0) {
    const [row] = await db
      .select()
      .from(savingsGoals)
      .where(and(eq(savingsGoals.id, id), eq(savingsGoals.userId, userId)));
    return row;
  }
  const [row] = await db
    .update(savingsGoals)
    .set(patch)
    .where(and(eq(savingsGoals.id, id), eq(savingsGoals.userId, userId)))
    .returning();
  return row;
}

export async function archiveGoal(userId: string, id: string): Promise<void> {
  const db = await getDb();
  await db
    .update(savingsGoals)
    .set({ archivedAt: new Date() })
    .where(
      and(eq(savingsGoals.id, id), eq(savingsGoals.userId, userId), isNull(savingsGoals.archivedAt)),
    );
}

export async function addContribution(
  userId: string,
  data: ContributionInput,
): Promise<SavingsContribution> {
  assertPositiveCents(data.amountCents, "amountCents");
  const db = await getDb();
  const [goal] = await db
    .select({ id: savingsGoals.id })
    .from(savingsGoals)
    .where(and(eq(savingsGoals.id, data.goalId), eq(savingsGoals.userId, userId)))
    .limit(1);
  if (!goal) throw new Error("Goal not found");
  const [row] = await db
    .insert(savingsContributions)
    .values({
      goalId: data.goalId,
      amountCents: data.amountCents,
      date: data.date ?? todayLocal(),
      note: data.note ?? null,
    })
    .returning();
  return row;
}

/** Newest first (by date, then creation time). Returns empty if goal is not owned by userId. */
export async function listContributions(
  userId: string,
  goalId: string,
): Promise<SavingsContribution[]> {
  const db = await getDb();
  const [goal] = await db
    .select({ id: savingsGoals.id })
    .from(savingsGoals)
    .where(and(eq(savingsGoals.id, goalId), eq(savingsGoals.userId, userId)))
    .limit(1);
  if (!goal) return [];
  return db
    .select()
    .from(savingsContributions)
    .where(eq(savingsContributions.goalId, goalId))
    .orderBy(desc(savingsContributions.date), desc(savingsContributions.createdAt));
}

/** Total cents contributed across all of a user's savings goals in `month` ("YYYY-MM"). */
export async function monthlySavingsCents(userId: string, month: string): Promise<number> {
  const db = await getDb();
  const { start, end } = monthRange(month);
  const [row] = await db
    .select({ total: sql<string>`coalesce(sum(${savingsContributions.amountCents}), 0)` })
    .from(savingsContributions)
    .innerJoin(savingsGoals, eq(savingsContributions.goalId, savingsGoals.id))
    .where(
      and(
        eq(savingsGoals.userId, userId),
        gte(savingsContributions.date, start),
        lt(savingsContributions.date, end),
      ),
    );
  return Number(row.total);
}
