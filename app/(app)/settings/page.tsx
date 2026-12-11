import Link from "next/link";
import SettingsAccount from "@/components/SettingsAccount";
import { DEMO_MODE } from "@/lib/constants";
import { requireUserId } from "@/lib/current-user";
import { getUserById, listUsers } from "@/lib/data/users";
import { signOut } from "./actions";

export const dynamic = "force-dynamic";

const card = "rounded-2xl bg-white shadow-sm ring-1 ring-slate-200";
const row = "flex items-center justify-between px-4 py-3.5";

export default async function SettingsPage() {
  const userId = await requireUserId();
  const user = await getUserById(userId);
  const allUsers = user?.isAdmin && !DEMO_MODE ? await listUsers() : null;

  return (
    <main className="mx-auto min-h-dvh max-w-md bg-gradient-to-b from-accent-50/60 to-white px-5 pb-24 pt-6">
      <h1 className="mb-5 font-display text-2xl font-semibold text-slate-900">Profile &amp; Settings</h1>

      {user && (
        <SettingsAccount
          user={{
            id: user.id,
            username: user.username,
            email: user.email,
            isAdmin: user.isAdmin,
            displayName: user.displayName,
            avatarEmoji: user.avatarEmoji,
            paymentHandle: user.paymentHandle,
            currency: user.currency,
            theme: user.theme,
          }}
          allUsers={
            allUsers
              ? allUsers.map((u) => ({
                  id: u.id,
                  username: u.username,
                  email: u.email,
                  isAdmin: u.isAdmin,
                  displayName: u.displayName,
                  avatarEmoji: u.avatarEmoji,
                  paymentHandle: u.paymentHandle,
                  currency: u.currency,
                  theme: u.theme,
                }))
              : null
          }
          demoMode={DEMO_MODE}
        />
      )}

      <div className={`${card} mt-5 divide-y divide-slate-100`}>
        <Link href="/groups" className={`${row} text-slate-900 active:bg-slate-50`}>
          <span className="font-medium">Groups &amp; shared receipts</span>
          <span className="text-slate-400" aria-hidden="true">&rsaquo;</span>
        </Link>
        <Link href="/recurring" className={`${row} text-slate-900 active:bg-slate-50`}>
          <span className="font-medium">Recurring bills</span>
          <span className="text-slate-400" aria-hidden="true">&rsaquo;</span>
        </Link>
        <Link href="/categories" className={`${row} text-slate-900 active:bg-slate-50`}>
          <span className="font-medium">Categories &amp; budgets</span>
          <span className="text-slate-400" aria-hidden="true">&rsaquo;</span>
        </Link>
        <div className={row}>
          <span className="font-medium text-slate-900">About Tally</span>
          <span className="text-sm text-slate-500">Version 0.3.0</span>
        </div>
      </div>

      <form action={signOut} className="mt-6">
        <button
          type="submit"
          disabled={DEMO_MODE}
          className={`${card} w-full py-3.5 text-center font-semibold text-red-600 disabled:text-slate-400`}
        >
          Sign out
        </button>
        {DEMO_MODE && (
          <p className="mt-2 text-center text-xs text-slate-500">Demo mode: no sign-in required.</p>
        )}
      </form>
    </main>
  );
}
