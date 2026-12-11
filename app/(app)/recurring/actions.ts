"use server";

import { revalidatePath } from "next/cache";
import { getUserId } from "../../../lib/current-user.ts";
import { parseAmountToCents } from "../../../lib/money.ts";
import {
  createRecurring,
  deleteRecurring,
  logRecurringForMonth,
} from "../../../lib/data/recurring.ts";

export type RecurringState = { error?: string; ok?: string } | null;

const str = (v: FormDataEntryValue | null) => (typeof v === "string" ? v : "");

export async function addRecurringAction(
  _prev: RecurringState,
  formData: FormData,
): Promise<RecurringState> {
  const userId = await getUserId();
  if (!userId) return { error: "Not authorized" };

  const parsed = parseAmountToCents(str(formData.get("amount")));
  if ("error" in parsed) return { error: parsed.error };
  const dayOfMonth = Number(str(formData.get("dayOfMonth")) || "1");

  try {
    const res = await createRecurring(userId, {
      amountCents: parsed.cents,
      categoryName: str(formData.get("category")),
      note: str(formData.get("note")),
      dayOfMonth,
    });
    if ("error" in res) return { error: res.error };
  } catch {
    return { error: "Could not add recurring bill." };
  }
  revalidatePath("/recurring");
  return { ok: "Recurring bill added." };
}

export async function logRecurringAction(
  id: string,
  month: string,
): Promise<{ error?: string; ok?: true }> {
  const userId = await getUserId();
  if (!userId) return { error: "Not authorized" };
  try {
    const res = await logRecurringForMonth(userId, id, month);
    if ("error" in res) return res;
  } catch {
    return { error: "Could not log bill." };
  }
  revalidatePath("/recurring");
  revalidatePath("/");
  revalidatePath("/history");
  revalidatePath("/insights");
  return { ok: true };
}

export async function removeRecurringAction(id: string): Promise<{ error?: string; ok?: true }> {
  const userId = await getUserId();
  if (!userId) return { error: "Not authorized" };
  try {
    await deleteRecurring(userId, id);
  } catch {
    return { error: "Could not delete recurring bill." };
  }
  revalidatePath("/recurring");
  return { ok: true };
}
