import { notFound } from "next/navigation";
import GroupDetail from "@/components/GroupDetail";
import { requireUserId } from "@/lib/current-user";
import { getGroupForMember } from "@/lib/data/groups";
import { listGroupReceipts } from "@/lib/data/sharedReceipts";

export const dynamic = "force-dynamic";

export default async function GroupDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const userId = await requireUserId();
  const { id } = await params;
  const group = await getGroupForMember(userId, id);
  if (!group) notFound();

  const receipts = await listGroupReceipts(userId, id);

  return (
    <GroupDetail
      currentUserId={userId}
      group={{
        id: group.id,
        name: group.name,
        description: group.description,
        joinCode: group.joinCode,
        createdBy: group.createdBy,
        members: group.members.map((m) => ({
          userId: m.userId,
          username: m.username,
          displayName: m.displayName,
          avatarEmoji: m.avatarEmoji,
          paymentHandle: m.paymentHandle,
          role: m.role,
        })),
      }}
      receipts={receipts.map((r) => ({
        id: r.id,
        paidBy: r.paidBy,
        paidByName: r.paidByName,
        title: r.title,
        taxCents: r.taxCents,
        tipCents: r.tipCents,
        feeCents: r.feeCents,
        discountCents: r.discountCents,
        totalCents: r.totalCents,
        receiptDate: r.receiptDate,
        imageDataUrl: r.imageDataUrl,
        items: r.items,
        shares: r.shares.map((s) => ({
          userId: s.userId,
          username: s.username,
          displayName: s.displayName,
          avatarEmoji: s.avatarEmoji,
          paymentHandle: s.paymentHandle,
          subtotalCents: s.subtotalCents,
          taxCents: s.taxCents,
          totalCents: s.totalCents,
          settledAt: s.settledAt ? s.settledAt.toISOString() : null,
        })),
      }))}
    />
  );
}
