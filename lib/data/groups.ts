import { randomInt } from "node:crypto";
import { and, asc, desc, eq, inArray, ne, or } from "drizzle-orm";
import { getDb } from "../db/index.ts";
import { groupMembers, groups, users } from "../db/schema.ts";
import { DEMO_USER_ID } from "../constants.ts";
import { normalizeUsername } from "./users.ts";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const JOIN_CODE_RE = /^\d{5}$/;

function generateJoinCode(): string {
  return String(randomInt(10000, 100000));
}

export type GroupMemberProfile = {
  userId: string;
  username: string;
  displayName: string | null;
  avatarEmoji: string | null;
  paymentHandle: string | null;
  role: string;
  joinedAt: Date;
};

export type GroupSummary = {
  id: string;
  name: string;
  description: string | null;
  joinCode: string;
  createdBy: string;
  createdAt: Date;
  members: GroupMemberProfile[];
};

export async function createGroup(
  userId: string,
  data: { name: string; description?: string | null },
): Promise<{ group: GroupSummary } | { error: string }> {
  const name = data.name.trim();
  if (!name) return { error: "Enter a group name." };
  if (name.length > 60) return { error: "Group name must be 60 characters or fewer." };
  const description = data.description?.trim() || null;
  if (description && description.length > 200) {
    return { error: "Description must be 200 characters or fewer." };
  }

  const db = await getDb();
  let group: typeof groups.$inferSelect | undefined;
  for (let attempt = 0; attempt < 10; attempt++) {
    const joinCode = generateJoinCode();
    const [inserted] = await db
      .insert(groups)
      .values({ name, description, joinCode, createdBy: userId })
      .onConflictDoNothing({ target: groups.joinCode })
      .returning();
    if (inserted) {
      group = inserted;
      break;
    }
  }
  if (!group) return { error: "Could not generate a unique group code. Try again." };

  await db
    .insert(groupMembers)
    .values({ groupId: group.id, userId, role: "owner" })
    .onConflictDoNothing();

  const full = await getGroupForMember(userId, group.id);
  if (!full) return { error: "Could not create group." };
  return { group: full };
}

export async function listUserGroups(userId: string): Promise<GroupSummary[]> {
  if (!UUID_RE.test(userId)) return [];
  const db = await getDb();
  const memberships = await db
    .select({ groupId: groupMembers.groupId })
    .from(groupMembers)
    .where(eq(groupMembers.userId, userId));
  if (memberships.length === 0) return [];

  const groupIds = memberships.map((m) => m.groupId);
  const [groupRows, memberRows] = await Promise.all([
    db
      .select()
      .from(groups)
      .where(inArray(groups.id, groupIds))
      .orderBy(desc(groups.createdAt)),
    db
      .select({
        groupId: groupMembers.groupId,
        userId: users.id,
        username: users.username,
        displayName: users.displayName,
        avatarEmoji: users.avatarEmoji,
        paymentHandle: users.paymentHandle,
        role: groupMembers.role,
        joinedAt: groupMembers.joinedAt,
      })
      .from(groupMembers)
      .innerJoin(users, eq(groupMembers.userId, users.id))
      .where(inArray(groupMembers.groupId, groupIds))
      .orderBy(asc(groupMembers.joinedAt), asc(users.username)),
  ]);

  const byGroup = new Map<string, GroupMemberProfile[]>();
  for (const m of memberRows) {
    const list = byGroup.get(m.groupId) ?? [];
    list.push({
      userId: m.userId,
      username: m.username,
      displayName: m.displayName,
      avatarEmoji: m.avatarEmoji,
      paymentHandle: m.paymentHandle,
      role: m.role,
      joinedAt: m.joinedAt,
    });
    byGroup.set(m.groupId, list);
  }

  return groupRows.map((g) => ({
    ...g,
    joinCode: g.joinCode ?? "",
    members: byGroup.get(g.id) ?? [],
  }));
}

export async function getGroupForMember(
  userId: string,
  groupId: string,
): Promise<GroupSummary | undefined> {
  if (!UUID_RE.test(userId) || !UUID_RE.test(groupId)) return undefined;
  const db = await getDb();
  const [membership] = await db
    .select({ groupId: groupMembers.groupId })
    .from(groupMembers)
    .where(and(eq(groupMembers.groupId, groupId), eq(groupMembers.userId, userId)))
    .limit(1);
  if (!membership) return undefined;

  const [[group], memberRows] = await Promise.all([
    db.select().from(groups).where(eq(groups.id, groupId)).limit(1),
    db
      .select({
        userId: users.id,
        username: users.username,
        displayName: users.displayName,
        avatarEmoji: users.avatarEmoji,
        paymentHandle: users.paymentHandle,
        role: groupMembers.role,
        joinedAt: groupMembers.joinedAt,
      })
      .from(groupMembers)
      .innerJoin(users, eq(groupMembers.userId, users.id))
      .where(eq(groupMembers.groupId, groupId))
      .orderBy(asc(groupMembers.joinedAt), asc(users.username)),
  ]);
  if (!group) return undefined;

  return { ...group, joinCode: group.joinCode ?? "", members: memberRows };
}

export async function joinGroupByCode(
  userId: string,
  rawCode: string,
): Promise<{ groupId: string; alreadyMember: boolean } | { error: string }> {
  if (!UUID_RE.test(userId)) return { error: "Not authorized." };
  const code = rawCode.trim().replace(/\s+/g, "");
  if (!JOIN_CODE_RE.test(code)) {
    return { error: "Enter a valid 5-digit group code." };
  }

  const db = await getDb();
  const [group] = await db
    .select({ id: groups.id })
    .from(groups)
    .where(eq(groups.joinCode, code))
    .limit(1);
  if (!group) return { error: "No group found with that 5-digit code." };

  const [existing] = await db
    .select({ groupId: groupMembers.groupId })
    .from(groupMembers)
    .where(and(eq(groupMembers.groupId, group.id), eq(groupMembers.userId, userId)))
    .limit(1);
  if (existing) return { groupId: group.id, alreadyMember: true };

  await db
    .insert(groupMembers)
    .values({ groupId: group.id, userId, role: "member" })
    .onConflictDoNothing();
  return { groupId: group.id, alreadyMember: false };
}

export async function regenerateJoinCode(
  actorUserId: string,
  groupId: string,
): Promise<{ joinCode: string } | { error: string }> {
  const group = await getGroupForMember(actorUserId, groupId);
  if (!group) return { error: "Group not found." };
  if (group.createdBy !== actorUserId) {
    return { error: "Only the group owner can regenerate the join code." };
  }

  const db = await getDb();
  for (let attempt = 0; attempt < 10; attempt++) {
    const nextCode = generateJoinCode();
    if (nextCode === group.joinCode) continue;
    const [conflict] = await db
      .select({ id: groups.id })
      .from(groups)
      .where(eq(groups.joinCode, nextCode))
      .limit(1);
    if (conflict) continue;

    await db
      .update(groups)
      .set({ joinCode: nextCode })
      .where(and(eq(groups.id, groupId), eq(groups.createdBy, actorUserId)));
    return { joinCode: nextCode };
  }
  return { error: "Could not generate a new code. Try again." };
}

export async function addGroupMemberByUsername(
  actorUserId: string,
  groupId: string,
  identifier: string,
): Promise<{ ok: true } | { error: string }> {
  const group = await getGroupForMember(actorUserId, groupId);
  if (!group) return { error: "Group not found." };

  const normalized = normalizeUsername(identifier);
  if (!normalized) return { error: "Enter an email or username." };

  const db = await getDb();
  const [target] = await db
    .select({ id: users.id })
    .from(users)
    .where(
      and(
        or(eq(users.email, normalized), eq(users.username, normalized)),
        ne(users.id, DEMO_USER_ID),
      ),
    )
    .limit(1);
  if (!target) return { error: `No user found for "${normalized}".` };

  if (group.members.some((m) => m.userId === target.id)) {
    return { error: "That user is already in the group." };
  }

  await db
    .insert(groupMembers)
    .values({ groupId, userId: target.id, role: "member" })
    .onConflictDoNothing();
  return { ok: true };
}

export async function removeGroupMember(
  actorUserId: string,
  groupId: string,
  targetUserId: string,
): Promise<{ ok: true } | { error: string }> {
  const group = await getGroupForMember(actorUserId, groupId);
  if (!group) return { error: "Group not found." };

  const actor = group.members.find((m) => m.userId === actorUserId);
  const target = group.members.find((m) => m.userId === targetUserId);
  if (!target) return { error: "Member not found." };

  const isOwner = actor?.role === "owner" || group.createdBy === actorUserId;
  if (actorUserId !== targetUserId && !isOwner) {
    return { error: "Only the group owner can remove other members." };
  }
  if (target.userId === group.createdBy) {
    return { error: "The group owner cannot leave. Delete the group instead." };
  }

  const db = await getDb();
  await db
    .delete(groupMembers)
    .where(and(eq(groupMembers.groupId, groupId), eq(groupMembers.userId, targetUserId)));
  return { ok: true };
}

export async function deleteGroup(
  actorUserId: string,
  groupId: string,
): Promise<{ ok: true } | { error: string }> {
  const group = await getGroupForMember(actorUserId, groupId);
  if (!group) return { error: "Group not found." };
  if (group.createdBy !== actorUserId) {
    return { error: "Only the group owner can delete this group." };
  }

  const db = await getDb();
  await db
    .delete(groups)
    .where(and(eq(groups.id, groupId), eq(groups.createdBy, actorUserId)));
  return { ok: true };
}
