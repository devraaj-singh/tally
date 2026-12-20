import AppShell from "@/components/AppShell";
import ClientDateSync from "@/components/ClientDateSync";
import BottomNav from "@/components/BottomNav";
import OfflineQueueSync from "@/components/OfflineQueueSync";
import ThemeSync from "@/components/ThemeSync";
import { getUserId } from "@/lib/current-user";
import { getUserOwedSummary } from "@/lib/data/sharedReceipts";
import { getUserById } from "@/lib/data/users";

export default async function AppLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const userId = await getUserId();
  const [user, owed] = userId
    ? await Promise.all([getUserById(userId), getUserOwedSummary(userId)])
    : [undefined, { youOweCents: 0, owedToYouCents: 0, unsettledCount: 0 }];

  return (
    <>
      <ClientDateSync />
      <ThemeSync theme={user?.theme ?? "system"} />
      <OfflineQueueSync />
      <AppShell
        unsettledCount={owed.unsettledCount}
        user={
          user
            ? {
                displayName: user.displayName,
                username: user.username,
                avatarEmoji: user.avatarEmoji,
              }
            : null
        }
      >
        {children}
      </AppShell>
      <BottomNav />
    </>
  );
}
