import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { installTestDb } from "./testdb.ts";

const { db, client } = await installTestDb();
const { users } = await import("../db/schema.ts");
const { updateProfile } = await import("./users.ts");
const {
  createGroup,
  listUserGroups,
  getGroupForMember,
  addGroupMemberByUsername,
  joinGroupByCode,
  regenerateJoinCode,
  removeGroupMember,
} = await import("./groups.ts");
const {
  shareReceiptToGroup,
  listGroupReceipts,
  toggleShareSettled,
  deleteSharedReceipt,
} = await import("./sharedReceipts.ts");

let alice: string;
let bob: string;
let charlie: string;

before(async () => {
  const [a] = await db.insert(users).values({ username: "alice", passwordHash: "!" }).returning();
  const [b] = await db.insert(users).values({ username: "bob", passwordHash: "!" }).returning();
  const [c] = await db.insert(users).values({ username: "charlie", passwordHash: "!" }).returning();
  alice = a.id;
  bob = b.id;
  charlie = c.id;
});
after(() => client.close());

test("user profile update persists display name, emoji, and payment handle", async () => {
  const res = await updateProfile(alice, {
    displayName: "Alice K.",
    avatarEmoji: "🦊",
    paymentHandle: "@alice-venmo",
  });
  assert.ok("user" in res);
  assert.equal(res.user.displayName, "Alice K.");
  assert.equal(res.user.avatarEmoji, "🦊");
  assert.equal(res.user.paymentHandle, "@alice-venmo");
});

test("groups isolate non-members and share exact-cent receipt splits with members", async () => {
  const created = await createGroup(alice, { name: "Weekend Trip", description: "Cabin food" });
  assert.ok("group" in created);
  const groupId = created.group.id;

  const addBob = await addGroupMemberByUsername(alice, groupId, "bob");
  assert.deepEqual(addBob, { ok: true });

  // Non-member Charlie cannot view group or add members
  assert.equal(await getGroupForMember(charlie, groupId), undefined);
  assert.equal((await listUserGroups(charlie)).length, 0);
  assert.ok("error" in (await addGroupMemberByUsername(charlie, groupId, "charlie")));

  // Share a receipt split between Alice and Bob with tax
  const shared = await shareReceiptToGroup(alice, {
    groupId,
    title: "Cafe Brunch",
    receiptDate: "2026-12-10",
    taxCents: 31,
    items: [
      { name: "Coffee", amountCents: 101, assigneeIds: [alice, bob] },
      { name: "Cake", amountCents: 200, assigneeIds: [bob] },
    ],
  });
  assert.ok("receiptId" in shared);

  // Non-member cannot assign or view receipts
  assert.equal((await listGroupReceipts(charlie, groupId)).length, 0);
  const badShare = await shareReceiptToGroup(alice, {
    groupId,
    title: "Bad",
    receiptDate: "2026-12-10",
    taxCents: 0,
    items: [{ name: "Item", amountCents: 100, assigneeIds: [charlie] }],
  });
  assert.ok("error" in badShare);

  // Bob sees the shared receipt and exact-cent split
  const bobReceipts = await listGroupReceipts(bob, groupId);
  assert.equal(bobReceipts.length, 1);
  const r = bobReceipts[0];
  assert.equal(r.totalCents, 332);
  const aliceShare = r.shares.find((s) => s.userId === alice)!;
  const bobShare = r.shares.find((s) => s.userId === bob)!;
  assert.equal(aliceShare.totalCents, 56);
  assert.ok(aliceShare.settledAt !== null, "payer share auto-settled");
  assert.equal(bobShare.totalCents, 276);
  assert.equal(bobShare.settledAt, null);

  // Bob marks his share settled
  const settled = await toggleShareSettled(bob, shared.receiptId, bob);
  assert.deepEqual(settled, { settled: true });

  // Bob can leave, and Alice can delete receipt
  const del = await deleteSharedReceipt(alice, shared.receiptId);
  assert.deepEqual(del, { ok: true });
  const left = await removeGroupMember(bob, groupId, bob);
  assert.deepEqual(left, { ok: true });
  assert.equal(await getGroupForMember(bob, groupId), undefined);
});

test("users can join a group via its 5-digit join code and owner can regenerate it", async () => {
  const created = await createGroup(alice, { name: "Roommates" });
  assert.ok("group" in created);
  assert.match(created.group.joinCode, /^\d{5}$/);

  // Invalid or unknown code is rejected
  assert.ok("error" in (await joinGroupByCode(charlie, "123")));
  assert.ok("error" in (await joinGroupByCode(charlie, "00000")));

  // Charlie joins with the 5-digit code
  const joined = await joinGroupByCode(charlie, created.group.joinCode);
  assert.deepEqual(joined, { groupId: created.group.id, alreadyMember: false });
  assert.ok(await getGroupForMember(charlie, created.group.id));

  // Owner can regenerate the 5-digit code
  const regen = await regenerateJoinCode(alice, created.group.id);
  assert.ok("joinCode" in regen);
  assert.match(regen.joinCode, /^\d{5}$/);
  assert.notEqual(regen.joinCode, created.group.joinCode);
});
