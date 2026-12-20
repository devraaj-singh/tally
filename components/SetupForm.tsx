"use client";

import Link from "next/link";
import { useActionState } from "react";
import { ShieldCheck } from "lucide-react";
import { completeSetup } from "@/app/setup/actions";

const fieldClass =
  "w-full rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-base text-slate-900 placeholder:text-slate-400 transition focus:border-accent-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-accent-600/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white";

export default function SetupForm() {
  const [error, formAction, pending] = useActionState(completeSetup, null);

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-gradient-to-b from-accent-50/80 via-white to-slate-50 px-5 py-10 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      <div className="w-full max-w-sm">
        <div className="mb-7 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-600 text-white shadow-md shadow-accent-600/25">
            <ShieldCheck className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Set up Tally
          </h1>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
            Create the first admin account and claim existing data.
          </p>
        </div>

        <div className="rounded-3xl bg-white p-6 shadow-[0_12px_40px_rgb(15_23_42/0.08)] ring-1 ring-slate-200/80 dark:bg-slate-900 dark:ring-slate-800">
          <form action={formAction} className="space-y-4">
            <div>
              <label
                htmlFor="setupPassword"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400"
              >
                Site setup password
              </label>
              <input
                id="setupPassword"
                name="setupPassword"
                type="password"
                required
                autoFocus
                disabled={pending}
                className={fieldClass}
              />
            </div>

            <div>
              <label
                htmlFor="username"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400"
              >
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
                className={fieldClass}
              />
            </div>

            <div>
              <label
                htmlFor="displayName"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400"
              >
                Display name <span className="font-normal normal-case text-slate-400">(optional)</span>
              </label>
              <input
                id="displayName"
                name="displayName"
                type="text"
                placeholder="How group members see you"
                disabled={pending}
                className={fieldClass}
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400"
              >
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
                className={fieldClass}
              />
            </div>

            {error ? (
              <p
                role="alert"
                className="rounded-xl bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-700 dark:bg-red-950/60 dark:text-red-300"
              >
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={pending}
              className="w-full rounded-xl bg-accent-600 py-3.5 text-base font-semibold text-white shadow-sm shadow-accent-600/20 transition hover:bg-accent-700 active:scale-[0.99] disabled:opacity-60"
            >
              {pending ? "Creating account..." : "Create admin account"}
            </button>
          </form>

          <p className="mt-5 text-center text-sm text-slate-500 dark:text-slate-400">
            <Link
              href="/login"
              className="font-semibold text-accent-700 hover:underline dark:text-emerald-400"
            >
              &larr; Back to sign in
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
