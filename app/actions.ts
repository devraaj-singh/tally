"use server";

import { revalidatePath } from "next/cache";
import { getUserId } from "../lib/current-user.ts";
import { logTransaction } from "@/lib/data/logTransaction";
import { deleteTransaction } from "@/lib/data/transactions";

export type AddState = { error?: string; ok?: number } | null;

const str = (v: FormDataEntryValue | null) => (typeof v === "string" ? v : "");

export async function addTransaction(_prev: AddState, formData: FormData): Promise<AddState> {
  const userId = await getUserId();
  if (!userId) return { error: "Not authorized" };
  const result = await logTransaction(userId, {
    amount: str(formData.get("amount")),
    categoryName: str(formData.get("category")),
    note: str(formData.get("note")),
    date: str(formData.get("date")) || undefined,
  });
  if ("error" in result) return { error: result.error };
  revalidatePath("/");
  revalidatePath("/history");
  return { ok: Date.now() };
}

export async function removeTransaction(id: string): Promise<void> {
  const userId = await getUserId();
  if (!userId) return;
  await deleteTransaction(userId, id);
  revalidatePath("/");
  revalidatePath("/history");
}
