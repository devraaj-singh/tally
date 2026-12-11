"use server";

import { revalidatePath } from "next/cache";
import { getUserId } from "../../../lib/current-user.ts";
import { shareReceiptToGroup, type ShareReceiptInput } from "../../../lib/data/sharedReceipts.ts";

export async function shareReceiptAction(
  input: ShareReceiptInput,
): Promise<{ receiptId: string; groupId: string } | { error: string }> {
  const userId = await getUserId();
  if (!userId) return { error: "Not authorized" };

  try {
    const res = await shareReceiptToGroup(userId, input);
    if ("error" in res) return res;
    revalidatePath(`/groups/${input.groupId}`);
    revalidatePath("/groups");
    return { receiptId: res.receiptId, groupId: input.groupId };
  } catch {
    return { error: "Could not share receipt. Try again." };
  }
}
