import Link from "next/link";
import { Users } from "lucide-react";
import BackButton from "./BackButton";

export default function AppHeader({ unsettledCount = 0 }: { unsettledCount?: number }) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/80 backdrop-blur-xl dark:border-slate-800/80 dark:bg-slate-950/85 pt-[env(safe-area-inset-top)]">
      <div className="mx-auto grid h-14 max-w-md grid-cols-3 items-center px-3">
        <div className="flex items-center justify-start">
          <BackButton />
        </div>
        <div className="flex justify-center">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 font-display text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-100"
          >
            <span className="h-2 w-2 rounded-full bg-accent-500" aria-hidden="true" />
            Tally
          </Link>
        </div>
        <div className="flex items-center justify-end gap-0.5">
          <Link
            href="/groups"
            aria-label={unsettledCount > 0 ? `Groups (${unsettledCount} unsettled)` : "Groups"}
            className="relative inline-flex h-11 w-11 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100 hover:text-accent-600 active:scale-95 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Users className="h-5 w-5" aria-hidden="true" />
            {unsettledCount > 0 && (
              <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-white ring-2 ring-white dark:ring-slate-950">
                {unsettledCount > 9 ? "9+" : unsettledCount}
              </span>
            )}
          </Link>
          <Link
            href="/settings"
            aria-label="Settings"
            className="inline-flex h-11 w-11 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100 hover:text-accent-600 active:scale-95 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
            </svg>
          </Link>
        </div>
      </div>
    </header>
  );
}
