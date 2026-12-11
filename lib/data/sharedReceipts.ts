import { and, asc, desc, eq, inArray, isNull, ne } from "drizzle-orm";
import { getDb } from "../db/index.ts";
import {
  groupMembers,
  sharedReceiptItemAssignees,
  sharedReceiptItems,
  sharedReceipts,
  sharedReceiptShares,
  users,
} from "../db/schema.ts";
import { splitReceipt } from "../receipt.ts";
import { getGroupForMember } from "./groups.ts";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_IMAGE_DATA_URL_LEN = 350_000;

export type ShareReceiptInput = {
  groupId: string;
  title: string;
  receiptDate: string;
  taxCents: number;
  tipCents?: number;
  feeCents?: number;
  discountCents?: number;
  extraSplitMode?: "proportional" | "equal";
  imageDataUrl?: string | null;
  paidBy?: string;
  items: { name: string; amountCents: number; assigneeIds: string[] }[];
};

export type SharedReceiptDetail = {
  id: string;
  groupId: string;
  paidBy: string;
  paidByName: string;
  title: string;
  taxCents: number;
  tipCents: number;
  feeCents: number;
  discountCents: number;
  totalCents: number;
  receiptDate: string;
  imageDataUrl: string | null;
  createdAt: Date;
  items: {
    id: string;
    name: string;
    amountCents: number;
    assigneeIds: string[];
  }[];
  shares: {
    userId: string;
    username: string;
    displayName: string | null;
    avatarEmoji: string | null;
    paymentHandle: string | null;
    subtotalCents: number;
    taxCents: number;
    totalCents: number;
    settledAt: Date | null;
  }[];
};

export async function shareReceiptToGroup(
  actorUserId: string,
  input: ShareReceiptInput,
): Promise<{ receiptId: string } | { error: string }> {
  const group = await getGroupForMember(actorUserId, input.groupId);
  if (!group) return { error: "Group not found." };

  const title = input.title.trim();
  if (!title) return { error: "Enter a receipt title." };
  if (title.length > 80) return { error: "Title must be 80 characters or fewer." };

  const receiptDate = input.receiptDate.trim();
  if (!DAY_RE.test(receiptDate) || Number.isNaN(Date.parse(`${receiptDate}T00:00:00Z`))) {
    return { error: "Pick a valid receipt date." };
  }

  const paidBy = input.paidBy ?? actorUserId;
  const memberIds = new Set(group.members.map((m) => m.userId));
  if (!memberIds.has(paidBy)) return { error: "Payer must be a member of the group." };

  const tipCents = input.tipCents ?? 0;
  const feeCents = input.feeCents ?? 0;
  const discountCents = input.discountCents ?? 0;

  if (!Number.isSafeInteger(input.taxCents) || input.taxCents < 0) {
    return { error: "Tax must be zero or a positive amount." };
  }
  if (!Number.isSafeInteger(tipCents) || tipCents < 0) {
    return { error: "Tip must be zero or a positive amount." };
  }
  if (!Number.isSafeInteger(feeCents) || feeCents < 0) {
    return { error: "Fees must be zero or a positive amount." };
  }
  if (!Number.isSafeInteger(discountCents) || discountCents < 0) {
    return { error: "Discount must be zero or a positive amount." };
  }
  if (input.items.length === 0) return { error: "Add at least one item." };

  let imageDataUrl: string | null = null;
  if (input.imageDataUrl) {
    if (
      !input.imageDataUrl.startsWith("data:image/") ||
      input.imageDataUrl.length > MAX_IMAGE_DATA_URL_LEN
    ) {
      return { error: "Receipt image is too large or invalid." };
    }
    imageDataUrl = input.imageDataUrl;
  }

  const cleanedItems = [];
  for (const item of input.items) {
    const name = item.name.trim();
    if (!name) return { error: "Every item needs a name." };
    if (!Number.isSafeInteger(item.amountCents) || item.amountCents <= 0) {
      return { error: "Every item needs a positive price." };
    }
    const assignees = [...new Set(item.assigneeIds)];
    if (assignees.length === 0) return { error: "Assign every item to at least one person." };
    if (assignees.some((id) => !memberIds.has(id))) {
      return { error: "Every assignee must be a member of the group." };
    }
    cleanedItems.push({ name, cents: item.amountCents, people: assignees });
  }

  let sharesMap: ReturnType<typeof splitReceipt>;
  try {
    sharesMap = splitReceipt(cleanedItems, input.taxCents, {
      tipCents,
      feeCents,
      discountCents,
      extraSplitMode: input.extraSplitMode ?? "proportional",
    });
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Could not split receipt." };
  }

  const totalCents =
    cleanedItems.reduce((sum, item) => sum + item.cents, 0) +
    input.taxCents +
    tipCents +
    feeCents -
    discountCents;

  const db = await getDb();
  const [receipt] = await db
    .insert(sharedReceipts)
    .values({
      groupId: input.groupId,
      paidBy,
      title,
      taxCents: input.taxCents,
      tipCents,
      feeCents,
      discountCents,
      totalCents,
      receiptDate,
      imageDataUrl,
    })
    .returning({ id: sharedReceipts.id });

  const insertedItems = await db
    .insert(sharedReceiptItems)
    .values(
      cleanedItems.map((item, idx) => ({
        receiptId: receipt.id,
        name: item.name,
        amountCents: item.cents,
        sortOrder: idx,
      })),
    )
    .returning({ id: sharedReceiptItems.id, sortOrder: sharedReceiptItems.sortOrder });

  const itemIdByOrder = new Map(insertedItems.map((row) => [row.sortOrder, row.id]));
  const assigneeRows: { itemId: string; userId: string }[] = [];
  cleanedItems.forEach((item, idx) => {
    const itemId = itemIdByOrder.get(idx);
    if (!itemId) return;
    for (const userId of item.people) {
      assigneeRows.push({ itemId, userId });
    }
  });
  if (assigneeRows.length > 0) {
    await db.insert(sharedReceiptItemAssignees).values(assigneeRows).onConflictDoNothing();
  }

  const now = new Date();
  const shareRows = [...sharesMap.entries()].map(([userId, share]) => ({
    receiptId: receipt.id,
    userId,
    subtotalCents: share.subtotal,
    taxCents: share.tax,
    totalCents: share.total,
    // The payer's own share is automatically settled.
    settledAt: userId === paidBy ? now : null,
  }));
  await db.insert(sharedReceiptShares).values(shareRows);

  return { receiptId: receipt.id };
}

export async function listGroupReceipts(
  userId: string,
  groupId: string,
): Promise<SharedReceiptDetail[]> {
  const group = await getGroupForMember(userId, groupId);
  if (!group) return [];

  const db = await getDb();
  const receipts = await db
    .select()
    .from(sharedReceipts)
    .where(eq(sharedReceipts.groupId, groupId))
    .orderBy(desc(sharedReceipts.receiptDate), desc(sharedReceipts.createdAt));

  if (receipts.length === 0) return [];

  const receiptIds = receipts.map((r) => r.id);
  const [itemRows, shareRows] = await Promise.all([
    db
      .select()
      .from(sharedReceiptItems)
      .where(inArray(sharedReceiptItems.receiptId, receiptIds))
      .orderBy(asc(sharedReceiptItems.sortOrder)),
    db
      .select({
        receiptId: sharedReceiptShares.receiptId,
        userId: users.id,
        username: users.username,
        displayName: users.displayName,
        avatarEmoji: users.avatarEmoji,
        paymentHandle: users.paymentHandle,
        subtotalCents: sharedReceiptShares.subtotalCents,
        taxCents: sharedReceiptShares.taxCents,
        totalCents: sharedReceiptShares.totalCents,
        settledAt: sharedReceiptShares.settledAt,
      })
      .from(sharedReceiptShares)
      .innerJoin(users, eq(sharedReceiptShares.userId, users.id))
      .where(inArray(sharedReceiptShares.receiptId, receiptIds))
      .orderBy(asc(users.username)),
  ]);

  const itemIds = itemRows.map((i) => i.id);
  const assigneeRows =
    itemIds.length > 0
      ? await db
          .select()
          .from(sharedReceiptItemAssignees)
          .where(inArray(sharedReceiptItemAssignees.itemId, itemIds))
      : [];

  const assigneesByItem = new Map<string, string[]>();
  for (const a of assigneeRows) {
    const list = assigneesByItem.get(a.itemId) ?? [];
    list.push(a.userId);
    assigneesByItem.set(a.itemId, list);
  }

  const itemsByReceipt = new Map<string, SharedReceiptDetail["items"]>();
  for (const item of itemRows) {
    const list = itemsByReceipt.get(item.receiptId) ?? [];
    list.push({
      id: item.id,
      name: item.name,
      amountCents: item.amountCents,
      assigneeIds: assigneesByItem.get(item.id) ?? [],
    });
    itemsByReceipt.set(item.receiptId, list);
  }

  const sharesByReceipt = new Map<string, SharedReceiptDetail["shares"]>();
  for (const s of shareRows) {
    const list = sharesByReceipt.get(s.receiptId) ?? [];
    list.push({
      userId: s.userId,
      username: s.username,
      displayName: s.displayName,
      avatarEmoji: s.avatarEmoji,
      paymentHandle: s.paymentHandle,
      subtotalCents: s.subtotalCents,
      taxCents: s.taxCents,
      totalCents: s.totalCents,
      settledAt: s.settledAt,
    });
    sharesByReceipt.set(s.receiptId, list);
  }

  const memberName = new Map(
    group.members.map((m) => [m.userId, m.displayName || m.username]),
  );

  return receipts.map((r) => ({
    id: r.id,
    groupId: r.groupId,
    paidBy: r.paidBy,
    paidByName: memberName.get(r.paidBy) ?? "Member",
    title: r.title,
    taxCents: r.taxCents,
    tipCents: r.tipCents,
    feeCents: r.feeCents,
    discountCents: r.discountCents,
    totalCents: r.totalCents,
    receiptDate: r.receiptDate,
    imageDataUrl: r.imageDataUrl,
    createdAt: r.createdAt,
    items: itemsByReceipt.get(r.id) ?? [],
    shares: sharesByReceipt.get(r.id) ?? [],
  }));
}

/** Summarizes unsettled group receipt balances for the current user across all their groups. */
export async function getUserOwedSummary(userId: string): Promise<{
  youOweCents: number;
  owedToYouCents: number;
  unsettledCount: number;
}> {
  if (!UUID_RE.test(userId)) {
    return { youOweCents: 0, owedToYouCents: 0, unsettledCount: 0 };
  }
  const db = await getDb();
  const memberships = await db
    .select({ groupId: groupMembers.groupId })
    .from(groupMembers)
    .where(eq(groupMembers.userId, userId));
  if (memberships.length === 0) {
    return { youOweCents: 0, owedToYouCents: 0, unsettledCount: 0 };
  }

  const groupIds = memberships.map((m) => m.groupId);
  const rows = await db
    .select({
      paidBy: sharedReceipts.paidBy,
      shareUserId: sharedReceiptShares.userId,
      totalCents: sharedReceiptShares.totalCents,
    })
    .from(sharedReceiptShares)
    .innerJoin(sharedReceipts, eq(sharedReceiptShares.receiptId, sharedReceipts.id))
    .where(
      and(
        inArray(sharedReceipts.groupId, groupIds),
        isNull(sharedReceiptShares.settledAt),
        ne(sharedReceiptShares.userId, sharedReceipts.paidBy),
      ),
    );

  let youOweCents = 0;
  let owedToYouCents = 0;
  let unsettledCount = 0;

  for (const r of rows) {
    if (r.shareUserId === userId) {
      youOweCents += r.totalCents;
      unsettledCount++;
    } else if (r.paidBy === userId) {
      owedToYouCents += r.totalCents;
      unsettledCount++;
    }
  }

  return { youOweCents, owedToYouCents, unsettledCount };
}

export async function toggleShareSettled(
  actorUserId: string,
  receiptId: string,
  targetUserId: string,
): Promise<{ settled: boolean } | { error: string }> {
  if (!UUID_RE.test(receiptId) || !UUID_RE.test(targetUserId)) {
    return { error: "Invalid receipt or user." };
  }
  const db = await getDb();
  const [receipt] = await db
    .select()
    .from(sharedReceipts)
    .where(eq(sharedReceipts.id, receiptId))
    .limit(1);
  if (!receipt) return { error: "Receipt not found." };

  const group = await getGroupForMember(actorUserId, receipt.groupId);
  if (!group) return { error: "Receipt not found." };

  if (actorUserId !== receipt.paidBy && actorUserId !== targetUserId) {
    return { error: "Only the payer or the person owing can update settlement status." };
  }

  const [share] = await db
    .select()
    .from(sharedReceiptShares)
    .where(
      and(
        eq(sharedReceiptShares.receiptId, receiptId),
        eq(sharedReceiptShares.userId, targetUserId),
      ),
    )
    .limit(1);
  if (!share) return { error: "Share not found." };

  const nextSettledAt = share.settledAt ? null : new Date();
  await db
    .update(sharedReceiptShares)
    .set({ settledAt: nextSettledAt })
    .where(
      and(
        eq(sharedReceiptShares.receiptId, receiptId),
        eq(sharedReceiptShares.userId, targetUserId),
      ),
    );
  return { settled: nextSettledAt !== null };
}

export async function deleteSharedReceipt(
  actorUserId: string,
  receiptId: string,
): Promise<{ ok: true } | { error: string }> {
  if (!UUID_RE.test(receiptId)) return { error: "Receipt not found." };
  const db = await getDb();
  const [receipt] = await db
    .select()
    .from(sharedReceipts)
    .where(eq(sharedReceipts.id, receiptId))
    .limit(1);
  if (!receipt) return { error: "Receipt not found." };

  const group = await getGroupForMember(actorUserId, receipt.groupId);
  if (!group) return { error: "Receipt not found." };

  if (receipt.paidBy !== actorUserId && group.createdBy !== actorUserId) {
    return { error: "Only the payer or group owner can delete this receipt." };
  }

  await db.delete(sharedReceipts).where(eq(sharedReceipts.id, receiptId));
  return { ok: true };
}
