"use client";

import { useActionState } from "react";
import {
  addUserAccount,
  saveProfile,
  updateOwnPassword,
  type SettingsActionState,
} from "@/app/(app)/settings/actions";

export type SettingsUser = {
  id: string;
  username: string;
  email: string | null;
  isAdmin: boolean;
  displayName: string | null;
  avatarEmoji: string | null;
  paymentHandle: string | null;
  currency: string;
  theme: string;
};

const CURRENCIES = ["USD", "EUR", "GBP", "CAD", "AUD", "INR", "JPY", "SGD", "MYR"];

const card = "rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200";
const input =
  "w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-accent-500";

export default function SettingsAccount({
  user,
  allUsers,
  demoMode,
}: {
  user: SettingsUser;
  allUsers: SettingsUser[] | null;
  demoMode: boolean;
}) {
  const [profileState, profileAction, profilePending] = useActionState<
    SettingsActionState,
    FormData
  >(saveProfile, null);
  const [pwState, pwAction, pwPending] = useActionState<SettingsActionState, FormData>(
    updateOwnPassword,
    null,
  );
  const [addState, addAction, addPending] = useActionState<SettingsActionState, FormData>(
    addUserAccount,
    null,
  );

  return (
    <div className="space-y-5">
      {/* Profile */}
      <section className={card} aria-labelledby="profile-heading">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-accent-50 text-2xl ring-1 ring-accent-100">
            {user.avatarEmoji || "🙂"}
          </div>
          <div className="min-w-0">
            <h2 id="profile-heading" className="font-display text-lg font-semibold text-slate-900">
              {user.displayName || user.username}
            </h2>
            <p className="text-xs text-slate-500">
              {user.email ? user.email : `@${user.username}`}
              {user.isAdmin ? " · Admin" : ""}
            </p>
          </div>
        </div>

        <form action={profileAction} className="mt-4 space-y-3">
          <div>
            <label htmlFor="displayName" className="mb-1 block text-xs font-medium text-slate-600">
              Display name
            </label>
            <input
              id="displayName"
              name="displayName"
              defaultValue={user.displayName ?? ""}
              placeholder="e.g. Alex Chen"
              maxLength={60}
              className={input}
            />
          </div>
          <div>
            <label htmlFor="profileEmail" className="mb-1 block text-xs font-medium text-slate-600">
              Email
            </label>
            <input
              id="profileEmail"
              name="email"
              type="email"
              defaultValue={user.email ?? ""}
              placeholder="you@example.com"
              className={input}
            />
          </div>
          <div className="grid grid-cols-[5.5rem_1fr] gap-3">
            <div>
              <label htmlFor="avatarEmoji" className="mb-1 block text-xs font-medium text-slate-600">
                Avatar
              </label>
              <input
                id="avatarEmoji"
                name="avatarEmoji"
                defaultValue={user.avatarEmoji ?? ""}
                placeholder="🙂"
                maxLength={16}
                className={`${input} text-center`}
              />
            </div>
            <div>
              <label htmlFor="paymentHandle" className="mb-1 block text-xs font-medium text-slate-600">
                Payment handle
              </label>
              <input
                id="paymentHandle"
                name="paymentHandle"
                defaultValue={user.paymentHandle ?? ""}
                placeholder="@venmo / $cashtag"
                maxLength={60}
                className={input}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="currency" className="mb-1 block text-xs font-medium text-slate-600">
                Currency
              </label>
              <select id="currency" name="currency" defaultValue={user.currency} className={input}>
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="theme" className="mb-1 block text-xs font-medium text-slate-600">
                Appearance
              </label>
              <select id="theme" name="theme" defaultValue={user.theme} className={input}>
                <option value="system">System</option>
                <option value="light">Light</option>
                <option value="dark">Dark</option>
              </select>
            </div>
          </div>
          {profileState?.error && (
            <p role="alert" className="text-sm text-red-600">
              {profileState.error}
            </p>
          )}
          {profileState?.ok && (
            <p role="status" className="text-sm text-accent-700">
              {profileState.ok}
            </p>
          )}
          <button
            type="submit"
            disabled={profilePending}
            className="w-full rounded-xl bg-accent-600 py-2.5 text-sm font-semibold text-white hover:bg-accent-700 disabled:opacity-60"
          >
            {profilePending ? "Saving..." : "Save profile"}
          </button>
        </form>
      </section>

      {/* Change Password */}
      {!demoMode && (
        <section className={card} aria-labelledby="password-heading">
          <h2 id="password-heading" className="font-display text-base font-semibold text-slate-900">
            Change password
          </h2>
          <form action={pwAction} className="mt-3 space-y-3">
            <input
              name="currentPassword"
              type="password"
              required
              autoComplete="current-password"
              placeholder="Current password"
              aria-label="Current password"
              className={input}
            />
            <input
              name="newPassword"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              placeholder="New password (min 8 characters)"
              aria-label="New password"
              className={input}
            />
            {pwState?.error && (
              <p role="alert" className="text-sm text-red-600">
                {pwState.error}
              </p>
            )}
            {pwState?.ok && (
              <p role="status" className="text-sm text-accent-700">
                {pwState.ok}
              </p>
            )}
            <button
              type="submit"
              disabled={pwPending}
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60"
            >
              {pwPending ? "Updating..." : "Update password"}
            </button>
          </form>
        </section>
      )}

      {/* Admin Users Management */}
      {user.isAdmin && !demoMode && allUsers && (
        <section className={card} aria-labelledby="users-heading">
          <h2 id="users-heading" className="font-display text-base font-semibold text-slate-900">
            Users ({allUsers.length})
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Invite-only accounts. Share the username and initial password with each person.
          </p>

          <ul className="mt-3 divide-y divide-slate-100">
            {allUsers.map((u) => (
              <li key={u.id} className="flex items-center justify-between py-2.5 text-sm">
                <div className="flex items-center gap-2.5">
                  <span className="text-lg" aria-hidden="true">
                    {u.avatarEmoji || "🙂"}
                  </span>
                  <div>
                    <p className="font-medium text-slate-900">
                      {u.displayName || u.username}
                    </p>
                    <p className="text-xs text-slate-500">@{u.username}</p>
                  </div>
                </div>
                {u.isAdmin && (
                  <span className="rounded-full bg-accent-50 px-2 py-0.5 text-xs font-medium text-accent-700">
                    Admin
                  </span>
                )}
              </li>
            ))}
          </ul>

          <form action={addAction} className="mt-4 space-y-2.5 border-t border-slate-100 pt-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Add user
            </p>
            <input
              name="username"
              type="text"
              required
              autoCapitalize="none"
              placeholder="Username (e.g. alex)"
              aria-label="New user username"
              className={input}
            />
            <input
              name="displayName"
              type="text"
              placeholder="Display name (optional)"
              aria-label="New user display name"
              className={input}
            />
            <input
              name="password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              placeholder="Initial password (min 8 chars)"
              aria-label="New user password"
              className={input}
            />
            {addState?.error && (
              <p role="alert" className="text-sm text-red-600">
                {addState.error}
              </p>
            )}
            {addState?.ok && (
              <p role="status" className="text-sm text-accent-700">
                {addState.ok}
              </p>
            )}
            <button
              type="submit"
              disabled={addPending}
              className="w-full rounded-xl bg-slate-900 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {addPending ? "Creating..." : "Create user"}
            </button>
          </form>
        </section>
      )}
    </div>
  );
}
