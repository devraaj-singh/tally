"use client";

import Link from "next/link";
import { useActionState } from "react";
import { completeSetup } from "@/app/setup/actions";

export default function SetupForm() {
  const [error, formAction, pending] = useActionState(completeSetup, null);

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-6 py-12">
      <h1 className="font-display text-3xl font-semibold text-accent-600">Set up Tally</h1>
      <p className="mt-2 font-sans text-sm text-slate-600">
        Create the first admin account. Existing unowned data will be claimed by this account.
      </p>

      <form action={formAction} className="mt-6 flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="setupPassword" className="text-sm font-medium text-slate-700">
            Site setup password
          </label>
          <input
            id="setupPassword"
            name="setupPassword"
            type="password"
            required
            autoFocus
            disabled={pending}
            className="w-full rounded-lg border border-slate-300 px-4 py-3 text-base focus:border-accent-600 focus:outline-none focus:ring-2 focus:ring-accent-600/30"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="username" className="text-sm font-medium text-slate-700">
            Admin username
          </label>
          <input
            id="username"
            name="username"
            type="text"
            required
            autoComplete="username"
            autoCapitalize="none"
            placeholder="e.g. devraaj"
            disabled={pending}
            className="w-full rounded-lg border border-slate-300 px-4 py-3 text-base focus:border-accent-600 focus:outline-none focus:ring-2 focus:ring-accent-600/30"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="displayName" className="text-sm font-medium text-slate-700">
            Display name <span className="text-slate-400">(optional)</span>
          </label>
          <input
            id="displayName"
            name="displayName"
            type="text"
            placeholder="How group members see you"
            disabled={pending}
            className="w-full rounded-lg border border-slate-300 px-4 py-3 text-base focus:border-accent-600 focus:outline-none focus:ring-2 focus:ring-accent-600/30"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="password" className="text-sm font-medium text-slate-700">
            Account password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            placeholder="At least 8 characters"
            disabled={pending}
            className="w-full rounded-lg border border-slate-300 px-4 py-3 text-base focus:border-accent-600 focus:outline-none focus:ring-2 focus:ring-accent-600/30"
          />
        </div>

        {error ? (
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-accent-600 px-4 py-3 text-base font-semibold text-white disabled:opacity-60"
        >
          {pending ? "Creating account..." : "Create admin account"}
        </button>

        <Link href="/login" className="text-center text-sm font-medium text-slate-500 hover:text-accent-700">
          Back to sign in
        </Link>
      </form>
    </main>
  );
}
