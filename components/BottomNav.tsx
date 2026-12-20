"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";

const ICONS: Record<string, React.ReactNode> = {
  home: <path d="M3 11l9-8 9 8M5 10v10h14V10" />,
  history: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  insights: <><path d="M21.21 15.89A10 10 0 1 1 8 2.83" /><path d="M22 12A10 10 0 0 0 12 2v10z" /></>,
  categories: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>,
  savings: <><path d="M12 2v20M17 6H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" /></>,
};

const TABS = [
  { href: "/", label: "Home", icon: "home" },
  { href: "/history", label: "History", icon: "history" },
  { href: "/insights", label: "Insights", icon: "insights" },
  { href: "/categories", label: "Categories", icon: "categories" },
  { href: "/savings", label: "Savings", icon: "savings" },
];

// Rendered inside each <Link> so useLinkStatus() reports that link's own pending state.
// The tapped tab turns accent immediately (and the tab we're leaving dims) instead of
// waiting for usePathname to change after the server data arrives. aria-current stays
// on the Link and still follows the real route.
function TabBody({ icon, label, active }: { icon: string; label: string; active: boolean }) {
  const { pending } = useLinkStatus();
  const switching = pending && !active;
  const isHighlighted = switching || active;
  // While another tab is switching in, the still-current tab dims (group-has on the <nav>).
  const color = switching
    ? "text-accent-600 dark:text-emerald-400"
    : active
      ? "text-accent-600 dark:text-emerald-400 group-has-[[data-switching]]/nav:text-slate-400"
      : "text-slate-400 hover:text-slate-600 active:text-accent-600 dark:text-slate-500 dark:hover:text-slate-300";
  return (
    <span
      data-switching={switching ? "" : undefined}
      className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-medium transition-colors ${color}`}
    >
      <span
        className={`flex h-7 w-11 items-center justify-center rounded-full transition-colors ${
          isHighlighted
            ? "bg-accent-50 dark:bg-emerald-950/70 group-has-[[data-switching]]/nav:bg-transparent"
            : ""
        }`}
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={isHighlighted ? 2.1 : 1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          {ICONS[icon]}
        </svg>
      </span>
      {label}
    </span>
  );
}

export default function BottomNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Primary"
      className="group/nav fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/80 bg-white/90 backdrop-blur-xl dark:border-slate-800/80 dark:bg-slate-950/90 md:hidden"
    >
      <ul className="mx-auto flex max-w-md px-1 pb-[env(safe-area-inset-bottom)]">
        {TABS.map((t) => {
          const active = t.href === "/" ? pathname === "/" : pathname.startsWith(t.href);
          return (
            <li key={t.href} className="flex-1">
              <Link href={t.href} aria-current={active ? "page" : undefined} className="block">
                <TabBody icon={t.icon} label={t.label} active={active} />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
