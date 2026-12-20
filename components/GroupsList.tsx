"use client";

import Link from "next/link";
import { useActionState } from "react";
import { ArrowRight, ChevronRight, KeyRound, Plus, UserPlus, Users } from "lucide-react";
import {
  createGroupAction,
  joinGroupByCodeAction,
  type GroupActionState,
} from "@/app/(app)/groups/actions";

export type GroupListItem = {
  id: string;
  name: string;
  description: string | null;
  joinCode: string;
  members: {
    userId: string;
    username: string;
    displayName: string | null;
    avatarEmoji: string | null;
  }[];
};

const input =
  "w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-base text-slate-900 placeholder:text-slate-400 transition focus:border-accent-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-accent-500/25";

export default function GroupsList({ groups }: { groups: GroupListItem[] }) {
  const [state, formAction, pending] = useActionState<GroupActionState, FormData>(
    createGroupAction,
    null,
  );
  const [joinState, joinAction, joinPending] = useActionState<GroupActionState, FormData>(
    joinGroupByCodeAction,
    null,
  );

  return (
    <div className="space-y-5">
      {/* Prominent Join by 5-digit code card */}
      <section className="rounded-3xl border border-accent-200/80 bg-gradient-to-br from-accent-50/90 via-white to-white p-5 shadow-[var(--card-shadow)] dark:border-emerald-800/60 dark:from-emerald-950/40 dark:via-slate-900 dark:to-slate-900">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-accent-600 text-white shadow-sm shadow-accent-600/30">
            <KeyRound className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Join a group
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Enter a friend&apos;s 5-digit invite code to join their group right away.
            </p>
          </div>
        </div>
        <form action={joinAction} className="mt-4 space-y-3">
          <input
            name="joinCode"
            inputMode="numeric"
            pattern="\d{5}"
            maxLength={5}
            required
            placeholder="00000"
            aria-label="5-digit group code"
            className="w-full rounded-2xl border-2 border-accent-200 bg-white px-4 py-3.5 text-center font-mono text-2xl font-bold tracking-[0.4em] text-slate-900 placeholder:text-slate-300 transition focus:border-accent-600 focus:outline-none focus:ring-4 focus:ring-accent-500/20 dark:border-emerald-800 dark:bg-slate-950/60"
          />
          <button
            type="submit"
            disabled={joinPending}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-accent-600 px-5 py-3.5 text-base font-semibold text-white shadow-md shadow-accent-600/25 transition hover:bg-accent-700 active:scale-[0.99] disabled:opacity-60"
          >
            <UserPlus className="h-5 w-5" aria-hidden="true" />
            <span>{joinPending ? "Joining group..." : "Join Group"}</span>
            {!joinPending && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
          </button>
        </form>
        {joinState?.error && (
          <p
            role="alert"
            className="mt-3 rounded-xl bg-red-50 px-3.5 py-2 text-sm font-medium text-red-700 dark:bg-red-950/50 dark:text-red-300"
          >
            {joinState.error}
          </p>
        )}
      </section>

      {/* Create a new group */}
      <section className="rounded-3xl bg-white p-5 shadow-[var(--card-shadow)] ring-1 ring-slate-200/80">
        <h2 className="font-display text-base font-semibold text-slate-900">Create a group</h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Start a group for roommates, friends, or trips to split itemized receipts.
        </p>
        <form action={formAction} className="mt-3.5 space-y-2.5">
          <input
            name="name"
            required
            maxLength={60}
            placeholder="Group name (e.g. Weekend Trip)"
            aria-label="Group name"
            className={input}
          />
          <input
            name="description"
            maxLength={200}
            placeholder="Description (optional)"
            aria-label="Group description"
            className={input}
          />
          {state?.error && (
            <p
              role="alert"
              className="rounded-xl bg-red-50 px-3.5 py-2 text-sm font-medium text-red-700 dark:bg-red-950/50 dark:text-red-300"
            >
              {state.error}
            </p>
          )}
          <button
            type="submit"
            disabled={pending}
            className="inline-flex min-h-[46px] w-full items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-slate-50 py-3 text-sm font-semibold text-slate-900 transition hover:border-accent-500 hover:bg-accent-50/50 active:scale-[0.99] disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:hover:border-emerald-500"
          >
            <Plus size={16} aria-hidden="true" />
            {pending ? "Creating..." : "Create group"}
          </button>
        </form>
      </section>

      {/* Existing groups */}
      <section aria-labelledby="your-groups-heading">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="your-groups-heading" className="font-display text-base font-semibold text-slate-900">
            Your groups
          </h2>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-slate-600">
            {groups.length}
          </span>
        </div>
        {groups.length === 0 ? (
          <div className="rounded-3xl bg-white p-8 text-center shadow-[var(--card-shadow)] ring-1 ring-slate-200/70">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <Users className="h-6 w-6" aria-hidden="true" />
            </div>
            <p className="mt-3 font-display text-base font-semibold text-slate-900">No groups yet</p>
            <p className="mt-1 text-sm text-slate-500">
              Enter a 5-digit code above to join a friend&apos;s group, or create your own.
            </p>
          </div>
        ) : (
          <ul className="space-y-3">
            {groups.map((g) => (
              <li key={g.id}>
                <Link
                  href={`/groups/${g.id}`}
                  className="flex items-center justify-between gap-3 rounded-2xl bg-white p-4 shadow-[var(--card-shadow)] ring-1 ring-slate-200/80 transition hover:ring-accent-500 active:scale-[0.99]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate font-display text-base font-semibold text-slate-900">
                        {g.name}
                      </p>
                      {g.joinCode && (
                        <span className="shrink-0 rounded-lg bg-accent-50 px-2 py-0.5 font-mono text-[11px] font-semibold tracking-wider text-accent-700 dark:bg-emerald-950/70 dark:text-emerald-300">
                          #{g.joinCode}
                        </span>
                      )}
                    </div>
                    {g.description && (
                      <p className="mt-0.5 truncate text-xs text-slate-500">{g.description}</p>
                    )}
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {g.members.map((m) => (
                        <span
                          key={m.userId}
                          className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700"
                        >
                          {m.avatarEmoji && <span aria-hidden="true">{m.avatarEmoji}</span>}
                          <span>{m.displayName || m.username}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                  <ChevronRight className="h-5 w-5 shrink-0 text-slate-400" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
