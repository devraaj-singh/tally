import ReceiptSplitter from "@/components/ReceiptSplitter";
import { requireUserId } from "@/lib/current-user";
import { listUserGroups } from "@/lib/data/groups";

export const dynamic = "force-dynamic";

export default async function ReceiptPage({
  searchParams,
}: {
  searchParams: Promise<{ groupId?: string }>;
}) {
  const userId = await requireUserId();
  const [groups, sp] = await Promise.all([listUserGroups(userId), searchParams]);
  const initialGroupId = groups.some((g) => g.id === sp.groupId) ? sp.groupId : undefined;
  const defaultDate = new Date().toISOString().slice(0, 10);

  return (
    <ReceiptSplitter
      currentUserId={userId}
      initialGroupId={initialGroupId}
      defaultDate={defaultDate}
      groups={groups.map((g) => ({
        id: g.id,
        name: g.name,
        members: g.members.map((m) => ({
          id: m.userId,
          name: `${m.avatarEmoji ? `${m.avatarEmoji} ` : ""}${m.displayName || m.username}`,
        })),
      }))}
    />
  );
}