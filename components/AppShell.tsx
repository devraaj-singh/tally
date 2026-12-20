"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  BarChart3,
  CalendarClock,
  Clock,
  Home,
  LayoutGrid,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  PiggyBank,
  ReceiptText,
  Settings,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import BackButton from "./BackButton";

type SidebarUser = {
  displayName: string | null;
  username: string;
  avatarEmoji: string | null;
};

type NavItem = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  badge?: string | number;
  highlight?: boolean;
};

const STORAGE_KEY = "tally:sidebar-collapsed";

export default function AppShell({
  unsettledCount = 0,
  user,
  children,
}: {
  unsettledCount?: number;
  user?: SidebarUser | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === "1") {
        const id = requestAnimationFrame(() => setCollapsed(true));
        return () => cancelAnimationFrame(id);
      }
    } catch {
      // Ignore storage access errors in private mode.
    }
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileOpen]);

  function toggleCollapsed() {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
      } catch {
        // Ignore storage errors.
      }
      return next;
    });
  }

  const primaryItems: NavItem[] = [
    { href: "/", label: "Home", icon: Home },
    { href: "/history", label: "History", icon: Clock },
    { href: "/insights", label: "Insights", icon: BarChart3 },
    { href: "/recap", label: "Monthly Wrapped", icon: Sparkles, badge: "New", highlight: true },
    { href: "/categories", label: "Categories", icon: LayoutGrid },
    { href: "/savings", label: "Savings", icon: PiggyBank },
  ];

  const toolItems: NavItem[] = [
    { href: "/receipt", label: "Split Receipt", icon: ReceiptText },
    {
      href: "/groups",
      label: "Groups & Join",
      icon: Users,
      badge: unsettledCount > 0 ? (unsettledCount > 9 ? "9+" : unsettledCount) : undefined,
    },
    { href: "/recurring", label: "Recurring", icon: CalendarClock },
    { href: "/settings", label: "Settings", icon: Settings },
  ];

  function isActive(href: string) {
    return href === "/" ? pathname === "/" : pathname.startsWith(href);
  }

  function renderNavList(items: NavItem[], compact: boolean, onNavigate?: () => void) {
    return (
      <ul className="space-y-1">
        {items.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                onClick={onNavigate}
                title={compact ? item.label : undefined}
                aria-label={compact ? item.label : undefined}
                aria-current={active ? "page" : undefined}
                className={`group flex min-h-[44px] items-center rounded-xl transition ${
                  compact ? "justify-center px-2" : "gap-3 px-3"
                } ${
                  active
                    ? "bg-accent-50 font-semibold text-accent-700 ring-1 ring-accent-200/70 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800/60"
                    : item.highlight
                      ? "font-medium text-slate-700 hover:bg-amber-50/80 hover:text-amber-800 dark:text-slate-200 dark:hover:bg-amber-950/30 dark:hover:text-amber-300"
                      : "font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white"
                }`}
              >
                <Icon
                  className={`h-5 w-5 shrink-0 ${
                    active
                      ? "text-accent-600 dark:text-emerald-400"
                      : item.highlight
                        ? "text-amber-500"
                        : "text-slate-400 group-hover:text-slate-600 dark:text-slate-400 dark:group-hover:text-slate-200"
                  }`}
                  aria-hidden={true}
                />
                {!compact && <span className="truncate text-sm">{item.label}</span>}
                {!compact && item.badge !== undefined && (
                  <span
                    className={`ml-auto rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      item.highlight
                        ? "bg-amber-100 text-amber-700 dark:bg-amber-900/60 dark:text-amber-300"
                        : "bg-amber-500 text-white"
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <div className="min-h-dvh md:flex">
      {/* Desktop persistent collapsible left sidebar */}
      <aside
        aria-label="Sidebar navigation"
        className={`hidden md:sticky md:top-0 md:flex md:h-dvh md:shrink-0 md:flex-col md:border-r md:border-slate-200/80 md:bg-white/95 md:backdrop-blur-xl dark:md:border-slate-800/80 dark:md:bg-slate-950/95 transition-[width] duration-200 ease-out ${
          collapsed ? "md:w-[76px]" : "md:w-64"
        }`}
      >
        <div
          className={`flex h-14 items-center border-b border-slate-200/70 dark:border-slate-800/80 ${
            collapsed ? "justify-center px-2" : "justify-between px-4"
          }`}
        >
          {!collapsed && (
            <Link
              href="/"
              className="inline-flex items-center gap-2 font-display text-lg font-semibold tracking-tight text-slate-900 dark:text-white"
            >
              <span className="h-2.5 w-2.5 rounded-full bg-accent-500" aria-hidden="true" />
              Tally
            </Link>
          )}
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 active:scale-95 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-5 w-5" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
          <div>
            {!collapsed && (
              <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Overview
              </p>
            )}
            {renderNavList(primaryItems, collapsed)}
          </div>
          <div>
            {!collapsed && (
              <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Shared &amp; Tools
              </p>
            )}
            {renderNavList(toolItems, collapsed)}
          </div>
        </nav>

        {user && (
          <div className="border-t border-slate-200/70 p-3 dark:border-slate-800/80">
            <Link
              href="/settings"
              title={collapsed ? user.displayName || user.username : undefined}
              className={`flex items-center rounded-xl p-2 transition hover:bg-slate-100 dark:hover:bg-slate-800/70 ${
                collapsed ? "justify-center" : "gap-3"
              }`}
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent-50 text-base ring-1 ring-accent-200/70 dark:bg-emerald-950/70 dark:ring-emerald-800">
                {user.avatarEmoji || "✨"}
              </span>
              {!collapsed && (
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                    {user.displayName || user.username}
                  </p>
                  <p className="truncate text-xs text-slate-500">@{user.username}</p>
                </div>
              )}
            </Link>
          </div>
        )}
      </aside>

      {/* Mobile slide-out drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
          />
          <aside className="fixed inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-white shadow-2xl dark:bg-slate-950 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
            <div className="flex h-14 items-center justify-between border-b border-slate-200/70 px-4 dark:border-slate-800">
              <Link
                href="/"
                onClick={() => setMobileOpen(false)}
                className="inline-flex items-center gap-2 font-display text-lg font-semibold tracking-tight text-slate-900 dark:text-white"
              >
                <span className="h-2.5 w-2.5 rounded-full bg-accent-500" aria-hidden="true" />
                Tally
              </Link>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close menu"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
              <div>
                <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Overview
                </p>
                {renderNavList(primaryItems, false, () => setMobileOpen(false))}
              </div>
              <div>
                <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Shared &amp; Tools
                </p>
                {renderNavList(toolItems, false, () => setMobileOpen(false))}
              </div>
            </nav>

            {user && (
              <div className="border-t border-slate-200/70 p-3 dark:border-slate-800">
                <Link
                  href="/settings"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-3 rounded-xl p-2 transition hover:bg-slate-100 dark:hover:bg-slate-800/70"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent-50 text-base ring-1 ring-accent-200/70 dark:bg-emerald-950/70 dark:ring-emerald-800">
                    {user.avatarEmoji || "✨"}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                      {user.displayName || user.username}
                    </p>
                    <p className="truncate text-xs text-slate-500">@{user.username}</p>
                  </div>
                </Link>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* Main content column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/80 backdrop-blur-xl dark:border-slate-800/80 dark:bg-slate-950/85 pt-[env(safe-area-inset-top)]">
          <div className="mx-auto grid h-14 max-w-md grid-cols-3 items-center px-3 md:max-w-2xl">
            <div className="flex items-center justify-start gap-0.5">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation menu"
                aria-expanded={mobileOpen}
                className="inline-flex h-11 w-11 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100 hover:text-accent-600 active:scale-95 dark:text-slate-300 dark:hover:bg-slate-800 md:hidden"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>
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
                href="/recap"
                aria-label="Monthly Recap"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full text-amber-500 transition hover:bg-amber-50 hover:text-amber-600 active:scale-95 dark:hover:bg-amber-950/40"
              >
                <Sparkles className="h-5 w-5" aria-hidden="true" />
              </Link>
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
                <Settings className="h-5 w-5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </header>

        <div className="mx-auto w-full max-w-md flex-1 pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-10">
          {children}
        </div>
      </div>
    </div>
  );
}
