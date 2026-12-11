"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Eye, EyeOff, Lock, Mail, Sparkles } from "lucide-react";
import { signIn } from "@/app/login/actions";

export default function LoginForm({ needsSetup }: { needsSetup: boolean }) {
  const [error, formAction, pending] = useActionState(signIn, null);
  const [showPassword, setShowPassword] = useState(false);

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-gradient-to-b from-accent-50/80 via-white to-slate-50 px-5 py-10 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      <div className="w-full max-w-sm">
        {/* Brand header */}
        <div className="mb-7 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-600 text-white shadow-md shadow-accent-600/25">
            <Sparkles className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Welcome back
          </h1>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
            Sign in to Tally to track spending and split receipts
          </p>
        </div>

        {/* Auth card */}
        <div className="rounded-3xl bg-white p-6 shadow-[0_12px_40px_rgb(15_23_42/0.08)] ring-1 ring-slate-200/80 dark:bg-slate-900 dark:ring-slate-800">
          {needsSetup && (
            <div className="mb-5 rounded-2xl border border-accent-100 bg-accent-50/80 p-3.5 text-xs text-slate-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-100">
              <p className="font-semibold">First time running Tally?</p>
              <Link
                href="/setup"
                className="mt-1 inline-block font-semibold text-accent-700 underline underline-offset-2 dark:text-emerald-400"
              >
                Claim existing data via /setup &rarr;
              </Link>
            </div>
          )}

          <form action={formAction} className="space-y-4">
            <div>
              <label
                htmlFor="email"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400"
              >
                Email
              </label>
              <div className="relative">
                <Mail
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="email"
                  name="email"
                  type="email"
                  required
                  autoFocus
                  autoComplete="email"
                  autoCapitalize="none"
                  placeholder="you@example.com"
                  disabled={pending}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-3 pl-10 pr-4 text-base text-slate-900 placeholder:text-slate-400 transition focus:border-accent-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-accent-600/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400"
              >
                Password
              </label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  disabled={pending}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-3 pl-10 pr-11 text-base text-slate-900 placeholder:text-slate-400 transition focus:border-accent-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-accent-600/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-xl bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-700 dark:bg-red-950/60 dark:text-red-300"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={pending}
              className="w-full rounded-xl bg-accent-600 py-3.5 text-base font-semibold text-white shadow-sm shadow-accent-600/20 transition hover:bg-accent-700 active:scale-[0.99] disabled:opacity-60"
            >
              {pending ? "Signing in..." : "Sign in"}
            </button>
          </form>

          <p className="mt-5 text-center text-sm text-slate-500 dark:text-slate-400">
            Don&apos;t have an account?{" "}
            <Link
              href="/signup"
              className="font-semibold text-accent-700 hover:underline dark:text-emerald-400"
            >
              Create account
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
