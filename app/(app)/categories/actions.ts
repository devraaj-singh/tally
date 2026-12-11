"use server";

import { revalidatePath } from "next/cache";
import { getUserId } from "../../../lib/current-user.ts";
import { parseCategoryInput } from "@/lib/category-input";
import { parseAmountToCents } from "@/lib/money";
import {
  UNCATEGORIZED_NAME,
  createCategory,
  deleteCategory,
  ensureUncategorized,
  listCategories,
  updateCategory,
} from "@/lib/data/categories";

export type CategoryResult = { error?: string; ok?: true };

const str = (v: FormDataEntryValue | null) => (typeof v === "string" ? v : "");

function parseOptionalBudget(raw: string): { cents: number | null } | { error: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { cents: null };
  return parseAmountToCents(trimmed);
}

function refresh() {
  revalidatePath("/");
  revalidatePath("/categories");
  revalidatePath("/insights");
  revalidatePath("/history");
}

async function nameTaken(userId: string, name: string, exceptId?: string) {
  return (await listCategories(userId)).some(
    (c) => c.id !== exceptId && c.name.trim().toLowerCase() === name.toLowerCase(),
  );
}

export async function addCategory(formData: FormData): Promise<CategoryResult> {
  const userId = await getUserId();
  if (!userId) return { error: "Not authorized" };
  try {
    const parsed = parseCategoryInput({
      name: str(formData.get("name")),
      emoji: str(formData.get("emoji")),
      color: str(formData.get("color")),
    });
    if ("error" in parsed) return { error: parsed.error };
    const budget = parseOptionalBudget(str(formData.get("monthlyBudget")));
    if ("error" in budget) return { error: budget.error };
    await ensureUncategorized(userId);
    if (parsed.name.trim().toLowerCase() === UNCATEGORIZED_NAME.toLowerCase()) {
      return { error: "That category already exists" };
    }
    if (await nameTaken(userId, parsed.name)) return { error: "That category already exists" };
    await createCategory(userId, { ...parsed, monthlyBudgetCents: budget.cents });
  } catch {
    return { error: "Could not add category. Try again." };
  }
  refresh();
  return { ok: true };
}

export async function editCategory(formData: FormData): Promise<CategoryResult> {
  const userId = await getUserId();
  if (!userId) return { error: "Not authorized" };
  try {
    const id = str(formData.get("id"));
    if (!id) return { error: "Missing category" };
    const parsed = parseCategoryInput({
      name: str(formData.get("name")),
      emoji: str(formData.get("emoji")),
      color: str(formData.get("color")),
    });
    if ("error" in parsed) return { error: parsed.error };
    const budget = parseOptionalBudget(str(formData.get("monthlyBudget")));
    if ("error" in budget) return { error: budget.error };
    const current = (await listCategories(userId)).find((c) => c.id === id);
    if (!current) return { error: "Category not found" };
    if (current.name === UNCATEGORIZED_NAME && parsed.name !== UNCATEGORIZED_NAME) {
      return { error: "Uncategorized can't be renamed" };
    }
    if (await nameTaken(userId, parsed.name, id)) return { error: "That category already exists" };
    await updateCategory(userId, id, { ...parsed, monthlyBudgetCents: budget.cents });
  } catch {
    return { error: "Could not save changes. Try again." };
  }
  refresh();
  return { ok: true };
}

export async function removeCategory(id: string): Promise<CategoryResult> {
  const userId = await getUserId();
  if (!userId) return { error: "Not authorized" };
  try {
    if (!id) return { error: "Missing category" };
    const current = (await listCategories(userId)).find((c) => c.id === id);
    if (!current) return { error: "Category not found" };
    if (current.name === UNCATEGORIZED_NAME) return { error: "Uncategorized can't be deleted" };
    await deleteCategory(userId, id);
  } catch {
    return { error: "Could not delete category. Try again." };
  }
  refresh();
  return { ok: true };
}
