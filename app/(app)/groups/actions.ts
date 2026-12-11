"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getUserId } from "../../../lib/current-user.ts";
import {
  addGroupMemberByUsername,
  createGroup,
  deleteGroup,
  joinGroupByCode,
  regenerateJoinCode,
  removeGroupMember,
} from "../../../lib/data/groups.ts";
import {
  deleteSharedReceipt,
  toggleShareSettled,
} from "../../../lib/data/sharedReceipts.ts";
import { logTransaction } from "../../../lib/data/logTransaction.ts";
import { formatCents } from "../../../lib/money.ts";

export type GroupActionState = { error?: string; ok?: string } | null;

const str = (v: FormDataEntryValue | null) => (typeof v === "string" ? v : "");

export async function createGroupAction(
  _prev: GroupActionState,
  formData: FormData,
): Promise<GroupActionState> {
  const userId = await getUserId();
  if (!userId) return { error: "Not authorized" };

  let createdId: string;
  try {
    const res = await createGroup(userId, {
      name: str(formData.get("name")),
      description: str(formData.get("description")),
    });
    if ("error" in res) return { error: res.error };
    createdId = res.group.id;
  } catch {
    return { error: "Could not create group. Try again." };
  }
  revalidatePath("/groups");
  redirect(`/groups/${createdId}`);
}

export async function joinGroupByCodeAction(
  _prev: GroupActionState,
  formData: FormData,
): Promise<GroupActionState> {
  const userId = await getUserId();
  if (!userId) return { error: "Not authorized" };

  let joinedGroupId: string;
  try {
    const res = await joinGroupByCode(userId, str(formData.get("joinCode")));
    if ("error" in res) return { error: res.error };
    joinedGroupId = res.groupId;
  } catch {
    return { error: "Could not join group. Try again." };
  }
  revalidatePath("/groups");
  revalidatePath(`/groups/${joinedGroupId}`);
  revalidatePath("/receipt");
  redirect(`/groups/${joinedGroupId}`);
}

export async function regenerateJoinCodeAction(
  groupId: string,
): Promise<{ joinCode?: string; error?: string }> {
  const userId = await getUserId();
  if (!userId) return { error: "Not authorized" };

  try {
    const res = await regenerateJoinCode(userId, groupId);
    if ("error" in res) return res;
    revalidatePath(`/groups/${groupId}`);
    revalidatePath("/groups");
    return { joinCode: res.joinCode };
  } catch {
    return { error: "Could not regenerate code." };
  }
}

export async function addMemberAction(
  _prev: GroupActionState,
  formData: FormData,
): Promise<GroupActionState> {
  const userId = await getUserId();
  if (!userId) return { error: "Not authorized" };

  const groupId = str(formData.get("groupId"));
  const username = str(formData.get("username"));
  try {
    const res = await addGroupMemberByUsername(userId, groupId, username);
    if ("error" in res) return { error: res.error };
  } catch {
    return { error: "Could not add member. Try again." };
  }
  revalidatePath(`/groups/${groupId}`);
  revalidatePath("/groups");
  revalidatePath("/receipt");
  return { ok: `Added @${username.trim().toLowerCase()}.` };
}

export async function removeMemberAction(
  groupId: string,
  targetUserId: string,
): Promise<{ error?: string; ok?: true }> {
  const userId = await getUserId();
  if (!userId) return { error: "Not authorized" };

  try {
    const res = await removeGroupMember(userId, groupId, targetUserId);
    if ("error" in res) return { error: res.error };
  } catch {
    return { error: "Could not update members." };
  }
  revalidatePath(`/groups/${groupId}`);
  revalidatePath("/groups");
  revalidatePath("/receipt");
  if (userId === targetUserId) redirect("/groups");
  return { ok: true };
}

export async function deleteGroupAction(groupId: string): Promise<{ error?: string }> {
  const userId = await getUserId();
  if (!userId) return { error: "Not authorized" };

  try {
    const res = await deleteGroup(userId, groupId);
    if ("error" in res) return { error: res.error };
  } catch {
    return { error: "Could not delete group." };
  }
  revalidatePath("/groups");
  revalidatePath("/receipt");
  redirect("/groups");
}

export async function toggleReceiptSettledAction(
  groupId: string,
  receiptId: string,
  targetUserId: string,
): Promise<{ error?: string; settled?: boolean }> {
  const userId = await getUserId();
  if (!userId) return { error: "Not authorized" };

  try {
    const res = await toggleShareSettled(userId, receiptId, targetUserId);
    if ("error" in res) return { error: res.error };
    revalidatePath(`/groups/${groupId}`);
    return { settled: res.settled };
  } catch {
    return { error: "Could not update settlement status." };
  }
}

export async function deleteSharedReceiptAction(
  groupId: string,
  receiptId: string,
): Promise<{ error?: string; ok?: true }> {
  const userId = await getUserId();
  if (!userId) return { error: "Not authorized" };

  try {
    const res = await deleteSharedReceipt(userId, receiptId);
    if ("error" in res) return { error: res.error };
  } catch {
    return { error: "Could not delete receipt." };
  }
  revalidatePath(`/groups/${groupId}`);
  return { ok: true };
}

export async function logReceiptShareAction(data: {
  amountCents: number;
  title: string;
  date: string;
}): Promise<{ error?: string; ok?: true }> {
  const userId = await getUserId();
  if (!userId) return { error: "Not authorized" };

  const res = await logTransaction(userId, {
    amount: formatCents(data.amountCents),
    categoryName: "Shared",
    note: data.title,
    date: data.date,
  });
  if ("error" in res) return { error: res.error };
  revalidatePath("/");
  revalidatePath("/history");
  revalidatePath("/insights");
  return { ok: true };
}
