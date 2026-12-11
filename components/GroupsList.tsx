"use client";

import Link from "next/link";
import { useActionState } from "react";
import { ChevronRight, Hash, Plus, Users } from "lucide-react";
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
  "w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-accent-500";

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
      {/* Join by 5-digit code */}
      <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
        <div className="flex items-center gap-2">
          <Hash className="h-4 w-4 text-accent-600" aria-hidden="true" />
          <h2 className="font-display text-base font-semibold text-slate-900">
            Join with a 5-digit code
          </h2>
        </div>
        <p className="mt-0.5 text-xs text-slate-500">
          Have a group code from a friend? Enter the 5 digits to join right away.
        </p>
        <form action={joinAction} className="mt-3 flex gap-2">
          <input
            name="joinCode"
            inputMode="numeric"
            pattern="\d{5}"
            maxLength={5}
            required
            placeholder="e.g. 48291"
            aria-label="5-digit group code"
            className={`${input} font-mono tracking-[0.25em]`}
          />
          <button
            type="submit"
            disabled={joinPending}
            className="shrink-0 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {joinPending ? "Joining..." : "Join"}
          </button>
        </form>
        {joinState?.error && (
          <p role="alert" className="mt-2 text-sm text-red-600">
            {joinState.error}
          </p>
        )}
      </section>

      <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
        <h2 className="font-display text-base font-semibold text-slate-900">Create a group</h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Group roommates, friends, or trip companions to share itemized receipts.
        </p>
        <form action={formAction} className="mt-3 space-y-2.5">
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
            <p role="alert" className="text-sm text-red-600">
              {state.error}
            </p>
          )}
          <button
            type="submit"
            disabled={pending}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-accent-600 py-2.5 text-sm font-semibold text-white hover:bg-accent-700 disabled:opacity-60"
          >
            <Plus size={16} />
            {pending ? "Creating..." : "Create group"}
          </button>
        </form>
      </section>

      <section aria-labelledby="your-groups-heading">
        <h2 id="your-groups-heading" className="mb-3 font-display text-base font-semibold text-slate-900">
          Your groups ({groups.length})
        </h2>
        {groups.length === 0 ? (
          <div className="rounded-2xl bg-white p-8 text-center ring-1 ring-slate-100">
            <Users className="mx-auto h-8 w-8 text-slate-300" aria-hidden="true" />
            <p className="mt-2 font-display text-base font-semibold text-slate-900">No groups yet</p>
            <p className="mt-1 text-sm text-slate-500">
              Create a group above, add people by username, and share receipts together.
            </p>
          </div>
        ) : (
          <ul className="space-y-3">
            {groups.map((g) => (
              <li key={g.id}>
                <Link
                  href={`/groups/${g.id}`}
                  className="flex items-center justify-between gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 transition hover:ring-accent-500"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate font-display text-base font-semibold text-slate-900">
                        {g.name}
                      </p>
                      {g.joinCode && (
                        <span className="shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold tracking-wider text-slate-600">
                          #{g.joinCode}
                        </span>
                      )}
                    </div>
                    {g.description && (
                      <p className="mt-0.5 truncate text-xs text-slate-500">{g.description}</p>
                    )}
                    <p className="mt-2 text-xs text-slate-600">
                      {g.members
                        .map((m) => `${m.avatarEmoji ? `${m.avatarEmoji} ` : ""}${m.displayName || m.username}`)
                        .join(", ")}
                    </p>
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
