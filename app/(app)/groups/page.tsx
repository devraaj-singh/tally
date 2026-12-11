import GroupsList from "@/components/GroupsList";
import { requireUserId } from "@/lib/current-user";
import { listUserGroups } from "@/lib/data/groups";

export const dynamic = "force-dynamic";

export default async function GroupsPage() {
  const userId = await requireUserId();
  const groups = await listUserGroups(userId);

  return (
    <main className="mx-auto min-h-dvh max-w-md bg-gradient-to-b from-accent-50/60 to-white px-5 pb-24 pt-6">
      <h1 className="mb-1 font-display text-2xl font-semibold text-slate-900">Groups</h1>
      <p className="mb-5 text-sm text-slate-500">
        Share itemized receipts and keep track of who owes what.
      </p>
      <GroupsList
        groups={groups.map((g) => ({
          id: g.id,
          name: g.name,
          description: g.description,
          joinCode: g.joinCode,
          members: g.members.map((m) => ({
            userId: m.userId,
            username: m.username,
            displayName: m.displayName,
            avatarEmoji: m.avatarEmoji,
          })),
        }))}
      />
    </main>
  );
}
